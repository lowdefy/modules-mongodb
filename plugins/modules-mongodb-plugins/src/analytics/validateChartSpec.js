import { CHART_TYPES, MAX_LABEL_LENGTH } from "./constants.js";
import { humanize, SERIES_KEY, SERIES_VALUE } from "./buildFlintOption.js";
import validatePipeline from "./validatePipeline.js";

/**
 * The error validateChartSpec throws for a spec it refuses, so a caller can
 * tell a refusal from a fault (see checkChartSpec).
 */
export class InvalidChartSpecError extends Error {
  constructor(message) {
    super(message);
    this.name = "InvalidChartSpecError";
  }
}

/**
 * Validates a `{ collection, pipeline }` query object — the shape every
 * query-backed spec (chart, kpi, table, download, export) carries on the open
 * engine.
 *
 * `catalog` is optional and controls WHERE the pipeline grammar/role gate runs:
 *   - present  → run validatePipeline now (validate-before-persist posture:
 *                generate_report / render_chart reject a bad pipeline before
 *                acking or saving). Throws the validator's actionable message.
 *   - absent   → shape checks only. AnalyticsPipeline revalidates at execution
 *                regardless, so callers holding already-fetched rows
 *                (buildDataParts) or deferring per-viewer gating to the
 *                per-section AnalyticsPipeline (resolve-report) skip it — which
 *                is what keeps one bad section an Alert card, not a whole-report
 *                failure.
 *
 * Returns the RAW query unchanged (reports persist raw — the reconstructed
 * pipeline is discarded; resolve-time revalidation is the guarantee).
 */
export function validateQuery(query, { catalog, roles, fail }) {
  if (!query || typeof query !== "object" || Array.isArray(query)) {
    fail("query must be an object with a collection and a pipeline.");
  }
  if (typeof query.collection !== "string" || query.collection === "") {
    fail("query.collection is required (a catalog-declared collection name).");
  }
  if (!Array.isArray(query.pipeline)) {
    fail("query.pipeline must be an array of aggregation stages.");
  }
  if (catalog) {
    // Throws Error("Invalid pipeline: …") — already actionable, so it
    // propagates rather than being re-wrapped by `fail`.
    validatePipeline({
      collection: query.collection,
      pipeline: query.pipeline,
      catalog,
      roles,
    });
  }
  return { collection: query.collection, pipeline: query.pipeline };
}

/**
 * Validates a chart spec (the render_chart tool's input, and the chart section
 * shape inside report specs):
 *   { chart: bar|line|pie, title, query: { collection, pipeline }, x, y: [column],
 *     stacked? }
 *
 * The presentation contract (`x`, `y`) is inert data — length-capped strings,
 * no query grammar, zero security surface. It cannot be checked against the
 * pipeline statically (an arbitrary pipeline's output shape is unknown); it is
 * verified against the actual rows at render points (buildDataParts /
 * compileReport). Returns { chart, title, query, x, y, stacked? } — `stacked`
 * appears only when true, so persisted specs of unstacked charts don't grow a
 * key.
 */
