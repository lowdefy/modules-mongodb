---
title: The collections catalog
module: ai-reporting
type: reference
concepts:
  [
    catalog,
    roles,
    confidentiality,
    field-scoping,
    row-scoping,
    display-hints,
    bootstrap,
    view-leak,
  ]
---

# The collections catalog

The `catalog` var is the reporting module's single most important input. It is two things at once:

1. **The data dictionary** — the agent's knowledge of what it can query, embedded in its instructions at build time.
2. **The confidentiality and authorization boundary** — the allowlist the [query engine](../concepts/open-query-engine.md) validates every pipeline against.

The agent can only describe and query what the catalog declares. See [Vars](vars.md) for the generated schema summary; this page explains the shape and its semantics.

## Shape

`catalog` is a map keyed by collection name. Each entry describes one collection (or view):

```yaml
catalog:
  demo_orders:
    roles: [reporting-viewer] # optional — see "roles semantics" below
    description: >
      Synthetic customer orders — one document per order, with totals,
      quantities, status and channel.
    fields:
      region:
        type: string
        description: Customer region
        values: [North, South, East, West] # enum values — feed select/multiselect filter options
      total:
        type: number
        description: Order total, money.
        format: currency # display hints — prompt material only
        currency: USD
        locale: en-US
        decimals: 2
    relationships:
      - field: customer_id
        collection: demo_companies
        foreignField: _id
```

