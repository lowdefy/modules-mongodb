---
"@lowdefy/modules-mongodb-ai-reporting": patch
---

**Reports keep saving, charting and querying once Lowdefy refuses `$` keys in payloads.** The Lowdefy release that closes MongoDB operator injection refuses a browser payload holding any key that starts with `$`. A report section's pipeline is MongoDB stages (`$match`, `$group`), so three endpoints now allow those keys at the pipeline paths only: `create-report` at `spec.sections.query.pipeline`, `query-data` at `query.pipeline`, and `chart-data` at `query.pipeline` and `colors` (a map keyed by series names, which come from the data). A `$` key anywhere else, in report and section ids, filter values or any other field, is still refused with a 400. Upgrade Lowdefy to the release that carries that check together with this one; on an older Lowdefy the build warns that `payloadOperators` is an unknown key and the endpoints work as before. An app that sends report pipelines through its own endpoints declares the same on them.
