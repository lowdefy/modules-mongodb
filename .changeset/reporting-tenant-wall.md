---
"@lowdefy/modules-mongodb-plugins": minor
"@lowdefy/modules-mongodb-ai-reporting": minor
---

**AI reporting works under `auth.organizations.policy: tenant`.** The `ReportingData` connection declared no tenant capability, so any app on the `tenant` policy that included `ai-reporting` failed to build with "Connection type ReportingData declares no tenant capability". It now implements the tenant scoping contract. Every reporting query starts with a `$match` on the caller's active organization, and so does every `$lookup` inside it, at any depth and inside `$facet`. AI-authored queries, saved report sections, report filters and the agent's own reads therefore see only the caller's organization. A `localField` / `foreignField` `$lookup` keeps working: it gains a sub-pipeline holding the organization `$match`. Under `pinned` (the default) nothing changes.

Under `tenant`, every collection in the reporting catalog must carry `organization_id`, views included; one without it returns no rows. A view's own `$lookup` runs inside MongoDB, outside the wall. See [The collections catalog](https://github.com/lowdefy/modules-mongodb/blob/main/docs/ai-reporting/reference/catalog.md#organizations-the-tenant-wall).