| Key             | Type                                                      | Meaning                                                                                                                                                    |
| --------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `roles`         | `string[]` (optional)                                     | User roles allowed to query this collection. **Absent or empty = any authenticated user** (see below).                                                     |
| `description`   | `string`                                                  | What the collection holds — prompt material for the agent.                                                                                                 |
| `fields`        | `map` of field name → field entry (optional)              | Per-field type, description, enum values, and display hints.                                                                                               |
| `relationships` | array of `{ field, collection, foreignField }` (optional) | Which fields join to which collections, so the agent can author correct `$lookup`s.                                                                        |
| `prefix`        | array of pipeline stages (optional)                       | Stages run first on every read of this collection, typically a `$project` keeping the allowed fields. See [Field and row scoping](#field-and-row-scoping). |

A **field entry** carries `type` (one of `string`, `number`, `boolean`, `date`, `object`, `array`), `description`, an optional enum `values` array, and the optional display hints `format`, `currency`, `locale`, `decimals`. Field names may be dotted paths into sub-documents (`profile.name`, `created.timestamp`).

## Roles semantics

- **Absent or empty `roles` means any authenticated user may query the collection.** Role-gating is opt-in per collection.
- **Declaring a collection in the catalog is itself the act of exposing it.** There is no separate "enable" flag — presence is the gate.
- **The engine enforces the union of roles across every touched collection.** A pipeline whose base collection and `$lookup.from` targets carry `roles` lists requires the caller to satisfy _every_ non-empty list among them. If any touched collection is role-gated and the caller holds none of its roles, the whole pipeline is rejected.

Declaring a collection exposes _all_ its fields unless its entry has a `prefix`, and _all_ its rows unless the request passes a `scope` for it. See [Field and row scoping](#field-and-row-scoping).

## Field and row scoping

Two settings narrow what a query can read from a collection. A collection with neither is read as it is stored.

### `prefix`: the fields a query can read

`prefix` is an array of stages the app writes, run before the first stage of every query on the collection and before the first stage of every `$lookup` into it, at any depth and inside `$facet`. A field the prefix drops is gone before any query stage runs, so a query cannot return it, `$match` on it, probe it with `$regex`, `$sort` or `$group` by it, or reach it through a report filter: it reads as missing.

The usual prefix is one `$project` keeping the allowed fields. To keep one sub-key of a map whose keys vary, such as the `rating` of each answer in a `response` map keyed by question, rebuild the map with `$objectToArray`, `$map` and `$arrayToObject`:

```yaml
catalog:
  survey_responses:
    description: Survey responses, one per respondent.
    prefix:
      - $project:
          region: 1
          submitted_at: 1
          response:
            $arrayToObject:
              $map:
                input:
                  $objectToArray: $response
                as: answer
                in:
                  k: $$answer.k
                  v:
                    rating: $$answer.v.rating
    fields:
      region: { type: string, description: Region }
      submitted_at: { type: date, description: When the response was submitted }
      response:
        type: object
        description: Answers keyed by question id; each holds only `rating` (a number)
```

A document stored as `{ region, contact: { email }, response: { q1: { rating: 4, comment: "…" } } }` reads as `{ region, response: { q1: { rating: 4 } } }`.

The prefix is server config: the engine does not check it against the query grammars, and runs it as written. A `$lookup` inside a prefix gets no scoping of its own, so keep a prefix to stages that read the collection it belongs to. Declare in `fields` only what the prefix keeps.

The catalog, prefix included, is part of the agent's instructions, which go to the model provider, and of the chat page's config, which goes to the browser. So write a prefix as a `$project` that lists the fields to keep. One that drops fields by name, such as `$project: { ssn: 0 }`, tells the agent and the browser which fields are hidden, though not what they hold.

A prefix belongs to one catalog key. A view over a prefixed collection reads the stored documents, so give the view's entry its own `prefix`, and its own `scope` in the request, or it exposes what the collection's prefix drops.

A dropped field reads as missing, so a negative match on it matches every row: `$exists: false`, `$ne`, `$nin` and a `ne` filter triple. Keep any field queries use to exclude rows, such as `deleted`.

A `$lookup` into a collection with a `prefix` must use the `let` + `pipeline` form. `localField` / `foreignField` is refused, naming the collection: MongoDB matches `foreignField` against the stored documents before the sub-pipeline runs, so a join on a hidden field would confirm a guessed value.

### `scope`: the rows a caller can read

`scope` is a property of the `AnalyticsPipeline` request, not of the catalog: a map from collection name to a `$match` query holding the rows this caller may read. The module's own endpoints do not pass a `scope` yet, so today it applies to `AnalyticsPipeline` requests an app writes itself against the `ReportingData` connection.

```yaml
scope:
  survey_responses:
    owner_id:
      _user: id
```

Don't write a `scope` on `organization_id`: under `policy: tenant` the [tenant wall](#organizations-the-tenant-wall) already limits every read to the caller's organization, and under `pinned` there is one organization.

It runs first on the collection, before the `prefix`, at the root and inside every `$lookup` into that collection, so a `$lookup` into it must use `let` + `pipeline` too. A `scope` naming a collection that is not in the catalog is refused. So is a scope with no condition, or with an empty `$and` / `$or` branch, since `{}` matches every row. So is a value that is `null` or missing at any depth, inside an operator such as `$eq` or `$in` or a `$and` / `$or` branch (as when the signed-in user lacks the attribute it is wired from), since `{ org: null }` matches every row with no `org`.

`$ne`, `$nin`, `$not` and `$nor` reverse both rules. Under one of them a `null` limits the rows, so `{ owner: { $ne: null } }` keeps the rows that have an owner, and an empty branch matches nothing, so `{ $nor: [{}] }` reads no rows. Both are allowed. Two of them cancel: `{ owner: { $not: { $ne: null } } }` matches every row with no owner, so it is refused like `{ owner: null }`.

**Set `scope` on the server only**: from `_user`, or from config the server evaluates, the same way the request's `roles` is wired. Never take it from `_payload`. A caller who can set `scope` reads whichever rows they name.

On the root collection the order is: the tenant wall's `$match` (under `policy: tenant`), then the `scope` `$match`, then the `prefix`, then the report filters' `$match`, then the query's own stages, then the row cap.

## Organizations: the tenant wall

Under `auth.organizations.policy: tenant`, the `ReportingData` connection is behind the [tenant wall](../../shared/org-scoping.md) like every other module connection. Every query starts with `{ $match: { organization_id: <the caller's active organization> } }`, and so does every `$lookup` inside it, at any depth and inside `$facet`. A query reads only the caller's organization wherever it reaches. Nothing in the catalog or the request turns this on, and no catalog entry or `scope` should filter on `organization_id` itself.

- **Every catalog collection must carry `organization_id`, views included.** One without it matches nothing under the wall. A view that `$group`s or `$project`s must keep the field.
- **A view's own `$lookup` is outside the wall.** It runs inside MongoDB when the view is read, so a view that joins collections across organizations joins every organization's rows into each row. Join in the query instead, or match `organization_id` inside the view's `$lookup`.
- **The wall runs before the `prefix`**, so a `prefix` that drops `organization_id` still reads only the caller's organization.
- **A `localField` / `foreignField` `$lookup` still works** into a collection with no `prefix` or `scope`. The wall gives it a sub-pipeline holding the organization `$match`, so the joined array holds only the caller's organization's rows.
- **A request with no active organization fails**, as on every walled connection. A request declaring `tenant: none` reads every organization's rows, which is the framework's visible, read-only exception.

Under `pinned` (the default) no organization filter is added.

## Where the catalog binds

The module wires the catalog onto its own `reporting-data` connection (via `_module.var: catalog`), so every query validates against the same catalog by construction — requests never carry one.

**If your app remaps `reporting-data` onto its own connection entry, you must bind the catalog there yourself.** A `connections:` remap replaces the module's connection definition entirely, including the catalog binding — without it, the engine has no catalog and rejects every pipeline. Set `catalog:` on the app connection's `properties`, referencing the same file the module var uses so the two cannot drift:

```yaml
- id: reporting-analytics # app connection reporting-data is remapped to
  type: ReportingData
  properties:
    databaseUri:
      _secret: REPORTING_DATA_MONGODB_URI
    catalog:
      _ref: modules/ai-reporting/catalog.yaml
```

A remap replaces the module's connection **entirely**, so it also replaces the `databaseUri` the module pointed at `REPORTING_DATA_MONGODB_URI`. Point the app connection at a read-only principal too, or the remap silently removes the [second safety layer](../concepts/open-query-engine.md#the-two-layer-security-model) — the validator would be the only thing standing between an AI-authored pipeline and a read-write credential.

See `apps/demo/lowdefy.yaml` for the worked example. (The demo deliberately remaps onto the app's shared read-write URI so it needs no second secret — convenient for a demo, wrong for production.)

## Display hints are prompt material, not enforcement

`format`, `currency`, `locale`, `decimals`, and a field's enum `values` are **prompt material only.** The agent copies them into the [presentation contracts](presentation-contract.md) it authors, so a field formats consistently across every chart, KPI, table, and report that touches it. The engine never enforces them against the data — they shape the agent's output, nothing more. (Enum `values` do double as the fallback option source for a report's select/multiselect filters — see [Filter binding](presentation-contract.md#filter-binding).)

## The bootstrap workflow

The curated catalog is a trusted, human-owned artifact. To lower the cost of the first draft across many collections, the `lowdefy-reporting-catalog` CLI — a bin of the plugin package the module already requires — drafts one from a live database. See [Bootstrap a catalog from a live database](../how-to/bootstrap-catalog.md) for installation, credentials and options; in outline it:

1. It connects with the reporting **read-only principal** (the same credential the engine queries with — see the [provisioning steps](../../shared/secrets.md#read-only-reporting-principal-reporting_data_mongodb_uri)), lists collections and views, and `$samples` a bounded number of documents from each.
2. It infers per-field types, flattens sub-documents into dotted paths (down to `--depth` levels, default 4), notes arrays, and detects low-cardinality string fields as candidate enums.
3. Optionally it asks a model (via the reporting AI gateway) to draft descriptions, confirm enum candidates, propose display hints, and infer relationships from field naming.

Two properties make the draft safe to hand a human:

- **It fails closed.** Every collection entry is emitted **commented out.** An active entry with empty `roles` would be queryable by any authenticated user, so declaring a collection must be a deliberate human act — **uncommenting an entry is that act.** An unedited draft checked in declares nothing.
- **`roles` are never AI-drafted.** The script emits `roles` only as an empty placeholder for the curator to fill.

Re-runs are **schema-drift detection**: collections, fields, relationships, and enum values are emitted in deterministic sorted order, so a re-run against a changed schema diffs cleanly against the curated file. (Descriptions come from the model and may vary slightly; `$sample` is random, so rarely-present fields and observed enum values can flicker between runs.)

This CLI is never a runtime path — the engine reads only the curated, committed `catalog` var.

## The view-leak caveat

A cataloged collection may be a **MongoDB view** whose own definition `$lookup`s into a collection that is **not** declared in the catalog. The engine sees only the view name and never inspects the view's underlying pipeline, and a DB-wide `read` principal can read the view's targets — so such a view can leak data past the catalog boundary.

When you declare a view in the catalog, **auditing its definition is an operator responsibility**: every collection it reaches must be one you intend to expose. Deployments that cannot audit their views should narrow the read-only principal to per-collection grants instead. See [Secrets → View-leak audit responsibility](../../shared/secrets.md#view-leak-audit-responsibility).