function validateChartSpec({ spec, catalog, roles }) {
  const fail = (m) => {
    throw new InvalidChartSpecError(`Invalid chart spec: ${m}`);
  };
  if (!spec || typeof spec !== "object" || Array.isArray(spec)) {
    fail("spec must be an object.");
  }
  if (!CHART_TYPES.includes(spec.chart)) {
    fail(`chart "${spec.chart}" is not one of ${CHART_TYPES.join(", ")}.`);
  }
  if (typeof spec.title !== "string" || spec.title === "") {
    fail("title is required.");
  }
  if (spec.title.length > MAX_LABEL_LENGTH) {
    fail(`title exceeds ${MAX_LABEL_LENGTH} characters.`);
  }
  const query = validateQuery(spec.query, { catalog, roles, fail });

  // Presentation contract: x is the category / pie-item column, y the value
  // series (one or more columns). Inert-data checks only.
  if (typeof spec.x !== "string" || spec.x === "") {
    fail("x must be a non-empty column name.");
  }
  if (spec.x.length > MAX_LABEL_LENGTH) {
    fail(`x exceeds ${MAX_LABEL_LENGTH} characters.`);
  }
  if (!Array.isArray(spec.y) || spec.y.length === 0) {
    fail("y must be a non-empty array of column names.");
  }
  for (const col of spec.y) {
    if (typeof col !== "string" || col === "") {
      fail("y column names must be non-empty strings.");
    }
    if (col.length > MAX_LABEL_LENGTH) {
      fail(`y column "${col}" exceeds ${MAX_LABEL_LENGTH} characters.`);
    }
  }

  // A pie encodes exactly one measure as slice size — buildFlintOption reads
  // y[0]. A second y column has nowhere to go: the multi-series fold below
  // rekeys the rows to reserved names y[0] no longer names, so every slice
  // computes to 0 and the pie renders empty. Reject it here, where the
  // render_chart / generate_report message is still actionable in the turn.
  if (spec.chart === "pie" && spec.y.length > 1) {
    fail(
      `a pie chart takes exactly one y column (got ${spec.y.length}) — use chart: bar for multiple measures, or $project the data to a single column.`,
    );
  }

  // Display-name collisions are static — knowable from the column names alone —
  // so they fail here, where a render_chart / generate_report call is still in
  // the agent's turn and the message is actionable. buildFlintOption re-checks
  // as a backstop for specs persisted before the rule existed. Distinct columns
  // can humanize to one name (total_sales / totalSales), and a multi-series x
  // column named "value" or "measure" lands on the fold columns themselves;
  // either way the folded rows are object literals, so a collision would
  // silently overwrite a key and draw a wrong chart.
  const xName = humanize(spec.x);
  if (spec.y.length > 1) {
    if (xName === SERIES_KEY || xName === SERIES_VALUE) {
      fail(
        `x column "${spec.x}" displays as "${xName}", which the multi-series fold reserves — $project the column to another name.`,
      );
    }
    const seen = new Map();
    for (const col of spec.y) {
      const name = humanize(col);
      if (seen.has(name)) {
        fail(
          `y columns "${seen.get(name)}" and "${col}" both display as "${name}" — $project one to another name.`,
        );
      }
      seen.set(name, col);
    }
  } else if (xName === humanize(spec.y[0])) {
    fail(
      `x column "${spec.x}" and y column "${spec.y[0]}" both display as "${xName}" — $project one to another name.`,
    );
  }

  // A `_payload` read of an absent key arrives as null, so null reads as
  // absent, not as a bad value. `stacked: false` is accepted and dropped —
  // grouped is the default, so false and absent are the same spec.
  if (spec.stacked !== null && spec.stacked !== undefined) {
    if (typeof spec.stacked !== "boolean") {
      fail("stacked must be a boolean.");
    }
    if (spec.stacked && spec.chart !== "bar") {
      fail(
        `stacked only applies to bar charts — remove it or use chart: bar (got chart: ${spec.chart}).`,
      );
    }
  }

  const out = {
    chart: spec.chart,
    title: spec.title,
    query,
    x: spec.x,
    y: spec.y,
  };
  if (spec.stacked === true) {
    out.stacked = true;
  }
  return out;
}

/**
 * validateChartSpec for a spec that comes from the caller: returns
 * `{ spec, refusal }` rather than throwing a refusal. Lowdefy turns any error
 * an operator throws into a server fault with a generic message, so a routine
 * that should refuse bad input reads `refusal` and `:reject`s with it. Any
 * other error is a fault and is thrown.
 */
export function checkChartSpec(params) {
  try {
    return { spec: validateChartSpec(params), refusal: null };
  } catch (error) {
    if (error instanceof InvalidChartSpecError) {
      return { spec: null, refusal: error.message };
    }
    throw error;
  }
}

export default validateChartSpec;
