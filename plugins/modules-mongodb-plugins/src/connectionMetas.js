// Build-side tenant capability declaration, read by the build from types.js.
// `tenant: true` types implement the scoping contract, so under
// auth.organizations.policy: tenant their connections are scoped by default
// and may declare `tenant: shared`; `tenant: false` types hold no organization
// data and are never scoped. The runtime half is the `meta.tenant` on each
// connection's export, and connectionMetas.test.js keeps the two in step.
const connectionMetas = {
  AiText: { tenant: false },
  EventsTimeline: { tenant: true },
  ReportingData: { tenant: true },
  SupportWebhook: { tenant: false },
  WorkflowAPI: { tenant: true },
};

export default connectionMetas;
