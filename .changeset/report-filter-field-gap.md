---
"@lowdefy/modules-mongodb-plugins": patch
"@lowdefy/modules-mongodb-ai-reporting": patch
---

**A report's filter controls and the scope line and Reset under them share one box, so the line sits one field gap below the controls.** On Lowdefy 8 the line sat 24px below the controls: Lowdefy 8's field gap (16px) under each control, plus the report content area's 8px row gap. It now sits 16px below, the same as the block after a form's fields in the other modules, and moves with an app's `--lf-field-gap`. On Lowdefy 7 it sat 8px below, because Lowdefy 7 added no gap under a control. Nothing to change in an app.
