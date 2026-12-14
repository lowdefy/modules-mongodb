import scopePipeline from "./scopePipeline.js";
import validatePipeline, { touchedCollections } from "./validatePipeline.js";
import { PIPELINE_RESULT_CAP } from "./constants.js";

// Where the scoping stages land. AnalyticsPipeline.scoping.test.js runs the
// same rules against a real MongoDB.

const keepRegion = { $project: { region: 1 } };
const keepName = { $project: { name: 1 } };

const catalog = {
  orders: { description: "Orders.", prefix: [keepRegion] },
  companies: { description: "Companies.", prefix: [keepName] },
  notes: { description: "Notes, scoped per caller only." },
  plain: { description: "Neither prefix nor scope." },
};

const cap = { $limit: PIPELINE_RESULT_CAP };

function scoped(collection, pipeline, scope, tenant) {
  const validated = validatePipeline({ collection, pipeline, catalog });
  return scopePipeline({
    collection,
    pipeline: validated.pipeline,
    catalog,
    scope,
    tenant,
  });
}

function lookup(from, pipeline, as = "joined") {
  return { $lookup: { from, let: { id: "$_id" }, pipeline, as } };
}

const byId = { $match: { $expr: { $eq: ["$_id", "$$id"] } } };

describe("root collection", () => {
  test("scope $match, then prefix, then the caller's stages, then the cap", () => {
    expect(
      scoped("orders", [{ $match: { region: "EU" } }], {
        orders: { org: "a" },
      }),
    ).toEqual([
      { $match: { org: "a" } },
      keepRegion,
      { $match: { region: "EU" } },
      cap,
    ]);
  });

  test("prefix alone, with no scope given", () => {
    expect(scoped("orders", [])).toEqual([keepRegion, cap]);
  });

  test("scope alone, on a collection with no prefix", () => {
    expect(scoped("notes", [], { notes: { org: "a" } })).toEqual([
      { $match: { org: "a" } },
      cap,
    ]);
  });

  test("a scope for another collection adds nothing to this one", () => {
    expect(scoped("plain", [], { notes: { org: "a" } })).toEqual([cap]);
  });
});

describe("$lookup", () => {
  test("the joined collection's scope and prefix go first in its sub-pipeline", () => {
    const [stage] = scoped("plain", [lookup("orders", [byId])], {
      orders: { org: "a" },
    });
    expect(stage.$lookup.pipeline).toEqual([
      { $match: { org: "a" } },
      keepRegion,
      byId,
    ]);
  });

  test("nested two deep, each level gets its own collection's stages", () => {
    const [stage] = scoped(
      "plain",
      [lookup("orders", [byId, lookup("companies", [byId], "company")])],
      { companies: { org: "a" } },
    );
    const outer = stage.$lookup.pipeline;
    expect(outer[0]).toEqual(keepRegion);
    const inner = outer[2].$lookup.pipeline;
    expect(inner).toEqual([{ $match: { org: "a" } }, keepName, byId]);
  });

  test("inside a $facet branch", () => {
    const [stage] = scoped("plain", [
      {
        $facet: {
          joined: [lookup("companies", [byId])],
          count: [{ $count: "n" }],
        },
      },
    ]);
    expect(stage.$facet.joined[0].$lookup.pipeline).toEqual([keepName, byId]);
    expect(stage.$facet.count).toEqual([{ $count: "n" }, cap]);
  });

  test("a $lookup nested under an unscoped $lookup is still scoped", () => {
    const [stage] = scoped("plain", [
      lookup("plain", [byId, lookup("companies", [byId], "company")]),
    ]);
    const outer = stage.$lookup.pipeline;
    expect(outer[0]).toEqual(byId);
    expect(outer[1].$lookup.pipeline).toEqual([keepName, byId]);
  });

  test("a localField join into a prefixed collection is refused when validated", () => {
    expect(() =>
      validatePipeline({
        collection: "plain",
        pipeline: [
          {
            $lookup: {
              from: "companies",
              localField: "company_id",
              foreignField: "_id",
              as: "company",
            },
          },
        ],
        catalog,
      }),
    ).toThrow(/\$lookup into "companies" must use let and pipeline/);
  });

  test("the same join is refused when only listing touched collections", () => {
    expect(() =>
      touchedCollections({
        collection: "plain",
        pipeline: [
          {
            $lookup: {
              from: "companies",
              localField: "company_id",
              foreignField: "_id",
              as: "company",
            },
          },
        ],
        catalog,
      }),
    ).toThrow(/must use let and pipeline/);
  });

  test("a localField join into a collection the request scopes is refused at execution", () => {
    const pipeline = [
      {
        $lookup: {
          from: "notes",
          localField: "note_id",
          foreignField: "_id",
          as: "note",
        },
      },
    ];
    // Valid on its own: the catalog gives notes no prefix.
    expect(() => scoped("plain", pipeline)).not.toThrow();
    expect(() => scoped("plain", pipeline, { notes: { org: "a" } })).toThrow(
      /\$lookup into "notes" must use let and pipeline/,
    );
  });

  test("a localField join into an unscoped collection still works", () => {
    const pipeline = [
      {
        $lookup: {
          from: "plain",
          localField: "plain_id",
          foreignField: "_id",
          as: "plain",
        },
      },
    ];
    expect(scoped("orders", pipeline)).toEqual([keepRegion, ...pipeline, cap]);
  });
});

