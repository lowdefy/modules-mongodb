---
"@lowdefy/modules-mongodb-plugins": minor
"@lowdefy/modules-mongodb-ai-reporting": patch
---

**ai-reporting's `chart-data` endpoint refuses an invalid chart spec with the validator's message.** A spec it can't draw, such as `stacked: true` on a line chart, used to fail as a server fault: it was logged as a server error and the caller saw "Something went wrong." It is now a refusal: logged as a warning, and the caller's error carries the reason, for example "Invalid chart spec: stacked only applies to bar charts". Nothing to change in your app.

The plugin's `_analytics` operator gains `checkChartSpec`, which answers `{ spec, refusal }` where `validateChartSpec` throws, so a routine can `:reject` with the refusal.
