---
"@lowdefy/modules-mongodb-plugins": patch
---

**A workflow action, workflow or parent action id that reads no record is refused with its own message instead of "Something went wrong."** Submitting an action, changing its fields, cancelling or closing a workflow, or starting one under a parent action, with an id that is missing or belongs to another organization, now throws a Lowdefy `UserError` such as `Action "act-1" was not found.` The tenant wall reads another organization's record as not found, so the caller cannot tell the two apart. A workflow type missing from the workflows config, and other engine faults, stay server errors. Nothing to change in your app.