describe("unscoped pipelines", () => {
  test("a collection with neither prefix nor scope runs the validated pipeline unchanged", () => {
    const pipeline = [
      { $match: { status: "paid" } },
      {
        $lookup: {
          from: "plain",
          let: { id: "$_id" },
          pipeline: [byId, { $facet: { a: [{ $count: "n" }] } }],
          as: "self",
        },
      },
      { $facet: { a: [{ $count: "n" }] } },
    ];
    const validated = validatePipeline({
      collection: "plain",
      pipeline,
      catalog,
    }).pipeline;
    expect(
      scopePipeline({ collection: "plain", pipeline: validated, catalog }),
    ).toEqual(validated);
  });
});

describe("scope and prefix shape", () => {
  test("a scope naming a collection not in the catalog is refused", () => {
    expect(() => scoped("orders", [], { secrets: { org: "a" } })).toThrow(
      /Invalid scope: collection "secrets" is not in the collections catalog/,
    );
  });

  test("a scope that is not an object of $match queries is refused", () => {
    expect(() => scoped("orders", [], [{ org: "a" }])).toThrow(
      /Invalid scope: scope must be an object/,
    );
    expect(() => scoped("orders", [], { orders: "a" })).toThrow(
      /Invalid scope: the scope for "orders" must be a \$match query object/,
    );
  });

  test("a scope with no condition is refused, since it would read every row", () => {
    expect(() => scoped("orders", [], { orders: {} })).toThrow(
      /Invalid scope: the scope for "orders" has no condition/,
    );
  });

  test("a scope field that resolved to nothing is refused, since it would match rows missing the field", () => {
    for (const missing of [null, undefined]) {
      expect(() => scoped("orders", [], { orders: { org: missing } })).toThrow(
        /Invalid scope: the scope for "orders" has no value for "org"/,
      );
    }
  });

  test("a value that resolved to nothing inside an operator or a logical branch is refused", () => {
    const cases = [
      [{ org: { $eq: null } }, "org.\\$eq"],
      [{ org: { $in: ["a", null] } }, "org.\\$in.1"],
      [{ $or: [{ org: "a" }, { org: undefined }] }, "\\$or.1.org"],
    ];
    for (const [query, path] of cases) {
      expect(() => scoped("orders", [], { orders: query })).toThrow(
        new RegExp(`the scope for "orders" has no value for "${path}"`),
      );
    }
    expect(() =>
      scoped("orders", [], { orders: { org: { $in: ["a", "b"] } } }),
    ).not.toThrow();
  });

  test("a null under a negation limits the rows, so it is allowed", () => {
    for (const query of [
      { owner: { $ne: null } },
      { owner: { $nin: [null] } },
      { owner: { $not: { $eq: null } } },
      { $nor: [{ owner: null }] },
    ]) {
      expect(scoped("notes", [], { notes: query })).toEqual([
        { $match: query },
        cap,
      ]);
    }
  });

  test("two negations cancel, so the null is refused again", () => {
    expect(() =>
      scoped("orders", [], { orders: { owner: { $not: { $ne: null } } } }),
    ).toThrow(/has no value for "owner\.\$not\.\$ne"/);
  });

  test("an empty $and / $or branch is refused, since it would read every row", () => {
    const cases = [
      [{ $or: [{ org: "a" }, {}] }, "\\$or.1"],
      [{ $and: [{}] }, "\\$and.0"],
      [{ org: "a", $or: [{ $and: [{}] }] }, "\\$or.0.\\$and.0"],
      // $nor of $nor of an empty branch reads every row again.
      [{ $nor: [{ $nor: [{}] }] }, "\\$nor.0.\\$nor.0"],
    ];
    for (const [query, path] of cases) {
      expect(() => scoped("orders", [], { orders: query })).toThrow(
        new RegExp(
          `the scope for "orders" has an empty condition at "${path}"`,
        ),
      );
    }
  });

  test("an empty branch under a $nor reads no rows, so it is allowed", () => {
    for (const query of [{ $nor: [{}] }, { $nor: [{ $or: [{}] }] }]) {
      expect(scoped("notes", [], { notes: query })).toEqual([
        { $match: query },
        cap,
      ]);
    }
  });

  test("an empty prefix adds nothing and allows a localField join", () => {
    const emptyCatalog = { ...catalog, companies: { prefix: [] } };
    const pipeline = [
      {
        $lookup: {
          from: "companies",
          localField: "company_id",
          foreignField: "_id",
          as: "company",
        },
      },
    ];
    const validated = validatePipeline({
      collection: "plain",
      pipeline,
      catalog: emptyCatalog,
    }).pipeline;
    expect(
      scopePipeline({
        collection: "plain",
        pipeline: validated,
        catalog: emptyCatalog,
      }),
    ).toEqual([...pipeline, cap]);
  });

  test("a prefix that is not an array of stages is refused", () => {
    const badCatalog = { orders: { prefix: keepRegion } };
    expect(() =>
      scopePipeline({
        collection: "orders",
        pipeline: [],
        catalog: badCatalog,
      }),
    ).toThrow(/Invalid catalog: the prefix of "orders" must be an array/);
  });
});

