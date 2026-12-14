import { MongoMemoryServer } from "mongodb-memory-server";

import AnalyticsPipeline from "./AnalyticsPipeline.js";
import getMongoDb, { clearMongoClientCache } from "../../mongo/getMongoDb.js";

// Each leak a hidden field could have, tried against a real MongoDB: the
// catalog's prefix keeps `region`, `respondent_id`, `org` and each answer's
// `rating`, and drops `contact` and each answer's free-text `comment`.

const keepRatings = {
  $project: {
    region: 1,
    respondent_id: 1,
    org: 1,
    response: {
      $arrayToObject: {
        $map: {
          input: { $objectToArray: "$response" },
          as: "answer",
          in: { k: "$$answer.k", v: { rating: "$$answer.v.rating" } },
        },
      },
    },
  },
};

const catalog = {
  survey_responses: {
    description: "Survey responses.",
    prefix: [keepRatings],
  },
  respondents: {
    description: "People who answered.",
    prefix: [{ $project: { region: 1 } }],
  },
  regions: { description: "Regions." },
};

const responses = [
  {
    _id: "r1",
    region: "North",
    org: "a",
    respondent_id: "p1",
    contact: { email: "alpha@example.test" },
    response: {
      q1: { rating: 4, comment: "first comment" },
      q2: { rating: 2, comment: "second comment" },
    },
  },
  {
    _id: "r2",
    region: "South",
    org: "b",
    respondent_id: "p2",
    contact: { email: "bravo@example.test" },
    response: { q1: { rating: 5, comment: "third comment" } },
  },
  {
    _id: "r3",
    region: "North",
    org: "a",
    respondent_id: "p3",
    contact: { email: "charlie@example.test" },
    response: { q1: { rating: 3, comment: "fourth comment" } },
  },
];

const respondents = [
  {
    _id: "p1",
    region: "North",
    name: "Person One",
    email: "alpha@example.test",
  },
  {
    _id: "p2",
    region: "South",
    name: "Person Two",
    email: "bravo@example.test",
  },
  {
    _id: "p3",
    region: "North",
    name: "Person Three",
    email: "charlie@example.test",
  },
];

const quiet = { logger: { log: () => {} } };
let server;
let connection;

beforeAll(async () => {
  server = await MongoMemoryServer.create();
  connection = {
    databaseUri: server.getUri(),
    databaseName: "scoping",
    catalog,
  };
  const { mongoDb } = await getMongoDb(connection, quiet);
  await mongoDb.collection("survey_responses").insertMany(responses);
  await mongoDb.collection("respondents").insertMany(respondents);
  await mongoDb
    .collection("regions")
    .insertMany([{ _id: "North" }, { _id: "South" }]);
});

afterAll(async () => {
  await clearMongoClientCache();
  await server.stop();
});

function run(collection, pipeline, extra = {}) {
  return AnalyticsPipeline({
    request: { query: { collection, pipeline }, ...extra },
    connection,
  });
}

function count(collection, match, extra) {
  return run(collection, [{ $match: match }, { $count: "n" }], extra).then(
    (rows) => rows[0]?.n ?? 0,
  );
}

test("an empty pipeline returns only the fields the prefix keeps", async () => {
  const rows = await run("survey_responses", [{ $sort: { _id: 1 } }]);
  expect(rows[0]).toEqual({
    _id: "r1",
    region: "North",
    org: "a",
    respondent_id: "p1",
    response: { q1: { rating: 4 }, q2: { rating: 2 } },
  });
  expect(JSON.stringify(rows)).not.toMatch(/example\.test|comment/);
});

test("$replaceRoot to $$ROOT returns no hidden field", async () => {
  const rows = await run("survey_responses", [
    { $replaceRoot: { newRoot: "$$ROOT" } },
  ]);
  expect(JSON.stringify(rows)).not.toMatch(/example\.test|comment/);
});

test("a caller $match on a hidden field matches nothing", async () => {
  expect(
    await count("survey_responses", { "contact.email": "alpha@example.test" }),
  ).toBe(0);
  expect(
    await count("survey_responses", {
      "response.q1.comment": "first comment",
    }),
  ).toBe(0);
  // The same $match shape on a kept field does match: the zero above is the
  // prefix, not a broken query.
  expect(await count("survey_responses", { "response.q1.rating": 4 })).toBe(1);
});

