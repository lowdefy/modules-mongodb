import { test, expect } from "../fixtures.js";
import { ORDERS, REPORTS, USER_A, callEndpoint } from "./helpers.js";

// Lowdefy refuses a browser payload holding a key that starts with "$". A report section's
// query pipeline is MongoDB stages by design, so create-report, chart-data and query-data allow
// "$" keys under the pipeline (and chart-data under its series-colour map) and nowhere else.
// Driven through the endpoints, the way the report page and the save-report sheet call them.

const ordersByStatus = {
  collection: "demo_orders",
  pipeline: [
    { $match: { status: { $in: ["paid", "pending"] } } },
    { $group: { _id: "$status", revenue: { $sum: "$total" } } },
    { $project: { _id: 0, status: "$_id", revenue: 1 } },
  ],
};

const chartSection = {
  type: "chart",
  label: "Revenue by status",
  chart: "bar",
  query: ordersByStatus,
  x: "status",
  y: ["revenue"],
};

const tableSection = {
  type: "table",
  label: "Revenue by status",
  query: ordersByStatus,
  columns: [
    { key: "status", label: "Status" },
    { key: "revenue", label: "Revenue" },
  ],
};

test("a report whose pipelines hold $ stages saves, draws its chart and runs its query", async ({
  ldf,
  page,
  mdb,
}) => {
  await mdb.seed("demo_orders", ORDERS);
  await ldf.user(USER_A);

  const saved = await callEndpoint(page, "create-report", {
    spec: {
      title: "Revenue by status",
      description: "Paid and pending orders.",
      sections: [chartSection, tableSection],
    },
    conversation_id: null,
  });
  expect(saved.status).toBe(200);
  expect(saved.response?.ok).toBe(true);
  const reportId = saved.response.report_id;
  const stored = await mdb.collection(REPORTS).findOne({ _id: reportId });
  const [chart, table] = stored.spec.sections;
  expect(chart.query.pipeline[0]).toEqual(ordersByStatus.pipeline[0]);

  // The report page re-queries a stored section by reference.
  const drawn = await callEndpoint(page, "chart-data", {
    report_id: reportId,
    section_id: chart.id,
    colors: { paid: "#1677ff", pending: "#fa8c16" },
  });
  expect(drawn.status).toBe(200);
  expect(drawn.body?.success).toBe(true);
  expect(drawn.response.option.series).toHaveLength(1);

  const rows = await callEndpoint(page, "query-data", {
    report_id: reportId,
    section_id: table.id,
  });
  expect(rows.status).toBe(200);
  expect(rows.body?.success).toBe(true);
  expect(rows.response).toHaveLength(2);
});

test("a query or chart sent whole runs with $ stages in its pipeline", async ({
  ldf,
  page,
  mdb,
}) => {
  await mdb.seed("demo_orders", ORDERS);
  await ldf.user(USER_A);

  // The chat's Download CSV button sends the query itself.
  const rows = await callEndpoint(page, "query-data", {
    query: ordersByStatus,
  });
  expect(rows.status).toBe(200);
  expect(rows.body?.success).toBe(true);
  expect(rows.response).toHaveLength(2);

  // A series named by the data can start with "$", and so can its key in the colour map.
  const drawn = await callEndpoint(page, "chart-data", {
    chart: "bar",
    title: "Revenue by status",
    x: "status",
    y: ["revenue"],
    query: ordersByStatus,
    colors: { $paid: "#1677ff" },
  });
  expect(drawn.status).toBe(200);
  expect(drawn.body?.success).toBe(true);
});

test("a $ key outside the pipeline is refused", async ({ ldf, page, mdb }) => {
  await mdb.seed("demo_orders", ORDERS);
  await ldf.user(USER_A);

  // Refused by Lowdefy's "$" check; a Lowdefy without that check refuses each of these
  // through payloadSchema instead.
  const report = await callEndpoint(page, "create-report", {
    spec: {
      title: { $ne: null },
      description: "Paid and pending orders.",
      sections: [tableSection],
    },
    conversation_id: null,
  });
  expect(report.status).toBe(400);
  expect(report.body?.message).toContain("title");
  expect(await mdb.collection(REPORTS).countDocuments({})).toBe(0);

  const rows = await callEndpoint(page, "query-data", {
    report_id: { $ne: null },
    section_id: "s1",
  });
  expect(rows.status).toBe(400);
  expect(rows.body?.message).toContain("report_id");

  const drawn = await callEndpoint(page, "chart-data", {
    report_id: "r1",
    section_id: { $ne: null },
  });
  expect(drawn.status).toBe(400);
  expect(drawn.body?.message).toContain("section_id");
});
