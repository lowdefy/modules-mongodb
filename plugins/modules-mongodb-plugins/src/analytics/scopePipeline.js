/**
 * Puts the tenant wall, the catalog's field scoping and the request's row
 * scoping in front of every read of a collection in an already-validated
 * pipeline:
 *
 *   scopePipeline({ collection, pipeline, catalog, scope, tenant }) → pipeline
 *
 * `tenant` is the framework's tenant verdict, `{ field, value }` under
 * `auth.organizations.policy: tenant` and null otherwise. When present, every
 * read of every collection starts with `{ $match: { [field]: value } }`, so a
 * caller reads only their organization's rows wherever the pipeline reaches.
 *
 * A collection is scoped when its catalog entry carries `prefix` (stages the
 * app wrote, typically one `$project` keeping the allowed fields) or the
 * request's `scope` names it (a `$match` body holding the caller's rows). Its
 * lead stages are the tenant `$match`, then `{ $match: scope[collection] }`,
 * then `prefix`, and they go:
 *
 *   - before the first stage of the pipeline on the root collection, so the
 *     server-built filter `$match` and every caller stage see only the view;
 *   - before the first stage of every `$lookup` sub-pipeline, at any depth,
 *     including inside `$facet` branches.
 *
 * The tenant `$match` goes first so a `prefix` that drops the tenant field
 * cannot hide it from the wall.
 *
 * A `$lookup` into a collection with a `prefix` or a `scope` must use `let` +
 * `pipeline`. MongoDB matches `foreignField` against the stored documents
 * before any sub-pipeline stage runs, so a `localField` join on a hidden field
 * would confirm a guessed value. The tenant wall alone does not need that: a
 * `localField` join gains a sub-pipeline holding the tenant `$match` (MongoDB
 * 5.0+ runs it on the documents `foreignField` matched), which drops other
 * organizations' rows from the joined array, the same move the framework's
 * own MongoDB aggregation makes.
 *
 * Runs at execution only, after validatePipeline: the lead stages are server
 * config, not caller input, so they are not checked against the caller
 * grammars, and they never land in a persisted report pipeline (which is
 * validated again, and would get them a second time, each time it runs).
 * With no tenant verdict, a pipeline that touches no scoped collection comes
 * back unchanged; with one, every pipeline gains the tenant `$match`.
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

// Operators that negate what they wrap. Under an odd number of them a null
// limits the rows rather than widening them: { owner: { $ne: null } } keeps
// the rows that have an owner. Two negations cancel, so
// { owner: { $not: { $ne: null } } } is a positive null again.
const NEGATING_OPERATORS = new Set(["$ne", "$nin", "$not", "$nor"]);

// Operators whose argument is an array of query documents.
const LOGICAL_OPERATORS = new Set(["$and", "$or", "$nor"]);

// Throws on the first part of a scope query that widens the rows instead of
// limiting them:
//   - a null or undefined value in a positive position. { org: null },
//     { org: { $eq: null } } and { org: { $in: [null] } } all match every row
//     with no org.
//   - an empty query document as a logical branch in a positive position,
//     which matches every row the same way an empty scope does. Under an odd
//     number of negations it matches nothing instead: { $nor: [{}] } reads no
//     rows, so it is allowed.
function checkScopeQuery(name, value, path, negated) {
  if (value === null || value === undefined) {
    if (negated) return;
    throw new Error(
      `Invalid scope: the scope for "${name}" has no value for "${path}". Check that the caller has the value the scope is wired from.`,
    );
  }
  if (Array.isArray(value)) {
    for (const [index, item] of value.entries()) {
      checkScopeQuery(name, item, `${path}.${index}`, negated);
    }
    return;
  }
  if (!isPlainObject(value)) return;
  for (const [key, item] of Object.entries(value)) {
    const itemPath = path ? `${path}.${key}` : key;
    const itemNegated = NEGATING_OPERATORS.has(key) ? !negated : negated;
    if (LOGICAL_OPERATORS.has(key) && Array.isArray(item) && !itemNegated) {
      for (const [index, branch] of item.entries()) {
        if (isPlainObject(branch) && Object.keys(branch).length === 0) {
          throw new Error(
            `Invalid scope: the scope for "${name}" has an empty condition at "${itemPath}.${index}", which matches every row.`,
          );
        }
      }
    }
    checkScopeQuery(name, item, itemPath, itemNegated);
  }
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
    if (Object.keys(query).length === 0) {
      throw new Error(
        `Invalid scope: the scope for "${name}" has no condition. Leave "${name}" out of scope to read all its rows.`,
      );
    }
    checkScopeQuery(name, query, "", false);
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

function tenantStages(ctx) {
  if (!ctx.tenant) return [];
  return [{ $match: { [ctx.tenant.field]: ctx.tenant.value } }];
}

function scopeLookup(lookup, ctx) {
  const lead = leadStagesFor(lookup.from, ctx);
  if (lead.length > 0 && lookup.localField !== undefined) {
    throw new Error(
      `Invalid pipeline: ${scopedLookupJoinMessage(lookup.from)}`,
    );
  }
  const wall = tenantStages(ctx);
  // validatePipeline guarantees localField or pipeline, so a lookup with no
  // pipeline is a localField join with nothing to add.
  if (lookup.pipeline === undefined && wall.length === 0) return lookup;
  return {
    ...lookup,
    pipeline: [...wall, ...lead, ...scopeStages(lookup.pipeline ?? [], ctx)],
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

function scopePipeline({ collection, pipeline, catalog, scope, tenant }) {
  const ctx = { catalog, scope: checkScope(scope, catalog), tenant };
  return [
    ...tenantStages(ctx),
    ...leadStagesFor(collection, ctx),
    ...scopeStages(pipeline, ctx),
  ];
}

export default scopePipeline;
