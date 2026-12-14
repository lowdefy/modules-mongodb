import { MongoMemoryServer } from "mongodb-memory-server";

import AnalyticsPipeline from "./AnalyticsPipeline.js";
import getMongoDb, { clearMongoClientCache } from "../../mongo/getMongoDb.js";

// Two organizations' rows side by side in the same collections, read by a
// caller in org-a through every path a pipeline can take to another row: the
// root collection, a report filter, a let + pipeline $lookup, a localField
// $lookup, $lookup two deep, $facet, and a $match or $group on the tenant
// field itself. None may return a row of org-b.

const ORG_A = { field: "organization_id", value: "org-a" };

const catalog = {
  orders: { description: "Orders." },
  customers: { description: "Customers." },
  regions: { description: "Regions." },
  // A prefix that drops the tenant field must not hide it from the wall.
  orders_without_org: {
    description: "Orders, tenant field projected away.",
    prefix: [{ $project: { total: 1 } }],
  },
};

const orders = [
  {
    _id: "a1",
    organization_id: "org-a",
    customer_id: "c1",
    region: "North",
    total: 10,
  },
  {
    _id: "a2",
    organization_id: "org-a",
    customer_id: "c1",
    region: "South",
    total: 20,
  },
  {
    _id: "b1",
    organization_id: "org-b",
    customer_id: "c1",
    region: "North",
    total: 1000,
  },
  {
    _id: "b2",
    organization_id: "org-b",
    customer_id: "c2",
    region: "North",
    total: 2000,
  },
];

// The same customer id in both organizations: a join on customer_id alone
// would pull the other organization's customer into the result.
const customers = [
  {
    _id: "ca1",
    organization_id: "org-a",
    customer_id: "c1",
    name: "Alpha A",
    region: "North",
  },
  {
    _id: "cb1",
    organization_id: "org-b",
    customer_id: "c1",
    name: "Alpha B",
    region: "North",
  },
  {
    _id: "cb2",
    organization_id: "org-b",
    customer_id: "c2",
    name: "Bravo B",
    region: "North",
  },
];

const regions = [
  { _id: "North", organization_id: "org-a" },
  { _id: "South", organization_id: "org-a" },
  { _id: "North-b", organization_id: "org-b" },
];

const quiet = { logger: { log: () => {} } };
let server;
let connection;

beforeAll(async () => {
  server = await MongoMemoryServer.create();
  connection = {
    databaseUri: server.getUri(),
    databaseName: "tenant",
    catalog,
  };
  const { mongoDb } = await getMongoDb(connection, quiet);
  await mongoDb.collection("orders").insertMany(orders);
  await mongoDb.collection("orders_without_org").insertMany(orders);
  await mongoDb.collection("customers").insertMany(customers);
  await mongoDb.collection("regions").insertMany(regions);
});

afterAll(async () => {
  await clearMongoClientCache();
  await server.stop();
});

function run(collection, pipeline, extra = {}, tenant = ORG_A) {
  return AnalyticsPipeline({
    request: { query: { collection, pipeline }, ...extra },
    connection,
    tenant,
  });
}

const otherOrg = /org-b|Alpha B|Bravo B|1000|2000|North-b/;

test("the root collection returns only the caller's organization", async () => {
  const rows = await run("orders", [{ $sort: { _id: 1 } }]);
  expect(rows.map((row) => row._id)).toEqual(["a1", "a2"]);
});

test("with no verdict (pinned policy) every row is read, as before", async () => {
  const rows = await run("orders", [{ $count: "n" }], {}, null);
  expect(rows).toEqual([{ n: 4 }]);
});

test("a $match on the other organization's id matches nothing", async () => {
  const rows = await run("orders", [
    { $match: { organization_id: "org-b" } },
    { $count: "n" },
  ]);
  expect(rows).toEqual([]);
});

test("a $group on the tenant field sees one organization", async () => {
  const rows = await run("orders", [
    { $group: { _id: "$organization_id", total: { $sum: "$total" } } },
  ]);
  expect(rows).toEqual([{ _id: "org-a", total: 30 }]);
});

test("a report filter triple cannot reach the other organization", async () => {
  const rows = await run("orders", [{ $count: "n" }], {
    filters: [{ field: "organization_id", op: "eq", value: "org-b" }],
  });
  expect(rows).toEqual([]);
});

test("a localField $lookup joins only the caller's organization", async () => {
  const rows = await run("orders", [
    { $match: { _id: "a1" } },
    {
      $lookup: {
        from: "customers",
        localField: "customer_id",
        foreignField: "customer_id",
        as: "customer",
      },
    },
  ]);
  expect(rows[0].customer.map((c) => c.name)).toEqual(["Alpha A"]);
});

test("a let + pipeline $lookup, two deep and inside $facet, joins only the caller's organization", async () => {
  const rows = await run("regions", [
    {
      $facet: {
        joined: [
          {
            $lookup: {
              from: "orders",
              let: { region: "$_id" },
              pipeline: [
                { $match: { $expr: { $eq: ["$region", "$$region"] } } },
                {
                  $lookup: {
                    from: "customers",
                    let: { id: "$customer_id" },
                    pipeline: [
                      { $match: { $expr: { $eq: ["$customer_id", "$$id"] } } },
                    ],
                    as: "customer",
                  },
                },
              ],
              as: "orders",
            },
          },
          { $sort: { _id: 1 } },
        ],
      },
    },
  ]);
  const joined = rows[0].joined;
  expect(joined.map((region) => region._id)).toEqual(["North", "South"]);
  expect(joined[0].orders.map((order) => order._id)).toEqual(["a1"]);
  expect(joined[0].orders[0].customer.map((c) => c.name)).toEqual(["Alpha A"]);
  expect(JSON.stringify(rows)).not.toMatch(otherOrg);
});

test("a prefix that drops the tenant field is still walled", async () => {
  const rows = await run("orders_without_org", [
    { $group: { _id: null, total: { $sum: "$total" } } },
  ]);
  expect(rows).toEqual([{ _id: null, total: 30 }]);
});

test("a request scope narrows within the caller's organization", async () => {
  const rows = await run("orders", [{ $project: { _id: 1 } }], {
    scope: { orders: { region: "North" } },
  });
  expect(rows).toEqual([{ _id: "a1" }]);
});
