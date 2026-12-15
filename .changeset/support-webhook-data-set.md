---
"@lowdefy/modules-mongodb-plugins": patch
---

**Support webhooks run under Lowdefy journey data sets.** The `SupportWebhook` connection now declares `meta.dataSet: "walled"`. It holds no database address and calls no outside service, so a journey that runs on a data set checks a delivery's signature for real instead of being refused. Nothing changes outside journeys, and apps need no change.
