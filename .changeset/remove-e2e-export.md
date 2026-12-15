---
"@lowdefy/modules-mongodb-plugins": major
---

**The plugin's `./e2e` export is gone.** `@lowdefy/modules-mongodb-plugins/e2e` held Playwright helpers for driving MessageComposer from an app's own Playwright specs. The modules are now tested with Lowdefy journeys, and Playwright has left this repository. If your app imports `@lowdefy/modules-mongodb-plugins/e2e`, remove the import: move those specs to Lowdefy journeys, or keep a copy of the helpers in your app. Nothing else in the plugin changes.