describe("tenant wall", () => {
  const tenant = { field: "organization_id", value: "org-a" };
  const wall = { $match: { organization_id: "org-a" } };

  test("the tenant $match goes first, before scope and prefix", () => {
    expect(
      scoped(
        "orders",
        [{ $match: { region: "EU" } }],
        { orders: { org: "a" } },
        tenant,
      ),
    ).toEqual([
      wall,
      { $match: { org: "a" } },
      keepRegion,
      { $match: { region: "EU" } },
      cap,
    ]);
  });

  test("a collection with neither prefix nor scope is still walled", () => {
    expect(scoped("plain", [], undefined, tenant)).toEqual([wall, cap]);
  });

  test("every $lookup sub-pipeline starts with the tenant $match, two deep and inside $facet", () => {
    const [stage] = scoped(
      "plain",
      [
        {
          $facet: {
            joined: [
              lookup("plain", [byId, lookup("companies", [byId], "company")]),
            ],
          },
        },
      ],
      undefined,
      tenant,
    ).slice(1);
    const outer = stage.$facet.joined[0].$lookup.pipeline;
    expect(outer).toEqual([wall, byId, expect.any(Object)]);
    expect(outer[2].$lookup.pipeline).toEqual([wall, keepName, byId]);
  });

  test("a localField join into an unscoped collection gains a sub-pipeline holding the tenant $match", () => {
    const join = {
      $lookup: {
        from: "plain",
        localField: "plain_id",
        foreignField: "_id",
        as: "plain",
      },
    };
    expect(scoped("plain", [join], undefined, tenant)).toEqual([
      wall,
      { $lookup: { ...join.$lookup, pipeline: [wall] } },
      cap,
    ]);
  });

  test("a localField join into a collection the request scopes is still refused", () => {
    const join = {
      $lookup: {
        from: "notes",
        localField: "note_id",
        foreignField: "_id",
        as: "note",
      },
    };
    expect(() =>
      scoped("plain", [join], { notes: { org: "a" } }, tenant),
    ).toThrow(/\$lookup into "notes" must use let and pipeline/);
  });

  test("no verdict leaves the pipeline as it was", () => {
    expect(scoped("plain", [], undefined, null)).toEqual([cap]);
  });
});
