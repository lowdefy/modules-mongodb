/**
 * Puts the catalog's field scoping and the request's row scoping in front of
 * every read of a scoped collection in an already-validated pipeline:
 *
 *   scopePipeline({ collection, pipeline, catalog, scope }) → pipeline
 *
 * A collection is scoped when its catalog entry carries `prefix` (stages the
 * app wrote, typically one `$project` keeping the allowed fields) or the
 * request's `scope` names it (a `$match` body holding the caller's rows). Its
 * lead stages are `{ $match: scope[collection] }` then `prefix`, and they go:
 *
 *   - before the first stage of the pipeline on the root collection, so the
 *     server-built filter `$match` and every caller stage see only the view;
 *   - before the first stage of every `$lookup` sub-pipeline into a scoped
 *     collection, at any depth, including inside `$facet` branches.
 *
 * A `$lookup` into a scoped collection must use `let` + `pipeline`. MongoDB
 * matches `foreignField` against the stored documents before any sub-pipeline
 * stage runs, so a `localField` join on a hidden field would confirm a guessed
 * value.
 *
 * Runs at execution only, after validatePipeline: the lead stages are server
 * config, not caller input, so they are not checked against the caller
 * grammars, and they never land in a persisted report pipeline (which is
 * validated again, and would get them a second time, each time it runs).
 * A pipeline that touches no scoped collection comes back unchanged.
 */

function isPlainObject(value) {
  if (value === null || typeof value !== "object") return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

// Shared with validatePipeline, which refuses the same join at authoring time
// for a collection whose catalog entry has a prefix.
export function scopedLookupJoinMessage(from) {
  return (
    `$lookup into "${from}" must use let and pipeline, not localField and ` +
    `foreignField: "${from}" limits which fields or rows a query can read, ` +
    `and a localField join matches against fields the query cannot read.`
  );
}

// The path of the first null or undefined value anywhere in a scope query,
// operator arguments and $and / $or branches included, or null when it has none.
// { org: { $eq: null } } and { org: { $in: [null] } } widen the rows the same
// way { org: null } does.
function findMissingValue(value, path = "") {
  if (value === null || value === undefined) return path;
  if (Array.isArray(value)) {
    for (const [index, item] of value.entries()) {
      const found = findMissingValue(item, `${path}.${index}`);
      if (found !== null) return found;
    }
    return null;
  }
  if (isPlainObject(value)) {
    for (const [key, item] of Object.entries(value)) {
      const found = findMissingValue(item, path ? `${path}.${key}` : key);
      if (found !== null) return found;
    }
  }
  return null;
}

function checkScope(scope, catalog) {
  if (scope === undefined || scope === null) return {};
  if (!isPlainObject(scope)) {
    throw new Error(
      "Invalid scope: scope must be an object of { collection: $match query }.",
    );
  }
  for (const name of Object.keys(scope)) {
    if (!Object.hasOwn(catalog, name)) {
      throw new Error(
        `Invalid scope: collection "${name}" is not in the collections catalog.`,
      );
    }
    const query = scope[name];
    if (!isPlainObject(query)) {
      throw new Error(
        `Invalid scope: the scope for "${name}" must be a $match query object.`,
      );
    }
    // A scope is usually wired from the signed-in user, and a user who lacks
    // the attribute resolves it to null: { org: null } matches every row with
    // no org, and {} matches every row. Both widen what the caller reads, so
    // they fail instead.
    const fields = Object.keys(query);
    if (fields.length === 0) {
      throw new Error(
        `Invalid scope: the scope for "${name}" has no condition. Leave "${name}" out of scope to read all its rows.`,
      );
    }
    const missing = findMissingValue(query);
    if (missing !== null) {
      throw new Error(
        `Invalid scope: the scope for "${name}" has no value for "${missing}". Check that the caller has the value the scope is wired from.`,
      );
    }
  }
  return scope;
}

function leadStagesFor(name, ctx) {
  const prefix = ctx.catalog[name]?.prefix;
  if (
    prefix !== undefined &&
    (!Array.isArray(prefix) || !prefix.every(isPlainObject))
  ) {
    throw new Error(
      `Invalid catalog: the prefix of "${name}" must be an array of pipeline stages.`,
    );
  }
  const lead = [];
  if (Object.hasOwn(ctx.scope, name)) lead.push({ $match: ctx.scope[name] });
  if (prefix) lead.push(...prefix);
  return lead;
}

function scopeLookup(lookup, ctx) {
  const lead = leadStagesFor(lookup.from, ctx);
  if (lead.length > 0 && lookup.localField !== undefined) {
    throw new Error(
      `Invalid pipeline: ${scopedLookupJoinMessage(lookup.from)}`,
    );
  }
  if (lookup.pipeline === undefined) return lookup;
  return {
    ...lookup,
    pipeline: [...lead, ...scopeStages(lookup.pipeline, ctx)],
  };
}

function scopeStages(stages, ctx) {
  return stages.map((stage) => {
    if (isPlainObject(stage.$lookup)) {
      return { $lookup: scopeLookup(stage.$lookup, ctx) };
    }
    if (isPlainObject(stage.$facet)) {
      const branches = {};
      for (const [name, branch] of Object.entries(stage.$facet)) {
        branches[name] = scopeStages(branch, ctx);
      }
      return { $facet: branches };
    }
    return stage;
  });
}

function scopePipeline({ collection, pipeline, catalog, scope }) {
  const ctx = { catalog, scope: checkScope(scope, catalog) };
  return [...leadStagesFor(collection, ctx), ...scopeStages(pipeline, ctx)];
}

export default scopePipeline;
