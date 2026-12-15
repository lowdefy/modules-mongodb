---
"@lowdefy/modules-mongodb-support": patch
---

**The support panel's report form no longer raises an error on every page before a type is chosen.** The Type field's help text looked up the chosen type with `_get`, and with no type chosen yet the lookup found nothing, so each page that showed the Help launcher logged "_get.from is not an object or array" at `support_report.type`. The field now shows no help until a type is picked. Nothing to change in your app.
