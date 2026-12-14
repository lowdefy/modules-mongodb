# @lowdefy/modules-mongodb-ai-reporting

## 3.0.0

### Minor Changes

- [#346](https://github.com/lowdefy/modules-mongodb/pull/346) [`932ed97`](https://github.com/lowdefy/modules-mongodb/commit/932ed97dfda54a6025bbf474793ce133556dc897) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **The reporting catalog can hide fields, and a request can limit rows.** Declaring a collection in the catalog exposed every field it stores: an empty pipeline returned whole documents, and a `$match` or `$regex` on an undeclared field could probe its values. A catalog entry now takes an optional `prefix`, an array of stages (typically one `$project` keeping the allowed fields) that runs before the first stage of every query on that collection and before the first stage of every `$lookup` into it, at any depth and inside `$facet`. A field the prefix drops cannot be returned, filtered, sorted, grouped on or reached through a report filter. A prefix belongs to its catalog key: give a view over a prefixed collection its own `prefix`.
  
  The `AnalyticsPipeline` request also takes `scope`, a map from collection name to a `$match` query holding the rows the caller may read. It runs first on that collection, before the `prefix`, at the root and inside every `$lookup`. Set it on the server, from `_user` or server-evaluated config like `roles`, never from `_payload`. A `scope` naming a collection that is not in the catalog is refused, and so is one with no condition, an empty `$and` / `$or` branch, or a value that resolved to `null` anywhere in it, `$eq`, `$in` and `$or` branches included (a user missing the attribute), since each would widen the rows. Under an odd number of `$ne`, `$nin`, `$not` or `$nor` a `null` or an empty branch limits the rows, so it is allowed; two of them cancel, so `{ owner: { $not: { $ne: null } } }` is refused. The module's own endpoints do not pass a `scope` yet.
  
  A `$lookup` into a collection with a `prefix` or a `scope` must use `let` + `pipeline`; `localField` / `foreignField` is refused, because MongoDB matches `foreignField` against the stored documents before any scoping stage runs. Collections with neither behave exactly as before, so nothing changes on upgrade until you add a `prefix` or wire `scope`. See [The collections catalog](https://github.com/lowdefy/modules-mongodb/blob/main/docs/ai-reporting/reference/catalog.md#field-and-row-scoping).

- [#347](https://github.com/lowdefy/modules-mongodb/pull/347) [`4efa7e8`](https://github.com/lowdefy/modules-mongodb/commit/4efa7e86d54cc298e8410aa62116ac225de1870f) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **AI reporting works under `auth.organizations.policy: tenant`.** The `ReportingData` connection declared no tenant capability, so any app on the `tenant` policy that included `ai-reporting` failed to build with "Connection type ReportingData declares no tenant capability". It now implements the tenant scoping contract. Every reporting query starts with a `$match` on the caller's active organization, and so does every `$lookup` inside it, at any depth and inside `$facet`. AI-authored queries, saved report sections, report filters and the agent's own reads therefore see only the caller's organization. A `localField` / `foreignField` `$lookup` keeps working: it gains a sub-pipeline holding the organization `$match`. Under `pinned` (the default) nothing changes.
  
  Under `tenant`, every collection in the reporting catalog must carry `organization_id`, views included; one without it returns no rows. A view's own `$lookup` runs inside MongoDB, outside the wall. See [The collections catalog](https://github.com/lowdefy/modules-mongodb/blob/main/docs/ai-reporting/reference/catalog.md#organizations-the-tenant-wall).

## 2.1.1

### Patch Changes

- [#344](https://github.com/lowdefy/modules-mongodb/pull/344) [`5d7db6a`](https://github.com/lowdefy/modules-mongodb/commit/5d7db6a296d6b41387dc85d66220c384c2a1524c) Thanks [@machielvdw](https://github.com/machielvdw)! - **`composer_note: false` no longer warns on every page.** Hiding the note under the chat's composer passed `false` to a Paragraph as its text, so the dev server showed `Block "Paragraph" property "content" must be type "string"` on every page with the chat panel. The note's text is now an empty string when the var is `false`, and the note stays hidden as before. Nothing to change on upgrade.

## 2.1.0

## 2.0.1

### Patch Changes

- [#334](https://github.com/lowdefy/modules-mongodb/pull/334) [`dda6f59`](https://github.com/lowdefy/modules-mongodb/commit/dda6f5969261acb3c89d65820a6fb8007109d733) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **Report filters render again instead of "This section contains values the report page cannot display".** Two rules of the report's dynamic blocks policy refused filter controls, and each refused control rendered as that Alert in its place, with its Reset button:

  - A filter driving more than nine sections ran more than the policy's default 20 actions on change. The report policy now allows 47, the most a 24-section report can emit, and a test holds the limit to what the compiler emits.
  - From Lowdefy 7.2.0, content may read a select's value (its options are data) only in an API call's payload or a condition. Every filter change, Reset and the AI summary button copied filter values into `summary.filter_values`, so on 7.2.0 every select filter was refused. The copy is gone: filter controls keep their values under one `filters` state object, and the AI summary drawer sends that object to `summarize-report` when you press Generate.

  `summarize-report` reads each filter's value at its field's path in `filters`, so a dotted field such as `owner.user_id` is sent nested (`{ owner: { user_id } }`). An app that calls the endpoint itself with a dotted field as a flat key moves it to the nested shape. No stored data changes.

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

- [#329](https://github.com/lowdefy/modules-mongodb/pull/329) [`530c298`](https://github.com/lowdefy/modules-mongodb/commit/530c2986c565f30138bc0af5e7b268b85775ffdd) Thanks [@Gervwyk](https://github.com/Gervwyk)! - **Breaking: v2 needs Lowdefy 7.2.0 or later.** The plugins package now peers on `@lowdefy/block-utils`, `blocks-antd`, `blocks-basic`, `helpers` and `nunjucks` `^7.2.0`, the first release with link endpoints (`type: Api`, `link: true`) and Tiptap's `imageSrc`. Set `lowdefy: 7.2.0` in `lowdefy.yaml` and move your `lowdefy` and `@lowdefy/*` packages to 7.2.0. The ai-reporting module pins `@lowdefy/connection-ai-gateway` 7.2.0.

### Minor Changes

- [#333](https://github.com/lowdefy/modules-mongodb/pull/333) [`0f711e1`](https://github.com/lowdefy/modules-mongodb/commit/0f711e1dcf8d5e5d19ee0dd77e347e39fcf44bb7) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **ai-assistant, ai-reporting:** Model calls run with zero data retention and only on Anthropic by default, and both chats show a notice under the composer.

  - **Changed defaults, ai-reporting:** the reporting assistant and the report page's AI summary now send `zeroDataRetention: true` and `only: [anthropic]` to the AI Gateway, from the new vars `zero_data_retention` (default `true`) and `providers` (default `[anthropic]`). If you set `model` to a non-Anthropic model, set `providers` to match.
  - **Changed defaults, ai-assistant:** the thread-title call now runs with `title_zero_data_retention: true` (was `false`) and the new `title_providers: [anthropic]`, and `title_model` defaults to `anthropic/claude-haiku-5.5` (was `openai/gpt-5-mini`, which an Anthropic-only route cannot serve). If you set `title_model` to another provider's model, set `title_providers` to match. Your own agent is yours to configure: set `zeroDataRetention: true` and `only: [anthropic]` on it, as the docs now show.
  - **A notice under the composer, by default, in both modules:** "Don't enter personal information such as names, ID or employee numbers, salaries or contact details. Chats are processed by an AI service and kept for 90 days. Privacy Notice". New vars on both: `privacy_notice_url` (the Privacy Notice link, opened in a new tab; left out when unset) and `retention_days` (default 90, the number in the notice; your TTL index on the conversations collection should match). ai-reporting gains `composer_note`. In both, `composer_note` replaces the text and `composer_note: false` hides the note. **ai-assistant apps that left `composer_note` unset now show this notice**; set `composer_note: false` to keep the old look.
  - **Plugins:** the `AiText` connection's `GenerateChatTitle` takes `only`, and `SummarizeReportData` takes `zeroDataRetention` and `only`, passed to the AI Gateway as `providerOptions.gateway`.

- [#333](https://github.com/lowdefy/modules-mongodb/pull/333) [`d591465`](https://github.com/lowdefy/modules-mongodb/commit/d5914658effa986130144878798bba74319e6949) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **ai-assistant, ai-reporting:** The chat refuses a typed message that looks like personal information before it is sent. An email address, nine or more digits with only spaces between them (ID, bank and account numbers), a South African phone number or a South African passport number stops the send: the chat shows "This looks like personal information. Please remove it and describe the task instead." and keeps the text in the composer, and nothing reaches the agent.

  - **On by default.** New vars on both modules: `pii_guard` (`true`; `false` turns the check off), `pii_patterns` (the regex list; setting it replaces the default) and `pii_guard_message`.
  - **ai-reporting gains `on_before_send`**, the same seam ai-assistant has, run after the guard.
  - **The reporting agent** answers a message with personal information in it with a short reminder that personal details aren't needed, then the answer, without repeating them.
  - **Upgrade:** nothing to change. Check that your users don't ask about long numbers the guard now blocks, such as purchase orders (`PO 4500012345`); if they do, set `pii_patterns` with your information officer's agreement. Message editing skips the check, so keep it off while `pii_guard` is on. See `docs/shared/personal-information.md`.

- [#333](https://github.com/lowdefy/modules-mongodb/pull/333) [`e2c3e6a`](https://github.com/lowdefy/modules-mongodb/commit/e2c3e6adfd26924c9d0968183852ac6869000c15) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **Deleting a chat now removes its text, and chats can expire 90 days after they start.** In both chat modules a delete marked the thread or conversation deleted and kept everything in it, and in `ai-reporting` a deleted conversation still opened by its id. Now the same write that marks it deleted clears its messages and title (and, in `ai-reporting`, its result panel's `data_parts`), and every read of one chat returns nothing for a deleted id. A reply that finishes after the delete, through the browser's save or the agent's `onFinish` hook, writes nothing back, so the text stays gone even when the chat was deleted while the answer was still arriving. Saved reports are not chats and keep their soft delete.

  To expire chats, declare a TTL index on the creation date, set to your retention period (90 days is `expireAfterSeconds: 7776000`): `{ created: 1 }` on the `ai-assistant` threads collection and `{ "created.timestamp": 1 }` on the `ai-reporting` conversations collection. Replace any TTL index those collections already have (for example one on `updated`, which never expires a chat still in use) rather than adding beside it. See the `ai-assistant` docs' "Retention and delete" section and `ai-reporting`'s expected indexes. Files people attach in `ai-assistant` live in your app's storage, which delete and the TTL do not reach: expire your chat upload prefix at the same period.

- [#333](https://github.com/lowdefy/modules-mongodb/pull/333) [`163534b`](https://github.com/lowdefy/modules-mongodb/commit/163534b9db557f73fa37c2ab21ffd55ecfcee4b1) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **Personal information is masked on the server, before the model sees it and before a chat is stored.** The browser guard only stops what an honest user types: anyone signed in can call the chat endpoints or the agent route directly. Now, while `pii_guard` is on (the default), every match of `pii_patterns` in a message's text becomes `[removed]`:

  - `ai-reporting`'s agent sets Lowdefy's `redact`, so the model, the title call, the tools and the hooks see masked text. Its `save-conversation` and `set-conversation-title` endpoints mask what they store too. **`ai-reporting` now needs Lowdefy 7.2 or later**: earlier releases reject the agent's `redact` at build.
  - `ai-assistant`'s `save-thread`, `save-thread-on-finish`, `title-thread` and `rename-thread` mask the messages and titles they store, and `title-thread` masks the exchange it sends the titling model.

  `ai-assistant`'s agent is your app's, so set its `redact` yourself with the new `agent-redact` component: `redact: { _ref: { module: ai-assistant, component: agent-redact } }`. It needs Lowdefy 7.2 or later. Files and screenshots are not masked; see the `ai-assistant` docs' "Masking on the server".

## 1.4.1

## 1.4.0

### Patch Changes

- [#320](https://github.com/lowdefy/modules-mongodb/pull/320) [`e373cc9`](https://github.com/lowdefy/modules-mongodb/commit/e373cc990d3c9ab9ff290c83adb99126f4fc5c36) Thanks [@JohannMoller](https://github.com/JohannMoller)! - **Breaking:** the plugin's CSV download action is renamed from `DownloadCsv` to `DownloadAnalyticsCsv`. If your app calls `DownloadCsv` with `columns`, it still builds and runs after this upgrade, but it now runs Lowdefy's own `DownloadCsv`, which ignores `columns`, so the file's columns change without an error. Switch it to `DownloadAnalyticsCsv` (same params), or keep `DownloadCsv` and pass `fields`.

  The plugin's action had the same name as Lowdefy's and replaced it in every app that loads the plugin, so a `DownloadCsv` with `fields` ignored `fields` and wrote every key of every row, nested objects as JSON. `DownloadCsv` is Lowdefy's action again. The ai-reporting module uses the new name already.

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

- [#266](https://github.com/lowdefy/modules-mongodb/pull/266) [`6617388`](https://github.com/lowdefy/modules-mongodb/commit/6617388e096ec7c8bdbc64a60c657af0955f939e) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **Breaking: the report page renders under a dynamic blocks policy the app must list.** On Lowdefy v7 a `Dynamic` block renders blocks that its endpoint built from data only under a dynamic blocks policy, through a `ValidateDynamic` step. Report blocks are compiled from a stored spec, so without one every saved report rendered the "Report not found" fallback. The module now exports that policy as the `report-policy` component, the `report` page's `Dynamic` block names it, and `resolve-report` checks the compiled blocks with `ValidateDynamic` before returning them.

  Lowdefy reads policies only from `lowdefy.yaml`, so consumers add:

  ```yaml
  policies:
    dynamicBlocks:
      - _ref:
          module: ai-reporting
          component: report-policy
  ```

  The build fails without it, naming the missing policy. The policy keeps `html: false` and lists no outside origins, so a string in a report that contains HTML tag syntax or a URL is refused. A refused value inside a section, including a row value, renders that section as an Alert; one in the report title or description renders the fallback. A section that would take the report over the policy's 8 MB `limits.bytes` renders as an Alert beside its CSV export. Each refusal is in the server log. Report re-queries and downloads now name the report and section (`report_id`, `section_id`) instead of sending the stored query, and `query-data` and `chart-data` accept that form and load the query server-side.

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

### Patch Changes

- [#223](https://github.com/lowdefy/modules-mongodb/pull/223) [`d22dea4`](https://github.com/lowdefy/modules-mongodb/commit/d22dea4bef69e4daf7350db9ab3131694a4a16a2) Thanks [@JohannMoller](https://github.com/JohannMoller)! - ai-reporting: a loading state when switching conversations, a report chip that steps aside once a report exists, and the report header's icons bundled wherever the module is used

  **Switching conversations shows a skeleton.** Selecting a conversation in the rail blanked the transcript and the results panel until the read came back, with nothing to say a read was in flight — an empty chat, or "Nothing here yet", for a conversation full of results. The switch now raises a loading state: a skeleton stands in for the transcript (taking the composer with it, so nothing can be sent into a half-loaded conversation) and for the panel's cards, and only the response for the conversation still selected lowers it, so a rapid A → B → A ends on A's transcript with no flash of B. Switching away from, or starting a new chat over, a reply that is still streaming aborts the stream first, so partial content cannot land in the conversation being opened. A read that fails lowers the state rather than leaving the skeleton up.

  **The "Turn this conversation into a report" chip hides once a report exists.** It kept offering to create one under a conversation that already had, which read as noise and as an invitation to save a duplicate. It is now keyed to the same signal the panel's **Reports from this chat** band renders from: shown while the conversation has no saved report, gone the moment one is saved (from the sheet or by the agent, no reload), back on a conversation that has none. The composer still reaches `generate_report` for a second report. No "update the report" chip replaces it — the agent has no tool that edits a saved report.

  **The report header's icons are bundled.** Lowdefy collects icon imports by scanning the static page config, and the report header is compiled at runtime, so an icon named nowhere else in the consuming app — the ⋯ menu's `AiOutlineEllipsis`, typically — shipped as the exclamation-circle fallback. The report page now lists every icon the compiler emits, so the bundle carries them wherever the module is used; consumers that added a `global` list of these names as a workaround can drop it. The plugin's declared-types test asserts the list stays complete.

## 0.39.0

### Minor Changes

- [#209](https://github.com/lowdefy/modules-mongodb/pull/209) [`b9c4088`](https://github.com/lowdefy/modules-mongodb/commit/b9c40888f8a5ef8449eeff5b10c40ff95337ddd9) Thanks [@JohannMoller](https://github.com/JohannMoller)! - ai-reporting: an opt-in, on-demand AI summary of a report, as currently filtered

  With the new `ai_summary` var on (off by default — sending report rows to a model is the
  app's call), the report page's header gains an **AI summary** button that opens a drawer. Generate
  asks the model for a short reading of the report's data and shows it as markdown with a
  "Generated {time} · {scope}" line. The summary always describes the report **as filtered**:
  the new `summarize-report` endpoint re-runs every data section's pipeline through the
  catalog gate under the viewer's roles, with a server-built `$match` from the viewer's
  active filter values honouring each section's own `filterBy`, and the prose opens by
  naming that scope in the filters' own labels. Changing a filter (or Reset) marks a shown
  summary stale rather than re-generating it; Refresh re-runs under the new selection.
  Sections the viewer cannot query are left out and named in a "Not included" line.
  Nothing is persisted. Off, no button renders and `summarize-report` rejects every call.

  The module gains an `ai-text` connection (type `AiText`, on the same `AI_GATEWAY_API_KEY`
  secret as `ai`; remap it alongside `ai` when an app supplies its own gateway). The plugin
  package gains the `SummarizeReportData` request on `AiText` — the one-shot call, which
  throws on failure rather than returning null, since it answers a click — and two
  `_analytics` methods, `summaryQueries` (per-section filter triples derived server-side
  from the stored spec) and `buildSummaryInput` (capped per-section rows and the scope
  line). `MAX_SUMMARY_ROWS_PER_SECTION` joins the constants.

  Once on, every saved report gets the feature on next open: no spec grammar, agent
  vocabulary or stored-report migration changed.

## 0.38.0

### Minor Changes

- [#218](https://github.com/lowdefy/modules-mongodb/pull/218) [`bd9260c`](https://github.com/lowdefy/modules-mongodb/commit/bd9260cb3c13c3104370ec97454239ac7f7e5e1e) Thanks [@JohannMoller](https://github.com/JohannMoller)! - ai-reporting: make a saved report read as a designed page, on Lowdefy 6.0.0

  A saved report rendered as a vertical stack of bare numbers, grids and canvases: every
  compiled block a sibling in one wrapping area, one number alone on a line, two small
  charts one under the other, every section the same width whatever it held. Its charts
  shipped the stock ECharts palette with 10px axis labels, square bars, hairline lines and
  touching pie slices, laid out for a constant 1100px canvas they were never drawn at.

  **Layout is derived, never authored.** Width, pairing, spans and heights are computed on
  every open from a section's type, its position in its run of same-type neighbours, and the
  shape of the rows the first unfiltered resolve returned. Numbers pack into a KPI row, two
  narrow charts placed together pair up and share one height, an unpaired one is promoted to
  full width, a table always runs full width. Adjacency in spec order is the agent's only
  channel into layout. No new spec key was added: a `width: full|half` key was considered and
  rejected, because an authored width freezes at save and goes wrong the moment the data
  behind it moves. Existing reports pick the new layout up on their next open.

  **Charts.** A validated 8-slot palette, rounded bar caps capped once per stack, 2px lines
  with an endpoint symbol, gradient area fills, pie slice gaps with a 6 + neutral `Other`
  cap, a legend banded above the plot where a vertical one would eat a narrow canvas, and
  axis-label rotation that only ever relaxes Flint's decision. A shared theme
  (`defaults/chart_theme.yaml`) carries typography, axis chrome and a transparent
  background to all three render sites, including the chat card and expand modal, and is
  inked from the reader's colour mode. Colour identity is scoped to the report rather than
  the chart: every coloured entity gets one hue in first-appearance order, threaded through
  the re-query payload so a filter cannot repaint the survivors.

  **Sections.** Each data section compiles into a card with its heading and ⤓ outside it.
  Markdown and tables take no card. A filter group closes with one muted scope line plus
  **Reset**, which clears state without re-querying, instead of a note on every control. A
  run of `download` sections becomes one titled Downloads card.

  **Requires Lowdefy 6.0.0**, the first release on the Vite/Hono line. It carries the
  `blocks-echarts` theme fix (lowdefy/lowdefy#2358) that charts need to re-ink when dark mode
  is toggled; on an older build they keep their first-render colours until a reload. The
  plugin package's Lowdefy peer range now accepts `6.0.0` and no longer accepts the
  `0.0.0-experimental-*` builds that stood in for it.

## 0.37.0

## 0.36.0

### Minor Changes

- [#206](https://github.com/lowdefy/modules-mongodb/pull/206) [`7446425`](https://github.com/lowdefy/modules-mongodb/commit/7446425232dcd684914387e458af8d9315952d95) Thanks [@JohannMoller](https://github.com/JohannMoller)! - ai-reporting: rename the `reporting` module to `ai-reporting`, and declare the AI gateway plugin it needs

  The module is an AI surface — a chat that authors MongoDB pipelines against a catalog you
  supply, and saves the answers as reports — but `reporting` named it as though it were a
  static report renderer. `ai-assistant` already signals its nature in its name; this brings
  the reporting module in line, so the module list reads as what each module actually is.

  **Migration.** Point the `source` at the new path:

  ```yaml
  modules:
    - id: ai-reporting
      source: "github:lowdefy/modules-mongodb/modules/ai-reporting@v0.36.0"
  ```

  The entry `id` is yours to choose, and it is what scopes page URLs — `- id: ai-reporting`
  serves the chat at `/ai-reporting/chat`. Renaming the entry alongside the source is the
  recommended move and is what the demo and the docs now show, but it will break existing
  bookmarks and any hard-coded links into the module's pages. Keep `- id: reporting` if you
  would rather leave URLs where they are; nothing else depends on the entry being renamed.

  Nothing inside the module was renamed. The `reporting-data` connection, the
  `REPORTING_MONGODB_URI` and `REPORTING_DATA_MONGODB_URI` secrets, the `ReportingData`
  connection type, the `_analytics` operator, the `reporting-assistant` agent and the
  `lowdefy-reporting-catalog` bin all keep their names — so no connection remaps, no secret
  renames, and no catalog regeneration. Documentation moved from `docs/reporting/` to
  `docs/ai-reporting/`, which is the only change the catalog bootstrap CLI reflects: the
  header comment it writes into a generated catalog now cites the new doc paths.

  **The manifest now declares `@lowdefy/connection-ai-gateway`.** The module ships an `ai`
  connection (`type: AIGateway`) and the reporting assistant (`type: AIGatewayAgent`), both
  types from that package, but it never declared it — leaving each consuming app to know it
  had to add the plugin itself, and to pick its version. If you were adding it by hand you
  can drop it, unless your app declares an AI gateway connection or agent of its own.

  That gap had teeth. The plugin's newest stable release, `5.5.1`, keys agent tools by
  `endpointId` rather than by the configured tool `name`, and a module-scoped endpoint id
  contains a `/` — which providers reject against the tool-name pattern
  `^[a-zA-Z0-9_-]{1,128}$`, failing every chat turn with a 400 while the built agent config
  looked entirely correct. The manifest therefore pins an exact version rather than a range,
  because `^5` resolves straight back into the bug.

## 0.35.0

## 0.34.0

## 0.33.0

### Patch Changes

- [#199](https://github.com/lowdefy/modules-mongodb/pull/199) [`da8c876`](https://github.com/lowdefy/modules-mongodb/commit/da8c8765210b34894d9c91930289df0c35c25beb) Thanks [@JohannMoller](https://github.com/JohannMoller)! - layout: add a `full_bleed` var to the `page` component; reporting: fix the chat page under a header-bar `page_type`

  The chat page pinned its workspace to `100dvh`, which is only the height of the
  content area under `PageSidebarLayout` — the one page block with no header bar
  above the content. Under `PageHeaderMenu` or `PageSiderMenu` the workspace was
  taller than the space it had by the header's height, so the chat composer sat
  below the fold and the page gained a scrollbar. `header-menu` is the layout
  module's default `page_type`, so this was the default case.

  `layout`'s `page` component now takes `full_bleed: true` for a page whose content
  is the whole content area. It zeroes the content padding, applies the top offset
  the selected page type actually reserves, and publishes the remaining height as
  the CSS custom property `--layout-content-height`. Custom properties inherit, so
  content nested any depth down can size off it:

  ```yaml
  _ref:
    module: layout
    component: page
    vars:
      full_bleed: true
      hide_title: true
      hide_footer: true
  ```

  ```yaml
  style:
    height: var(--layout-content-height, 100dvh)
  ```

  `full_bleed` is applied under `content_style`, so a page can still add its own
  background or override an offset, and the two remain independent.

  All three page blocks reserve the same band above the content (the breadcrumb, or
  an empty spacer in its place), so the pull-up over it applies to all three.

  For `page_type: sidebar` the published values are `100dvh` and `marginTop: -40px`
  — what the chat page hard-coded before — so a sidebar host sees no change.

## 0.32.1

## 0.32.0

### Minor Changes

- [#124](https://github.com/lowdefy/modules-mongodb/pull/124) [`11049eb`](https://github.com/lowdefy/modules-mongodb/commit/11049eb9766d5836ae01847ec80e0da4d030e86c) Thanks [@JohannMoller](https://github.com/JohannMoller)! - Add the reporting module: an AI assistant that answers questions and builds saved reports over an app's MongoDB data.

  **Open query engine.** The assistant authors read-only MongoDB aggregation pipelines over an app-supplied collections catalog — `$lookup`, `$unwind`, array work, window functions, faceting — with joins composed directly from catalog `relationships`. Safety rests on two layers: every pipeline is validated against three independent default-deny grammars (stages, aggregation expressions, `$match` query documents) plus resource caps, and then **reconstructed** so only nodes the validator explicitly approved reach the driver; the connection points at a read-only MongoDB principal. The catalog is both the assistant's data dictionary and its authorization boundary, bound at the connection so a request cannot substitute a wider one. (A pre-built MongoDB view can back a collection where a fixed grain or field hiding is wanted.) The engine is exposed as the `ReportingData` connection's `AnalyticsPipeline` request, the `_analytics` server operator, and a `DownloadCsv` action.

  **Charts.** Charts — in the chat results panel and in saved reports — are compiled server-side by the `flint-chart` compiler (pinned exactly `0.5.0`; its output shape is the contract), which derives axis names, label rotation, grid padding, colours and pie labels from the result rows. A chart section declares `chart` / `x` / `y`; the assistant contributes no chart config. A chart's canvas is a constant plot area plus the axis furniture its labels need, so heights vary between sections and a filter change can resize the section it re-queries. Two behaviours are documented in `docs/reporting/reference/presentation-contract.md`: bar charts over plain category labels render sorted by value descending regardless of the pipeline's `$sort`, and tooltips use the ECharts defaults because the compiled option travels to the browser as JSON. A bar chart accepts `stacked: true` to stack multiple `y` series into one bar per category (a validation error on `line`/`pie`). Two columns that humanize to the same display name — or an `x` column whose display name lands on `Measure`/`Value` — are rejected with the rename that fixes it. Filtered chart sections re-query through a `chart-data` endpoint (a chart needs a compiled option back, not rows); table sections use `query-data`. The plugin exposes `_analytics.buildFlintOption` (`{ chart, x, y, rows }` → `{ option, height }`, JSON-safe); `compileReport` takes a `chartEndpointId` alongside the other endpoint ids.

  **Report filters.** Reports support multi-select filters with `any`/`all` matching over scalar and array fields, and filters whose options are looked up from another collection rather than typed by hand — a foreign-key filter that shows names instead of ids, a pre-filtered list, or the distinct values of an array field. A looked-up list resolves on every report open, through the same pipeline validation and per-viewer role gate as any section's query. Two behaviours worth knowing: a bound filter matches **documents**, not array elements (a section that `$unwind`s the filtered array still sees every element of a matching document); and an options query's `valueKey` must project a string or number, because the value round-trips through the browser and an ObjectId would arrive back as a bare hex string that no longer equals the field — a non-scalar `valueKey` fails the options contract and renders as an Alert naming `$toString`. The catalog enum `values` a filter can fall back on are role-gated: a collection the viewer may not query contributes no options. The relevant caps are `MAX_QUERY_FILTER_OPTIONS` (500) and `MAX_ARRAY_LITERAL_LENGTH` (500, the pipeline **text** an `$in`/`$nin`/`$all` literal may hold), which sit under the pipeline byte and node budgets.

  **Catalog bootstrap CLI.** The plugins package ships a bin, `lowdefy-reporting-catalog`, that drafts a collections catalog from a live database — `pnpm exec lowdefy-reporting-catalog` in any app that installs the package. It depends on `js-yaml` (`mongodb` is a peer). See `docs/reporting/how-to/bootstrap-catalog.md`.

  **Data model.** Persisted report and conversation documents follow the repo's snake_case + change-stamp convention: `created` / `updated` are full change stamps (`{ timestamp, user: { name, id } }`), and fields use `conversation_id`, `data_parts`, and a `report_id` endpoint/URL parameter (the report page reads `?report_id=`). Model ownership is a named reference, `owner: { user_id, name }`, following the shape `deals.salesperson` uses: `owner.user_id` is the authorization key every scope filter and mutation matches, and `owner.name` rides along so a list row or report header can name the owner without a lookup — kept distinct from the `created` change stamp, since `owner` is current state and the stamps are history. Three fragments under `modules/reporting/defaults/` keep this mechanical rather than per-caller: `user_id.yaml` (the `sub ?? id` derivation, `_ref`'d by every read and write site so a writer and reader can never silently disagree), `owner.yaml`, and `change_stamp.yaml` (reporting declares no dependencies, so it carries its own stamp shape rather than the events module's, though the shape is identical). The report **spec** vocabulary (`optionsQuery`, `valueKey`, `labelKey`, `filterBy`) stays camelCase: a spec is a config DSL, closer to Lowdefy's own vocabulary than to a Mongo document. Names owned by the framework — `conversationId` (the `AgentChat` block property and agent-hook payload key) and `messages` / `steps` / `toolResults` (the `onFinish` payload) — are left as the framework spells them.
