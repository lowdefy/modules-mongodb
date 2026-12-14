# @lowdefy/modules-mongodb-companies

## 3.0.0

No changes in this release.

## 2.1.1

## 2.1.0

## 2.0.1

## 2.0.0

### Major Changes

- [#316](https://github.com/lowdefy/modules-mongodb/pull/316) [`e857039`](https://github.com/lowdefy/modules-mongodb/commit/e8570395614810b639ca73540b8aa6764fe3e854) Thanks [@Gervwyk](https://github.com/Gervwyk)! - **Breaking: v2 makes the files module safe for an app with many organizations.** Until now anyone signed in who held a file's key could get a download link for it, whatever organization or record it belonged to, could keep or forward that S3 link after their access ended, and could save a record over another file's key. Every file operation now goes through a files module endpoint that loads the record and runs an access check the app can supply. Every file a module shows is a stable link on the app's own domain, `/api/endpoints/...`, that checks the caller's session and access each time it is opened and then redirects to an S3 link signed for 60 seconds. Every module and the plugin move to 2.0.0 together, on Lowdefy 7.2.0 or later (the first release with link endpoints). Files already uploaded stay where they are and keep working, so there is no data migration.

  To upgrade an app:

  1. **Move to Lowdefy 7.2.0.** Set `lowdefy: 7.2.0` in `lowdefy.yaml` and move the `lowdefy` and `@lowdefy/*` packages to 7.2.0.
  2. **Move off the removed files requests.** The `get-entity-files`, `upload-policy` and `download-policy` page requests and the `download-policy` component export are gone. The `file-manager`, `file-card` and `file-list` components need no page requests now. An app that lists, uploads, saves or deletes files itself calls the endpoints `list-files`, `upload-policy`, `save-file` and `delete-file` (`files/<endpoint>` in app config). `save-file` takes `{ entity_type, entity_id, key, thumbnail?, file_title?, file_category?, metadata? }` with a key `upload-policy` minted, and `delete-file` takes `{ file_id }`. A file opens through the `file` link endpoint, `GET /api/endpoints/files/file/<key>`. See `docs/files/reference/endpoints.md`.
  3. **Decide who may work with a record's files.** Without config, every signed-in member of the organization may. To narrow it, write an app endpoint that answers `{ allowed: true }` or `{ allowed: false, message }` for `{ operation, entity_type, entity_id, file_id }` and name it in the files module's `access_check: { endpoint_id }` var. It may be asked about a record that is not saved yet (the activities module mints an activity's id before saving it).
  4. **Check the upload limits.** Uploads are capped at `max_file_size`, 25 MB by default; raise it if the app takes larger files. Set `allowed_content_types` to limit the types `upload-policy` accepts.
  5. **Point the download blocks at a link endpoint.** FileDownload, FileManager, EventsTimeline, DataDescriptions and SmartDescriptions take `linkEndpointId` (and an optional `linkPath`, path segments before the key) in place of `s3GetPolicyRequestId`; with only the old property set they show no links. Use `files/file` for files module records, and the workflows module's `form-file` with `linkPath: [workflow_id]` for workflow form files. Each file renders as a plain link that opens in a new tab and can be copied.
  6. **An app that signs its own files** for these blocks writes a link endpoint (`type: Api`, `link: true`). It gets `{ path, query }` as its payload, where `path` is everything after its id, loads the record the file belongs to, checks access, and returns the signed URL to redirect to; to refuse, it rejects with a `:status` (`:reject: …` with `:status: 404`).
  7. **Refused files show a bare status page.** A file link opened while signed out answers 401, and one the endpoint refuses (not found, deleted, another organization's, or refused by `access_check`) a 404 with no body, which the new tab shows as the browser's own status page. The `access_check` message is no longer shown on a download; it still shows on list, upload, save and delete.
  8. **`onDownload` and the `download-file` event mean "clicked".** FileManager's `onDownload`, the `file-manager` and `file-card` components' `on_download` var and their `download-file` event (with `log_events`) fire when a file link is clicked, not when a download is verified: a refused file still logs, and opening a copied link does not. Treat them as a client-side record, not an audit trail.
  9. **Events timeline:** the `events-timeline` component's `s3GetPolicyRequestId` var is now `file_link_endpoint_id`, null by default. Set it to `files/file` to show links for files on `event.files`. A file there that is not a file record answers 404.
  10. **Workflows:** the `file_download` field's `s3GetPolicyRequestId` var is replaced by `link_endpoint_id` and `link_path`, which default to the workflows module's `form-file` with the page's `[workflow_id]`, so form files keep opening with no app config. Drop `s3GetPolicyRequestId`; to show files module records in the field, set `link_endpoint_id: files/file` and `link_path: []`. The overview pages no longer pull in the files module's `download-policy`.
  11. **Workflow form uploads must carry the organization.** The app's `upload_files` request (the `file_upload` field's `s3PostPolicyRequestId`) must mint keys under `{organization_id}/workflows/`, for example `{organization_id}/workflows/{workflow type}/{uuid}/{name}`; see the `file_upload` field in `docs/workflows/reference/form-components.md`. Submitting a form refuses a new file under any other key, and `form-file` opens only those keys and keys from before the upgrade, so a form file with another organization's key, or a files module or support key, no longer opens.
  12. **Apps that share workflow data share a base path and a workflows entry id.** Images pasted into a workflow rich-text field are saved as a `form-file` link that holds the app's base path and the workflows module's entry id, so every app that shows the same workflow data must use the same base path and the same entry id for the workflows module. Images saved before the upgrade keep their S3 URLs.
  13. **Notification attachments need sign-in.** The notifications `file-download` page is no longer public: a signed-out recipient who opens an emailed attachment goes through sign-in first, and only the notification's recipient can open it. Emailed links don't change.
  14. **List every uploading domain in the bucket's CORS.** Uploads still go straight from the browser to S3. An app served on several domains lists each one in the bucket's CORS `AllowedOrigins`. File links carry no host, so they work on every domain, each checked with that domain's session.
  15. **Support uploads** land under `{organization_id}/support/{user id}/`, or `support/{user id}/` for a user with no organization. An app that signs or checks support keys by the `support/{user id}/` prefix must accept the organization prefix too.
  16. **Guard the app's own signing requests.** A page request that signs any key the browser sends gives anyone signed in every object in the bucket, including other organizations' files. An app that signs its own download links for other prefixes in the same bucket (chat attachments, for example) should sign only keys under the caller's own prefix and return a null key for any other, as `apps/demo/modules/ai-assistant/attachment_requests.yaml` does.

  New uploads land under `{organization_id}/files/{entity_type}/{entity_id}/`; older objects keep their keys and still open, because signing goes by the record rather than the key. The other entries in this release give each module's changes in full.

### Minor Changes

- [#317](https://github.com/lowdefy/modules-mongodb/pull/317) [`d916f08`](https://github.com/lowdefy/modules-mongodb/commit/d916f08c2a60be3366b4739d24bf022a045d62a0) Thanks [@Gervwyk](https://github.com/Gervwyk)! - The Members and Invitations tables (user-admin) and the Companies list table (companies) now use Lowdefy's `Table` block instead of AgGrid, so an app that drops the AgGrid plugin keeps these pages. Columns, row click, cell content and the empty state are unchanged. Needs a Lowdefy version that ships `@lowdefy/blocks-table`.

  Apps must change `components.table_columns` on both modules: it now takes `Table` columns, not AgGrid column definitions. Rename `headerName` to `title`, give each column a `key` (`field` stays, and defaults to the key), move `cell.type` to the column's `type`, and replace `cellRenderer` with an `html` column's `cell.template` or a `tag` column's `options`. For example `{ headerName: Department, field: profile.department }` becomes `{ key: department, field: profile.department, title: Department }`.

  Rows on the Members and Invitations tables still sort on the server (the sort menu), so header sorting is off there; the invitation actions are one buttons column that fires `onResend`, `onCancel` and `onReinvite`.

### Patch Changes

- [#317](https://github.com/lowdefy/modules-mongodb/pull/317) [`e859586`](https://github.com/lowdefy/modules-mongodb/commit/e8595867d8a95779cfcb6f2b200fe8f51ec44423) Thanks [@Gervwyk](https://github.com/Gervwyk)! - **companies:** Save on the edit page and Create on the new page check only the company form's fields, not every input on the page, so required fields in blocks the app's layout mounts (such as a report drawer) cannot stop them.

## 1.4.1

## 1.4.0

## 1.3.0

## 1.2.0

## 1.1.0

## 1.0.0

### Major Changes

- [#303](https://github.com/lowdefy/modules-mongodb/pull/303) [`f7659a7`](https://github.com/lowdefy/modules-mongodb/commit/f7659a77af93cd37291a62869accf0cfcd123f7d) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **Breaking: the modules need Lowdefy 7.** This release moves every module and the plugins package to Lowdefy 7 and its auth engine, page paths, tenant wall, websockets and Lucide icons. Apps on Lowdefy 5 or 6 stay on the previous release.

  To upgrade, move the app to Lowdefy 7 (`lowdefy upgrade` applies the framework codemods), then work through the breaking entries in this release, chiefly:

  - **Icon names** are Lowdefy 7 semantic and Lucide names; icon names an app passes into module vars need the same rewrite.
  - **`app_name` is gone.** Declare `slug:` on the root of `lowdefy.yaml` and drop the var from every module entry.
  - **`user-account` and `user-admin` run on the Better Auth engine**, with contacts linked to their auth user and organization authority separate from app roles.
  - **Search:** `request_stages.filter_match` takes plain `$match` clauses, the new `atlas_search` var picks Atlas `$search` or a regex fallback, and the Atlas Search index contract changes.
  - **Events:** `contact_page_url` is replaced by `contact_page_id`.
  - **ai-reporting:** the app lists the module's `report-policy` in `policies.dynamicBlocks`, and the report endpoints return `report_id` without `url`.
  - **`profile.picture`** is derived by every write, and `create-contact` mints the contact `_id` itself.

### Minor Changes

- [#127](https://github.com/lowdefy/modules-mongodb/pull/127) [`b8a2ef6`](https://github.com/lowdefy/modules-mongodb/commit/b8a2ef697323f432926ba784b2e49ff88a599140) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **Breaking: the `app_name` module var is replaced by Lowdefy's `_app` operator.** Apps now declare their identity once, as `slug:` on the root of `lowdefy.yaml`, and every module reads it directly with `_build.app: slug`.

  Migration for consumers:

  - Add `slug: <your-app-slug>` to the root of `lowdefy.yaml` if it isn't there already. It must be kebab-case (`^[a-z][a-z0-9]*(-[a-z0-9]+)*$`) — Lowdefy validates it, and referencing an undeclared slug fails the build.
  - Remove the `app_name:` var from every module entry. `activities`, `companies`, `contacts`, `deals`, `notifications`, `user-account`, `user-admin` and `workflows` no longer declare it.
  - `events.display_key` is now optional, defaulting to the app's own slug. Drop it unless the app deliberately renders another app's event display strings.
  - If a `change_stamp` override baked in an app-attribution literal (`app_name: my-app`), change the value to `{ _build.app: slug }`. The stamp field keeps the name `app_name`.
  - Any shared config file that existed only to hold `app_name` (e.g. an `app_config.yaml`) can be deleted.

  No data migration is required — the slug produces the same string the `app_name` var did, and no stored field or key is renamed. `created.app_name` keeps its name on event and notification documents.

  Connection schema changes in `@lowdefy/modules-mongodb-plugins`: the `WorkflowAPI` connection property `app_name` is renamed to `slug`, and the `EventsTimeline` connection property `app_name` is renamed to `display_key` (it carries the events module's `display_key`, which may legitimately differ from the slug). Apps wiring these connections directly must rename the property keys.

- [#242](https://github.com/lowdefy/modules-mongodb/pull/242) [`9e083dc`](https://github.com/lowdefy/modules-mongodb/commit/9e083dc8a2696abeee3c91004c75fdc2606196d8) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **Breaking: icon names are Lowdefy 7 semantic and Lucide names.** Lowdefy 7 replaces react-icons with Lucide and fails the build on a react-icons name, so every `AiOutline*`, `AiFill*` and `Lu*` name in the modules and the plugin blocks is rewritten with the `@lowdefy/codemods` `v7-0-0/react-icons-to-lucide.json` table: a semantic name (`edit`, `delete`, `mail`) where one fits, otherwise the Lucide name (`Waypoints`, `FileSpreadsheet`).

  The modules now need a Lowdefy version with Lucide icons. Glyphs the table marks for review: filled status icons (`check-circle`, `close-circle`, `CircleAlert`) are outline, the FileManager's PDF and Word icons are both `FileText` and its Excel icon is `FileSpreadsheet`, and the Cluster icon is `Waypoints`.

  Apps that pass icon names into module vars (menu entries, enum `icon` fields, `event_types`) need the same rewrite; `lowdefy upgrade` applies it.

- [#303](https://github.com/lowdefy/modules-mongodb/pull/303) [`f7659a7`](https://github.com/lowdefy/modules-mongodb/commit/f7659a77af93cd37291a62869accf0cfcd123f7d) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **Module links follow Lowdefy page paths and `basePath`.** No module builds a page URL by hand any more, so nothing breaks when a page has a `path` or the app has a `basePath`.

  - **Pages with paths.** The layout `page` component takes a `path` var, such as `tickets/{ticket_id}`, to serve the page at a URL pattern.
  - **Record links.** Links in HTML (company and contact lists, the activities timeline, the company hierarchy, the deal card and the deal's people, the workflow open-actions card and the overview subtitle) are `data-page-id` links, so they move within the app without a full page load. `DataDescriptions` and `SmartDescriptions` render contact and company links with Lowdefy's `Link`, and `ActionSteps`, `WorkflowProgress` and `EventsTimeline` pass a link's `pathParams` to it. The sign-in, sign-up, forgot-password and accept pages link to each other by page id.
  - **Workflows.** A workflow's `entity:` block takes `id_path_key`, the entity page's path placeholder for the entity id (for a page at `deals/{deal_id}`, `id_path_key: deal_id`); the entity link then carries the id in `pathParams`. `id_query_key` defaults to `_id` only when `id_path_key` is not set, so set both to also pass the id in the query. `tracker.start_link` and the custom-kind `status_map` `link:` / `view_link:` cells take `pathParams` next to `urlQuery`, with the same `action_id: true` / `entity_id: true` sentinels. Breadcrumbs, the return to the entity after a terminal signal, the events timeline and the deal's open items pass `pathParams` too.
  - **Breaking (events): `contact_page_url` is replaced by `contact_page_id`.** Set it to the contact page's id, such as `contacts/view`. The contact id goes in the query as `contact_id_query_key` (default `_id`), in the path value `contact_id_path_key` names when the page has a path like `contacts/{contact_id}`, or both. The events-timeline component takes the same three vars per call, and the `EventsTimeline` block takes `contactPageId`, `contactIdQueryKey` and `contactIdPathKey` in place of `contactPageUrl`. The timeline's avatar, timestamp and note @mentions link to the contact page; `note-capture` stores each @mention as a `#contact-<id>` link, and mentions in notes saved before this show unlinked.
  - **Breaking (ai-reporting): `generate-report`, `create-report` and `duplicate-report` return `{ ok, report_id }` without `url`.** Open a report with a `Link` to the `report` page and `urlQuery: { report_id }`. The reporting agent points the user to the panel's "Reports from this chat" list instead of replying with a link.
  - **Fix (deals):** deal event titles name the user as plain text. The old link pointed at `/contacts/view` with the user's id, which is not a contact id.

- [#303](https://github.com/lowdefy/modules-mongodb/pull/303) [`b4aad44`](https://github.com/lowdefy/modules-mongodb/commit/b4aad4444fe14a4ad47dc22c2ec1e24c8cc4fe65) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **Breaking: `request_stages.filter_match` takes plain MongoDB `$match` clauses instead of Atlas Search `compound` clauses.** In `contacts`, `companies` and `activities` the structural filters moved out of `$search` into a standard `$match`, so the consumer filter hook is now standard query syntax and applies in both search modes. The var stays an **array**; only each element's syntax changes, and the clauses are composed via `$and` rather than shallow-merged, so a clause using `$or` is safe.

  These modules also gain a boolean **`atlas_search`** var (default `true`). Leave it `true` and text search runs through Atlas `$search` as before. Set it `false` — on `contacts`, `companies`, `activities` and `deals` — and text search falls back to a case-insensitive `$regex` `$or` over the same fields, which runs on any MongoDB: identical substring matching, but no relevance ranking and an unindexed collection scan, so it suits development and small collections rather than production at scale.

  With `atlas_search: true` the `$search` stage is **unconditional** — it runs on every list load, empty search box included, and only its contents vary. This is required by the tenant wall rather than chosen: `$search` must be a pipeline's first stage, so the wall cannot prepend its organization filter and the request declares `tenant: authored` and carries the clause in `compound.filter` instead. That declaration is static per request while the search term is runtime, so a `$search` emitted only when a term happened to be present would be audited on the search path and refused on the browse path. The term clauses therefore sit in `compound.must` (a `should` alongside a `filter` clause ranks without narrowing, which would return every row for any term), and `compound.filter` always carries one clause — the audited `organizationId` equality under `tenant`, an `exists` match-all on `_id` under `pinned`, since Atlas refuses a compound whose clause lists are all empty. With `atlas_search: false` there is no `$search` at all and the wall scopes the leading `$match` mechanically.

  **This version changes the Atlas Search index contract**, so a consumer upgrading must update their cluster's `default` index to match the requirement documented in the version they move to. The mappings narrow to the text fields **plus the two paths `compound.filter` needs** — `organizationId` as a `token` (the authored tenant clause; a string `equals` requires that mapping specifically and no `dynamic` setting creates it) and `_id` (the `pinned` match-all). The structural filters are no longer evaluated by `mongot`, so their old `token`/`date` mappings are unused. `storedSource` now differs per collection: whole-document stored source is **required** on `user-contacts` and `companies`, and **not required** on `activities` and `deals`, whose requests read live documents so their post-write refetches do not show stale rows.

  Migration for consumers:

  - Rewrite any `request_stages.filter_match` clauses in MongoDB query syntax — `{ equals: { path: region, value: "x" } }` becomes `{ region: "x" }`, `{ range: { path: score, gte: 10 } }` becomes `{ score: { $gte: 10 } }`. The default `[]` is unaffected, so an app that never set the var has nothing to do.
  - For a non-Atlas deployment, set `atlas_search: false` on each searchable module entry (`contacts`, `companies`, `activities`, `deals`). Hold the value once in a shared app config file and `_ref` it from each entry, so the app has one source of truth for which mode it is in.
  - Create or update the `default` Atlas Search index per collection, following the module index references (`docs/{contacts,companies,activities}/reference/indexes.md` and `docs/deals/index.md`): whole-document `storedSource: true` on `user-contacts` and `companies`, no `storedSource` on `activities` and `deals`. **Map `organizationId` as a `token` and `_id` in every one of them**, whichever organizations policy the app runs — they are inert under `pinned`, and an index missing the `organizationId` mapping blanks every list page the moment a deployment flips to `tenant`, silently. **`deals` needs a `default` index created from scratch**: none existed before, so its search box has never worked, and the unconditional `$search` means the deal list now needs one to load at all. If `companies.name_field` is overridden, map that field in the companies index instead of `name` — otherwise Atlas `$search` silently returns no text matches on it while the regex fallback still works.
  - Before running the fallback at any size, add the regular `mongod` indexes the module index references list. They serve the filter, not the sort; without them a fallback deployment performs acceptably only at small scale.

  `user-admin` is not affected by the `filter_match` change — its clauses were already plain `$match`. Two non-breaking improvements land there: its **members and invitations** searches now treat regex metacharacters typed into the search box as literals (previously a `(` made MongoDB reject the regex and `.*` matched every row), and both filter stages compose their clauses with `$and` so no two can collide on a key.

  The same escaping fix lands on `deals`' task **Person Responsible** selector, whose contact search had the same defect. All four search boxes now route through one shared clause builder, so escaping has a single home.

### Patch Changes

- [#266](https://github.com/lowdefy/modules-mongodb/pull/266) [`97ba374`](https://github.com/lowdefy/modules-mongodb/commit/97ba37430af68d9d488d69703378ff2d9a2b1bf1) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **A contact with one name part is labelled correctly in contact lists.** The `ContactSelector` block's `appendContact` method named a newly created contact by joining the given and family names as written, so a contact with only one of them was added to the selection as `Thandi undefined` or `undefined Nkosi`. It now uses the trimmed non-empty parts joined by a space, and no name when both are empty, in which case the list item shows the email. The activities and companies contact lists, when a contact has no stored picture, now build the initials with the same rule as the shared profile derivation: the first letter of each part when both are set, otherwise the first two letters of the part that is set, and `?` when neither is.

- [#277](https://github.com/lowdefy/modules-mongodb/pull/277) [`8ca77a4`](https://github.com/lowdefy/modules-mongodb/commit/8ca77a4b4a7752ac344d69bf6e44dd65434d12a1) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **Pages whose title comes from a runtime operator no longer show "[object Object]" as the browser-tab title.** The server writes the tab title without evaluating operators, so the layout page component now uses `title` only when it is a string at build time, and otherwise the page's `type` (for example "Company"), or the page id when there is none. The new and edit pages of activities, companies, contacts and deals build their `type` at build time, so their tab reads, for example, "Edit Company".

## 0.48.0

## 0.47.0

## 0.46.0

## 0.45.0

## 0.44.2

## 0.44.1

## 0.44.0

## 0.43.1

## 0.43.0

## 0.42.0

## 0.41.0

## 0.40.0

## 0.39.1

## 0.39.0

## 0.38.0

## 0.37.0

## 0.36.0

## 0.35.0

## 0.34.0

## 0.33.0

## 0.32.1

## 0.32.0

## 0.31.1

## 0.31.0

## 0.30.0

## 0.29.0

## 0.28.0

## 0.27.0

## 0.26.0

## 0.25.1

## 0.25.0

## 0.24.0

## 0.23.1

## 0.23.0

## 0.22.0

## 0.21.0

## 0.20.0

## 0.19.0

## 0.18.0

## 0.17.0

## 0.16.0

## 0.15.0

## 0.14.1

## 0.14.0

### Minor Changes

- [#108](https://github.com/lowdefy/modules-mongodb/pull/108) [`784e63c`](https://github.com/lowdefy/modules-mongodb/commit/784e63c103dfffa100a2e79e889c18352fff1e4e) Thanks [@Yianni99](https://github.com/Yianni99)! - Add optional component vars for consumers that need required/empty-state control:

  - `company-selector` gains a `required` var (default `false`) — sets the block
    required so a page-level `Validate` flags an empty company selection, instead
    of the consumer hand-rolling a submit guard.
  - `file-list` gains an `empty_text` var (default `"No files"`) — overrides the
    empty-state message.

## 0.13.0

## 0.12.0

## 0.11.0

## 0.10.1

## 0.10.0

### Patch Changes

- [#93](https://github.com/lowdefy/modules-mongodb/pull/93) [`cd5373f`](https://github.com/lowdefy/modules-mongodb/commit/cd5373fe86aaa28f2b41a2baf64114b99fd065d2) Thanks [@JohannMoller](https://github.com/JohannMoller)! - Company selector now consumes `request_stages.selector`. The stages are injected into the company-selector aggregation after the base active-company `$match` and before the label projection, so consumer stages can filter or derive on raw document fields — e.g. excluding app-specific soft-delete markers from pickers. Previously the var was documented in the manifest but never applied.

- [#96](https://github.com/lowdefy/modules-mongodb/pull/96) [`5742843`](https://github.com/lowdefy/modules-mongodb/commit/5742843c5be12cb2a67325efad52516bde5b1fc3) Thanks [@JohannMoller](https://github.com/JohannMoller)! - Standardise soft-delete reads on the `deleted` change-stamp shape.

  The regular-MongoDB requests (`get_company`, `get_company_children`, `get_descendant_company_ids`, `get_companies_for_selector`) matched live companies with `deleted: { $ne: true }`, which only excludes a boolean `deleted: true` and would let soft-deleted docs through once `deleted` is a change-stamp object. They now use `deleted.timestamp: { $exists: false }`, matching the Atlas Search reads and the rest of the repo. See the [soft-delete convention](https://github.com/lowdefy/modules-mongodb/blob/main/docs/shared/soft-delete.md).

  Migration is only needed if a host app previously wrote a boolean `deleted: true`; promote those to a change stamp:

  ```js
  db.companies.updateMany({ deleted: true }, [
    {
      $set: {
        deleted: { timestamp: "$updated.timestamp", user: "$updated.user" },
      },
    },
  ]);
  ```

## 0.9.2

## 0.9.1

## 0.9.0

### Patch Changes

- [#82](https://github.com/lowdefy/modules-mongodb/pull/82) [`163529c`](https://github.com/lowdefy/modules-mongodb/commit/163529cd6063914ff715b37934feea595967ee86) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **Breaking:** the `layout` `floating-actions` component now lays its buttons out with `direction: row` + `justify: flex-end` + `wrap: nowrap` instead of `direction: row-reverse`. Buttons are now listed in natural left-to-right order (the last one renders rightmost), and the bar never wraps onto a second line.

  Migration: reverse the order of buttons in each `floating-actions` `actions:` array — what used to be listed first (and rendered rightmost under `row-reverse`) must now be listed last. Every action button must set `layout: { flex: 0 1 auto }` so it is content-sized rather than a full-width grid column; a button without it stretches full width and stacks onto its own line. Any `spacer` Box or `width` var previously used to coax right-alignment is no longer needed and should be removed.

  All in-repo callers (contacts, activities, companies, user-account, user-admin) have been updated to the new order. The workflows action-page templates (edit/view/review/error) and the shared `check-action-surface` signal bar (used by the in-context action modal and the `workflow-action-*` pages) now set `flex: 0 1 auto` on every signal button and order them so the primary action lands rightmost, fixing buttons that previously stacked onto multiple lines and left-aligned. The signal bar's `justify` was also corrected from the invalid `flex-end` token to `end` (Lowdefy's justify map only accepts `end`; `flex-end` silently fell back to left alignment).

- [#82](https://github.com/lowdefy/modules-mongodb/pull/82) [`3dbbbdf`](https://github.com/lowdefy/modules-mongodb/commit/3dbbbdfd5c5fa930671c82dda7a8933d41feebb8) Thanks [@SamTolmay](https://github.com/SamTolmay)! - Follow-on to the title-block eyebrow/status-pill work: wire two modules the first pass missed, fix a title-bar layout bug, and relocate the user record stamp.

  - **layout** — the title bar's change-stamp subtitle now **wraps** instead of being a single `nowrap`/ellipsis line. The previous styling gave the title column a min-content width equal to the full subtitle, which on narrower bars pushed the page actions (e.g. the Edit button) onto a new row. The title column is now `flex: 1 1 0` and the page-actions block `flex: 0 0 auto`, so the actions always hold the right edge and the subtitle wraps within the remaining width. (Verified in a headless-browser render of the exact DOM.)
  - **user-admin** gains a status pill on the view and edit pages. A new `modules/user-admin/enums/user_statuses.yaml` enum (active / open invite / disabled) backs it, and `get_user` now emits a `status` slug derived the same way as the list table's `active` column (disabled > open invite > active). The enum uses the antd preset green / blue / red colour families so the title pill matches the existing AgGrid Tag in the list — the table tag mechanism is unchanged. The view page no longer renders the created/modified stamp as a title subtitle; that audit info moves into the **Access** sidebar card (next to "Signed up"), and the Access card's status Tag is removed since the title pill now shows status.
  - **companies** view / edit / new pages are migrated to the eyebrow + title shape (entity type moved out of the hand-concatenated `"{label}: {name}"` heading into the `type` eyebrow; `loading` added on the request-backed view page). These pages used the title bar before the redesign but were not migrated with the other modules.

## 0.8.1

## 0.8.0

### Minor Changes

- [#79](https://github.com/lowdefy/modules-mongodb/pull/79) [`a56d14a`](https://github.com/lowdefy/modules-mongodb/commit/a56d14aff3bf01dc014871ee51f38a30e96288e6) Thanks [@Saiby100](https://github.com/Saiby100)! - Lock linked-company edits on the activity edit page.

  - Companies: `company-selector` accepts a new `disabled` var (default `false`) that renders the selector read-only.
  - Activities: new `disable_company_edit` var (default `false`). When `true`, the edit page renders the linked-companies selector disabled, so linked companies stay visible but can't be changed after creation. The new page and quick-capture prefill still set companies; detail-page chips and list-table tags are unaffected.

### Patch Changes

- [#68](https://github.com/lowdefy/modules-mongodb/pull/68) [`b7f8ca8`](https://github.com/lowdefy/modules-mongodb/commit/b7f8ca83a3fb553bb7b68aca0a3bbd79b02823b0) Thanks [@Yianni99](https://github.com/Yianni99)! - Activities: add basic/complex type gating, clean up the detail view, and fix runtime + warning issues surfaced by demo testing.

  **Activities**

  - New `type: basic | complex` field on each `activity_types` entry. Basic activities (built-in: `call`, `email`) are created in `default_stage` and have no transition UI; complex activities (built-in: `meeting`) keep the full Mark done / Reopen / Cancel lifecycle. Existing consumer-defined types without an explicit `type` default to `complex` (full UI).
  - Type gating enforced at three layers: table action-column cell renderers (em-dash for basic), CallAPI skip conditions (defence in depth for empty-cell clicks), and view-page button visibility. Stage chip on the detail view header is also hidden for basic activities.
  - **Breaking: linked contacts are now stored as reference objects.** Activity docs store a `contacts` array of `{ contact_id, name, email, verified }` reference objects (written by the contacts module's `contact-selector`) instead of the old `contact_ids` plain-id array. `create-activity` / `update-activity` accept a `contacts` payload in place of `contact_ids`, and the `activities-timeline` component's `reference_field` var takes `contacts` (matched internally on `contacts.contact_id`) instead of `contact_ids`. Emitted events still flatten the references to plain ids under `references.contact_ids`, so event reverse-lookups are unchanged. Existing data written with `contact_ids` needs a migration to the new shape.
  - Read pipelines join contact docs into a separate `contacts_enriched` field (`lookup_contacts` now matches on `contacts.contact_id`), keeping the stored reference objects intact for the edit form to round-trip back into the selector. The list table's Contacts column, detail-page contact chips, and view pages all read the enriched docs.
  - New `lookup_collections` var configures the real Mongo collection names used by the read-pipeline `$lookup` stages: `lookup_collections.contacts` (default `user-contacts`) and `lookup_collections.companies` (default `companies`). Override when an app points its connections at differently-named collections (`$lookup` `from` takes a collection name, not a connectionId).
  - New `components.contact_card_extra_fields` / `components.company_card_extra_fields` vars: extra `{ label, value }` rows rendered under each linked contact's name/email and each linked company's name on the activity-detail chips. `value` is a top-level key on the projected doc — extend the lookup stage's `$project` to surface nested source fields.
  - Form rework: the type picker is now a `SegmentedSelector` (was a dropdown `Selector`), and the linked-contacts selector relabels per type — Attendees (meeting), CC (email), Participants (otherwise). The "Additional Details" divider above consumer `fields.attributes` is removed; attribute fields now render directly after the built-in fields.
  - View detail page main column: removed the Status History section (duplicates the events timeline in the History card) and the inline Linked Contacts / Linked Companies sections (duplicates the dedicated sidebar cards).
  - View detail header: collapsed the separate type-chip / title / description blocks into a single header (title + rich-text description) with refined typography, and moved the type + current-stage pills into the wrapping card's `extra` slot. Captured date, duration (call / meeting), and direction (email) now render via a field-driven `SmartDescriptions` block whose `fields` config is the form's meta-row field defs, extracted to the shared `components/activity_meta_fields.yaml` so the form and the read-only view stay in sync.
  - Description rendering reads `description.html` instead of the whole TiptapInput value object (fixes `[object Object]` in the view). Excel export reads `description.text` for plain output.
  - `get_activities.yaml` now runs `lookup_contacts` + `lookup_companies` stages so the list table's Contacts/Companies columns populate. Dropped `returnStoredSource: true` so post-write refetches return the live doc immediately instead of waiting on Atlas Search index replication.
  - `updated_at` / `created_at` date formatting moved into the shared `add_derived_fields.yaml` stage — every consumer (detail, list, tile, options) now gets the formatted strings, not just the list page.
  - New optional `references` payload on `create-activity` and `update-activity`: any keys passed in this object are `_object.assign`'d onto both the inserted/updated doc and the emitted event's `references:` block. Lets consumers link activities to entities the module doesn't know about (e.g. `deal_ids` from a CRM app) without forking the module — existing callers passing only `contacts` / `company_ids` are unaffected.
  - `capture_activity` now forwards `prefill.references` through `onOpen` state seeding and into the create payload, and seeds `cycle_check_self_id` / `cycle_check_ids` so the embedded company-selector's `get_companies_for_selector` request doesn't `ConfigWarning` on hosts that don't otherwise declare those state keys. `pages/new.yaml` mirrors the same `references` state init and payload pass-through.
  - **Fix event display app_name keying.** Activities was writing per-event display titles under a hard-coded `display.default.title` instead of `display.{app_name}.title`, so the events module's `display_key` could never read them back (blank timeline titles). The module now declares a required `app_name` var and follows the same pattern as `companies` / `contacts`: `defaults/event_display.yaml` ships bare event-type keys, and the four write APIs wrap them under `app_name` via `_build.if_none` (override fully replaces — no merge) instead of the old `_build.object.assign`. **Breaking:** consumers must now pass `app_name` to the activities module entry.
  - `get_activities.yaml` stage filter targets `status.stage` instead of `status.0.stage` — Atlas Search can't address array elements by position, so the old path never matched and a stage filter returned zero rows.
  - Edit page fetches the activity in `onInit` instead of `onMount`, so block-level mount fetches (e.g. the file-manager's files request) see `activity_id` seeded before they fire.
  - View page mirrors the loaded activity's `type` into `_state: type` (init `null` in onInit, set on hydrate). Consumer `fields.attributes` `visible` conditions are written against `_state: type` (e.g. meeting-only fields); the key existed on the form pages via the type input block but was never set on the view page, so those conditions always evaluated false once `SmartDescriptions` started honoring `visible: false`.
  - `cycle_check_self_id` / `cycle_check_ids` initialised in onInit on every activity page that uses `company-selector` — silences the build-time `ConfigWarning` from companies' implicit `_state` references in `get_companies_for_selector.yaml`. Runtime unchanged (request `_if_none` defaults already covered it).

  **Companies / contacts**

  - `cycle_check_self_id` / `cycle_check_ids` initialised in onInit on the view pages. Any sidebar slot that hosts a `company-selector` (e.g. via the activities `tile_activities` slot-wired from the app) triggers companies' `get_companies_for_selector` request, which reads those `_state` keys. The build's `_state` validator warns when keys are referenced but undeclared on the page; the init silences the warning. Runtime unchanged (`_if_none` defaults take over).

## 0.7.0

## 0.6.0

### Minor Changes

- [`ad80095`](https://github.com/lowdefy/modules-mongodb/commit/ad800955415ff9e5858a0ce3d8fc6ddd5b241046) Thanks [@Gervwyk](https://github.com/Gervwyk)! - Bump `@lowdefy/community-plugin-mongodb` peer requirement from `^2` to `^3` across all modules that depend on it (`activities`, `companies`, `contacts`, `notifications`, `user-account`, `user-admin`). Consumer apps must update their plugin install to the v3 line; module config and exports are otherwise unchanged.

## 0.5.2

## 0.5.1

## 0.5.0

## 0.4.2

### Patch Changes

- [#50](https://github.com/lowdefy/modules-mongodb/pull/50) [`2ea6148`](https://github.com/lowdefy/modules-mongodb/commit/2ea6148f1cdfd22e0a8059c598420dbd7daa7006) Thanks [@Gervwyk](https://github.com/Gervwyk)! - Use the AgGrid block's native `loading` property for the list tables (`activities_table`, `companies_table`, `contacts_table`, `users_table`) instead of swapping the `overlayNoRowsTemplate` between `Loading...` and `No rows` via `_if`. The block now enters its built-in loading state while the list request is pending and falls back to a static `No rows` overlay once it resolves empty — the previous wiring conflated "loading" with "empty" through a single text overlay.

## 0.4.1

## 0.4.0

### Minor Changes

- [#42](https://github.com/lowdefy/modules-mongodb/pull/42) [`cb7b574`](https://github.com/lowdefy/modules-mongodb/commit/cb7b57469249d46fdd6c7b8a1b5c94636e3a3f68) Thanks [@JohannMoller](https://github.com/JohannMoller)! - Add opt-in parent/child hierarchy to the `companies` module. Companies form a directed acyclic graph (DAG) over a new top-level `parent_ids: string[]` field — each company can have multiple parents and multiple children. Gated by a single `hierarchy.enabled` var (default `false`); when disabled, the module behaves exactly as today and the `parent_ids` field is omitted from new documents.

  **What enabling `hierarchy.enabled: true` adds:**

  - **Edit form** — a new "Parent {label_plural}" multi-select section appended to the form. Self is filtered out of the options entirely; descendants render as disabled options with a "(child of this company)" suffix so users see why they can't be picked. The selector reads `state.cycle_check_self_id` and `state.cycle_check_ids`, populated by the page's `set_state` action after `get_descendant_company_ids` resolves on mount.
  - **View page** — a new "Company Hierarchy" sidebar tile with two stacked sections (Parents above, Children below) rendered as inline anchor links. Empty sections collapse; the whole tile self-hides when there's nothing to show. Soft-deleted parents are filtered out via the `$lookup` sub-pipeline; soft-deleted children are filtered out via the children request.
  - **Cycle prevention** — `update-company` runs a `$graphLookup`-based pre-check (walks upward from each candidate parent through `parent_ids`). If self appears anywhere in the ancestor closure, `:reject:` aborts the routine with the message "Selected parents would create a cycle in the company hierarchy." — surfaces to the calling form's `onError` handler.

  **New module vars (under `hierarchy`):**

  - `enabled` (bool, default `false`) — master flag.
  - `parent_label` (string, optional) — override for the parent multi-select label and parents heading.
  - `children_label` (string, optional) — override for the children heading.
  - `max_depth` (number, default `20`) — defensive cap on every `$graphLookup` in the module's pipelines (descendants resolution + cycle check). Backstops runaway traversal in the unlikely case a cycle leaks past the API check.

  **New collection field:** `parent_ids: string[]` (top-level, only emitted when `hierarchy.enabled: true`). No data migration needed — existing companies without the field behave as roots (no parents) under MongoDB multikey index semantics.

  **New module exports:**

  - `parent_selector` component — `MultipleSelector` wrapper used on the edit form (no own `onMount`; the consuming page sequences the options fetch).
  - `tile_hierarchy` component — referenced internally by the view page's sidebar.
  - `get_descendant_company_ids` request — shared by edit form (cycle-check exclusion list) and the deferred list filter; reads `_state.filter.parent_scope` with fallback to `_state._id` so one request file serves both consumers.
  - `get_company_children` request — direct-children-only multikey `$match` for the view-page tile.

  **Cleanup bundled in this release** (verified against `@lowdefy/blocks-antd@4.7.1` schemas):

  - Dropped the vestigial `optionConfig` block from `company-selector.yaml` — not in `Selector/schema.json`, not consumed by any plugin in `plugins/`. The schema's option shape (`{ label, value, disabled, ... }`) already matches the projection's output natively.
  - Switched `label: <string>` to `title: <string>` on `company-selector.yaml` — `label:` is an object on the antd schema (label-area styling), `title:` is the string-typed displayed label.

  **MongoDB version requirement.** The new `$lookup` in `get_company.yaml` uses the `localField + foreignField + pipeline` combination, which requires **MongoDB 5.0+**. Apps on older MongoDB versions need to upgrade before deploying this version.

  **Out of scope for this release:** hierarchy filter on the list page (`tasks/10-list-filter.md` spec retained for a future implementation when needed); cross-module hierarchy roll-ups (e.g. "all contacts under any descendant of X"); hierarchical permissions; bulk re-parent / drag-and-drop graph editor.

  The list filter and the related no-op Atlas Search soft-delete cleanup (`mustNot exists path: removed.timestamp` in `get_all_companies.yaml` and `get_company_excel_data.yaml`) are documented in the design's "Related cleanup" section and remain pending.

- [#43](https://github.com/lowdefy/modules-mongodb/pull/43) [`6167087`](https://github.com/lowdefy/modules-mongodb/commit/61670879121524df84b202f512c6c5bfcbf9804a) Thanks [@JohannMoller](https://github.com/JohannMoller)! - Add a `short_name` top-level field to the companies module for narrow display contexts (reports, chart axes, dense tables). The field is **required** on the create/edit form and is surfaced on the view-page core descriptions, the list table (between Name and Description), the Excel export, and the create/update API payloads.

  Toggled by a new `short_name.enabled` var (default `true`, opt-out). When set to `false`, every surface referencing `short_name` — form input, view row, table column, Excel column, API payload — is omitted at build time and the field is absent from new documents. Existing documents that already carry `short_name` keep the value on disk but won't render or be written until re-enabled.

  Apps that want `short_name` to drive selectors, table titles, and event templates can additionally set `name_field: short_name` on the module entry — the existing escape hatch already supports it.

- [#45](https://github.com/lowdefy/modules-mongodb/pull/45) [`d64b5d2`](https://github.com/lowdefy/modules-mongodb/commit/d64b5d25183f77c0f9eae925765cfa858c742eaa) Thanks [@Yianni99](https://github.com/Yianni99)! - Change `event_display` defaulting and override semantics across all event-emitting modules. The default (no override) now renders titles under the consumer's `app_name` instead of a literal `default` key, and an override fully replaces the defaults instead of merging with them.

  **Behavior changes (potentially breaking for consumers):**

  - **Override fully replaces, no merge.** Whatever you write under `event_display` is exactly what's stored on the event document. Consumers that previously relied on partial overrides being merged with the module's defaults must now list every app and event type they want rendered.
  - **Defaults file shape changed.** `modules/{name}/defaults/event_display.yaml` is now a flat `{ event-type: template }` map. The previous top-level `default:` wrapper is gone — the build wraps the flat map under the consumer's `app_name` var. Consumers that `_ref` the defaults file directly will see the new shape.
  - **`companies` now requires `app_name`.** Every event-emitting module declares its app context the same way contacts/user-admin/user-account already did. Companies consumers must add `app_name` to their module vars (typically wired from `app_config.yaml`).

  **Migration:**

  - If you didn't override `event_display`, no action needed beyond setting `app_name` on companies.
  - If you overrode `event_display`, list every app and event type you want stored — defaults no longer fill the gaps. The override shape stays `{ [app_name]: { [event-type]: template } }`.

  See [`docs/shared/event-display.md`](../../docs/shared/event-display.md) for the updated reference.

## 0.3.0

### Minor Changes

- [#34](https://github.com/lowdefy/modules-mongodb/pull/34) [`cbe3d6d`](https://github.com/lowdefy/modules-mongodb/commit/cbe3d6d40c724c76da084cbb15fc7ac4bcc9cfa2) Thanks [@JohannMoller](https://github.com/JohannMoller)! - Restructure the `companies` module's data shape so registration / contact / address / attribute fields move into opt-in section sub-objects instead of being hardcoded at the document root. Consumers wire any combination of shipped field-presets — or their own block arrays — through new `fields.{registration,contact,address,attributes}` slot vars.

  **Companies module — breaking shape changes:**

  - **Document root**: `trading_name` / `registered_name` / `registration_number` / `vat_number` / `website` removed from the document root. Display name is now `name`; the registration trio plus website / phone / email move under `registration.*` / `address.*` / `contact.*` sub-objects.
  - **`name_field` default**: flipped from `trading_name` to `name`. All read-side requests build `display_name` via `$getField` so the rename propagates without per-request edits. Apps whose collections genuinely use a different display field must set `name_field` explicitly.
  - **New `fields.X` vars**: `fields.contact`, `fields.address`, `fields.registration` (alongside existing `fields.attributes`). Each defaults to `[]` — apps that don't opt in render an empty section. Block ids inside each array must be prefixed with the section name (`contact.`, `address.`, etc.) so they bind to the matching state subtree.
  - **Field-preset library**: `field-presets/{contact-default,address-text,address-places,registration-sa}.yaml` ship under the module. `address-places.yaml` depends on a custom `PlacesAutocomplete` plugin that does not yet exist in this monorepo; consumers wiring it must supply the plugin themselves.
  - **Excel export**: fixed columns trimmed to the universal core (`id`, `name`, `description`, `updated_at`, `created_at`). Section columns move through the existing `components.download_columns` slot.

  **Migration (data):**

  ```
  trading_name              →  name
  registered_name           →  registration.registered_name
  registration_number       →  registration.registration_number
  vat_number                →  registration.vat_number
  website                   →  contact.website
  contact.primary_email     →  contact.primary_email   (unchanged)
  contact.primary_phone     →  contact.primary_phone   (unchanged)
  address.* (already nested)→  address.*               (unchanged)
  ```

  Run a one-off migration on the `companies` collection; `update-company`'s `$set` does not unset the legacy keys, so old fields will coexist with the new shape until explicitly removed.

  **Migration (apps wiring the module):**

  Add `fields.{contact,address,registration}` to your module-entry `vars` to opt into the sections. Either `_ref` the shipped presets or supply your own block arrays:

  ```yaml
  fields:
    contact:
      _ref: ../../modules/companies/field-presets/contact-default.yaml
    address:
      _ref: ../../modules/companies/field-presets/address-text.yaml
    registration:
      _ref: ../../modules/companies/field-presets/registration-sa.yaml
  ```

  `_ref` paths resolve from the consuming app's config root.

  **Contacts module:**

  `get_contact_companies` now projects `name` + `company_id` instead of the legacy `trading_name`. The contact view's linked-companies tile renders the new shape. Apps that rely on the old projection must update any custom consumers reading from this request.

  **Plugins (SmartDescriptions):**

  The `company` field-type detector signature changes from `"trading_name" in value` to `("name" in value && "company_id" in value)`, and the renderer reads `value.name` instead of `value.trading_name`. Any custom value shape that used to match on `trading_name` alone will now fall through to default rendering — pass `company_id` (or use the updated `get_contact_companies` projection) to keep the company link + icon.

## 0.2.1

### Patch Changes

- [#35](https://github.com/lowdefy/modules-mongodb/pull/35) [`930d7c1`](https://github.com/lowdefy/modules-mongodb/commit/930d7c18d1104fcc03e769907c4cae37ece3b771) Thanks [@Gervwyk](https://github.com/Gervwyk)! - Fix `@lowdefy/modules-mongodb-plugins` peer-version references in module manifests so they track the plugin's actual published version. The previous releases shipped with a hardcoded `^0.1.0` constraint inside every `module.lowdefy.yaml`, which Lowdefy's strict 0.x semver matching rejected once the plugin moved to `0.2.0` — apps that installed `@lowdefy/modules-mongodb-plugins@0.2.0` (the only version compatible with v0.2.0 modules) failed to build with `Module "events" requires plugin "@lowdefy/modules-mongodb-plugins" version "^0.1.0" but the app has version "0.2.0" installed`.

  Modules and the plugin live in the same Changesets `fixed` group, so they're always lockstep on release. `scripts/sync-module-versions.mjs` (run as part of `release:version`) now also rewrites the plugin reference in every module manifest to `^${pluginVersion}`, keeping the manifests' constraint aligned with the plugin's published version on every bump.

## 0.2.0

### Minor Changes

- [#29](https://github.com/lowdefy/modules-mongodb/pull/29) [`f9a4078`](https://github.com/lowdefy/modules-mongodb/commit/f9a40783224b093c10727f64cdb62f7cb2b39838) Thanks [@SamTolmay](https://github.com/SamTolmay)! - Remove the `collection` var from the `companies`, `events`, and `files` modules. Each module's MongoDB collection name is now hardcoded in its connection file (`companies`, `log-events`, `files` respectively). Consumers can no longer rename the underlying collection through `vars.collection` — to point a module at a different collection, remap its connection (`companies-collection`, `events-collection`, `files-collection`) via the module entry's `connections` mapping in `lowdefy.yaml`.

  **Breaking:** apps that previously set `vars.collection` on any of these modules must remove it. If a non-default collection name was in use, switch to a `connections` remap on the module entry.

- [#29](https://github.com/lowdefy/modules-mongodb/pull/29) [`2855113`](https://github.com/lowdefy/modules-mongodb/commit/28551131d91fd863b979212ce0c53d3e4da2485d) Thanks [@SamTolmay](https://github.com/SamTolmay)! - Remove the `data-upload` module. The module has been deleted from the repo along with its pages, components, requests, connections, menus, and event-type enums. Consumers using `data-upload` should pin to the previous release tag or vendor the module locally. Cross-references from `modules/shared/enums/event_types.yaml`, `apps/demo/modules.yaml`, the root `README.md`, the shared idioms doc, and the demo `.claude/guides/*.md` have been removed. The `SYNC_S3_*` secrets are no longer documented.

- [#28](https://github.com/lowdefy/modules-mongodb/pull/28) [`2c4aa70`](https://github.com/lowdefy/modules-mongodb/commit/2c4aa70f54840a33d5f21ea45539328a860d3525) Thanks [@Yianni99](https://github.com/Yianni99)! - Rename module pages from entity-prefixed IDs to semantic verbs to remove the redundant URL prefix (e.g. `/companies/companies` → `/companies/all`). Module pages now use `all`, `view`, `edit`, `new` consistently. Cross-module references via `_module.pageId:` and hardcoded scoped page IDs (`{entry-id}/{page-id}`) must be updated to the new IDs.

  Page ID changes per module:

  - `companies`: `companies` → `all`, `company-detail` → `view`, `company-edit` → `edit`, `company-new` → `new`
  - `contacts`: `contacts` → `all`, `contact-detail` → `view`, `contact-edit` → `edit`, `contact-new` → `new`
  - `user-admin`: `users` → `all`, `users-view` → `view`, `users-edit` → `edit`, `users-invite` → `new`, `check-invite-email` → `check`
  - `user-account`: `profile` → `view`, `edit-profile` → `edit`, `create-profile` → `new` (`login`/`logout`/`verify-email-request` unchanged)
  - `release-notes`: `release-notes` → `view`
  - `notifications`: `inbox` → `all` (`link`/`invalid` unchanged)

  Plugin defaults updated to match: `SmartDescriptions` now defaults `contactDetailPageId` to `contacts/view` and `companyDetailPageId` to `companies/view`; `EventsTimeline` schema example updated.

  Also includes two fixes to the contacts new page: removed a duplicate avatar render (the avatar block was included both directly and via `form_profile`), and fixed the post-create redirect that was navigating with a null `_id` because CallAPI return values are accessed at `_actions: <id>.response.response.<field>`, not `.response.<field>`. Same redirect fix applied to the companies new page.

### Patch Changes

- [#14](https://github.com/lowdefy/modules-mongodb/pull/14) [`1c912ee`](https://github.com/lowdefy/modules-mongodb/commit/1c912eebc030b951ceb402a0d74a855982a37005) Thanks [@JohannMoller](https://github.com/JohannMoller)! - Add `ContactSelector` block and wire it into the `contacts` module as a reusable picker (`contacts.contact-selector` component). Search runs against an Atlas `$search` + `$match` pipeline (`search_contacts`), enrichment via `get_contacts_data`, and add/edit go through the existing `create-contact` / `update-contact` APIs (patched to accept the picker's payload shape). The `companies` form now consumes the picker for linked contacts.

  **Breaking — contacts module vars renamed:**

  - `all_contacts` (module, default `false`, company-scoped) → per-call `company_only_contacts` (default `false`, **unscoped**). The default flipped: callers that relied on the old company-scoped default must now pass `company_only_contacts: true` explicitly.
  - `verified` (module enum `off|trusted|untrusted`) → `use_verified` (module boolean, default `false`) + per-call `verified` (boolean). The module flag toggles the verification UI/payload writes globally; per-call `verified` decides the value each picker instance writes.
  - Removed: module-level `phone_label` (no-op since Task 4) and the per-call `payload` var (deprecated by per-key var pass-through).

  **Migration:**

  ```
  all_contacts: false       →  company_only_contacts: true   (per-call)
  all_contacts: true        →  company_only_contacts: false  (per-call, or omit)
  verified: trusted         →  use_verified: true (module) + verified: true  (per-call)
  verified: untrusted       →  use_verified: true (module) + verified: false (per-call)
  verified: off             →  use_verified: false (module, default)
  ```

- [#27](https://github.com/lowdefy/modules-mongodb/pull/27) [`24b8dd1`](https://github.com/lowdefy/modules-mongodb/commit/24b8dd1e389ef6aaeab8d4fa56f7f393187db32c) Thanks [@Yianni99](https://github.com/Yianni99)! - Fix silent empty `display` payload on every event-emitting endpoint. The `_build.array.map` callback that builds per-app event display titles returned `{key, value}` objects, which `_build.object.fromEntries` (native `Object.fromEntries`) silently rejected as `{}` — so events landed in MongoDB without `title` or `description`. Switched callback bodies to a 2-element `[key, value]` array tuple to match the spec, and quoted `"0.0"` so YAML parses it as a path string instead of the float `0`. Affects 9 endpoints: `contacts/api/{create,update}-contact`, `companies/api/{create,update}-company`, `user-admin/api/{invite,update}-user`, `user-admin/api/resend-invite`, `user-account/api/{create,update}-profile`. Also fixed two latent typos (`_result` → `_step`) in `user-account/api/{create,update}-profile.yaml` that were hidden by the silent failure.

- [#19](https://github.com/lowdefy/modules-mongodb/pull/19) [`46234e1`](https://github.com/lowdefy/modules-mongodb/commit/46234e1fc925c64a848a660bb7bf16629114f946) Thanks [@JohannMoller](https://github.com/JohannMoller)! - Rewrite the two linked-record sidebar tiles — contacts on company-detail and companies on contact-detail — from a broken antd-style `List` (`properties.dataSource` + `properties.renderItem`) to a plain `Html` block. Both tiles previously rendered blank; both now list the linked records with name + email / display name and link through to the record's detail page using `_module.pageId`.

  Adds an optional `{ label, value }` extension slot per tile under each module's `components` var group:

  - `components.contact_card_extra_fields` on the companies module — appends rows under each contact's name/email on the company-detail tile.
  - `components.company_card_extra_fields` on the contacts module — appends rows under each company's display name on the contact-detail tile.

  `value` must be a top-level key on the document as projected by `get_company_contacts` / `get_contact_companies`. Falsy primitives (`0`, `false`, `""`) render; only `null`/`undefined` are skipped.

  Plugin housekeeping: declare `@lowdefy/nunjucks` as a peer dependency of `@lowdefy/modules-mongodb-plugins`. The plugin's `parseNunjucks.js` imports it but the package wasn't declared anywhere — Turbopack failed to resolve it on fresh installs.

- [#31](https://github.com/lowdefy/modules-mongodb/pull/31) [`fcd328b`](https://github.com/lowdefy/modules-mongodb/commit/fcd328b031df108450147a91b87d85a508c1f008) Thanks [@Yianni99](https://github.com/Yianni99)! - Small UX fixes across modules and the EventsTimeline block:

  - `release-notes`: Empty-state fallback now triggers when `content` is null OR an empty/whitespace-only string. The previous `_if_none` only caught null, so consumers with an empty `CHANGELOG.md` saw a blank Card instead of the "No release notes available yet" message.
  - `companies` / `contacts` / `user-admin` table components: Added a conditional `overlayNoRowsTemplate` that renders "Loading…" while the `get_all_*` request is in flight and "No rows" once the request completes empty. Previously AG Grid's default "No Rows To Show" appeared during the initial load, indistinguishable from a genuinely empty result.
  - `EventsTimeline` (plugin): Avatar hover swapped from `<Popover>` to `<Tooltip>` so it matches the timestamp's TimeAgo style — same name-on-hover, lighter dark-tooltip styling.

## 0.1.1

### Patch Changes

- [#20](https://github.com/lowdefy/modules-mongodb/pull/20) [`e4d608a`](https://github.com/lowdefy/modules-mongodb/commit/e4d608a664775a73737b75ea9ef7f9793a0eb7eb) Thanks [@Yianni99](https://github.com/Yianni99)! - Fix plugin version constraints in module manifests. `@lowdefy/modules-mongodb-plugins` references updated from the invalid `^1` (no matching published version) to `^0.1.0`, and missing `version` declarations added for `@lowdefy/modules-mongodb-plugins` and `@lowdefy/community-plugin-xlsx` where the module validator required them.

## 0.1.0

### Minor Changes

- [#11](https://github.com/lowdefy/modules-mongodb/pull/11) [`f969cdf`](https://github.com/lowdefy/modules-mongodb/commit/f969cdf833334cdf2182b1784ad8605835788f95) Thanks [@SamTolmay](https://github.com/SamTolmay)! - Initial release.
