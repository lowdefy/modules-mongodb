---
"@lowdefy/modules-mongodb-plugins": minor
"@lowdefy/modules-mongodb-ai-reporting": minor
---

**The reporting catalog can hide fields, and a request can limit rows.** Declaring a collection in the catalog exposed every field it stores: an empty pipeline returned whole documents, and a `$match` or `$regex` on an undeclared field could probe its values. A catalog entry now takes an optional `prefix`, an array of stages (typically one `$project` keeping the allowed fields) that runs before the first stage of every query on that collection and before the first stage of every `$lookup` into it, at any depth and inside `$facet`. A field the prefix drops cannot be returned, filtered, sorted, grouped on or reached through a report filter. A prefix belongs to its catalog key: give a view over a prefixed collection its own `prefix`.

The `AnalyticsPipeline` request also takes `scope`, a map from collection name to a `$match` query holding the rows the caller may read. It runs first on that collection, before the `prefix`, at the root and inside every `$lookup`. Set it on the server, from `_user` or server-evaluated config like `roles`, never from `_payload`. A `scope` naming a collection that is not in the catalog is refused, and so is one with no condition or a value that resolved to `null` anywhere in it, `$eq`, `$in` and `$or` branches included (a user missing the attribute), since either would widen the rows. The module's own endpoints do not pass a `scope` yet.

A `$lookup` into a collection with a `prefix` or a `scope` must use `let` + `pipeline`; `localField` / `foreignField` is refused, because MongoDB matches `foreignField` against the stored documents before any scoping stage runs. Collections with neither behave exactly as before, so nothing changes on upgrade until you add a `prefix` or wire `scope`. See [The collections catalog](https://github.com/lowdefy/modules-mongodb/blob/main/docs/ai-reporting/reference/catalog.md#field-and-row-scoping).