test("a $regex probe on a hidden field returns the same count for every pattern", async () => {
  const counts = [];
  for (const pattern of ["^a", "^b", "^c", "example", ".*", "^$"]) {
    counts.push(
      await count("survey_responses", {
        "contact.email": { $regex: pattern },
      }),
    );
  }
  expect(new Set(counts)).toEqual(new Set([0]));
  // On a kept field the same probe tells patterns apart.
  expect(await count("survey_responses", { region: { $regex: "^N" } })).toBe(2);
  expect(await count("survey_responses", { region: { $regex: "^S" } })).toBe(1);
});

test("$regexMatch in $expr on a hidden field matches nothing", async () => {
  expect(
    await count("survey_responses", {
      $expr: {
        $regexMatch: { input: "$contact.email", regex: "^alpha" },
      },
    }),
  ).toBe(0);
});

test("$group on a hidden field yields one null group", async () => {
  const rows = await run("survey_responses", [
    { $group: { _id: "$contact.email", n: { $sum: 1 } } },
  ]);
  expect(rows).toEqual([{ _id: null, n: 3 }]);
});

test("$sort on a hidden field leaves the order the kept fields give", async () => {
  const byEmailDesc = await run("survey_responses", [
    { $sort: { "contact.email": -1, _id: 1 } },
    { $project: { _id: 1 } },
  ]);
  expect(byEmailDesc.map((row) => row._id)).toEqual(["r1", "r2", "r3"]);
});

test("a filters triple on a hidden field matches nothing", async () => {
  const rows = await run("survey_responses", [{ $count: "n" }], {
    filters: [
      { field: "contact.email", op: "eq", value: "alpha@example.test" },
    ],
  });
  expect(rows).toEqual([]);
  const kept = await run("survey_responses", [{ $count: "n" }], {
    filters: [{ field: "region", op: "eq", value: "North" }],
  });
  expect(kept).toEqual([{ n: 2 }]);
});

test("scope limits the rows before the caller's first stage", async () => {
  const rows = await run(
    "survey_responses",
    [{ $group: { _id: "$org", n: { $sum: 1 } } }],
    { scope: { survey_responses: { org: "a" } } },
  );
  expect(rows).toEqual([{ _id: "a", n: 2 }]);
});

test("a $lookup into a prefixed collection reads only the kept fields, two deep and inside $facet", async () => {
  const joinRespondents = {
    $lookup: {
      from: "respondents",
      let: { id: "$respondent_id" },
      pipeline: [{ $match: { $expr: { $eq: ["$_id", "$$id"] } } }],
      as: "respondent",
    },
  };
  const joinResponses = {
    $lookup: {
      from: "survey_responses",
      let: { region: "$_id" },
      pipeline: [
        { $match: { $expr: { $eq: ["$region", "$$region"] } } },
        { $sort: { _id: 1 } },
        joinRespondents,
      ],
      as: "responses",
    },
  };
  const rows = await run("regions", [
    { $facet: { joined: [joinResponses, { $sort: { _id: 1 } }] } },
  ]);
  const north = rows[0].joined[0];
  expect(north._id).toBe("North");
  expect(north.responses).toHaveLength(2);
  expect(north.responses[0].respondent).toEqual([
    { _id: "p1", region: "North" },
  ]);
  expect(JSON.stringify(rows)).not.toMatch(/example\.test|comment|Person/);
});

test("a $lookup sub-pipeline cannot match on a hidden field of the joined collection", async () => {
  const rows = await run("regions", [
    {
      $lookup: {
        from: "respondents",
        let: { region: "$_id" },
        pipeline: [
          { $match: { $expr: { $eq: ["$region", "$$region"] } } },
          { $match: { email: { $regex: "^a" } } },
        ],
        as: "matches",
      },
    },
    { $project: { n: { $size: "$matches" } } },
  ]);
  expect(rows.map((row) => row.n)).toEqual([0, 0]);
});

test("scope applies inside a $lookup into the scoped collection", async () => {
  const rows = await run(
    "regions",
    [
      {
        $lookup: {
          from: "survey_responses",
          let: { region: "$_id" },
          pipeline: [{ $match: { $expr: { $eq: ["$region", "$$region"] } } }],
          as: "responses",
        },
      },
      { $project: { n: { $size: "$responses" } } },
      { $sort: { _id: 1 } },
    ],
    { scope: { survey_responses: { org: "b" } } },
  );
  expect(rows).toEqual([
    { _id: "North", n: 0 },
    { _id: "South", n: 1 },
  ]);
});

test("a localField $lookup into a prefixed collection is refused", async () => {
  await expect(
    run("regions", [
      {
        $lookup: {
          from: "respondents",
          localField: "_id",
          foreignField: "email",
          as: "hit",
        },
      },
    ]),
  ).rejects.toThrow(/\$lookup into "respondents" must use let and pipeline/);
});
