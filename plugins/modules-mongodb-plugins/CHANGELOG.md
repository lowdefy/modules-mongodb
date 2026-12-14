# @lowdefy/modules-mongodb-plugins

## 3.0.0

### Major Changes

- [#355](https://github.com/lowdefy/modules-mongodb/pull/355) [`113f503`](https://github.com/lowdefy/modules-mongodb/commit/113f503b8b5e1d07603c1844d341c2b78cabaf9a) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **The modules need Lowdefy 8.1.** Upgrade Lowdefy to 8.1.0 or later together with this release.
  
  - **Magic-link sign-in works on Lowdefy 8.** Lowdefy 8 puts the sign-in token in the link's fragment (`/magic-link#token=…`), which browsers never send, so it stays out of request logs. The user-account magic-link page now reads the token with `_url_hash`, then `_url_query`, so new links and links emailed before the upgrade both sign in. On earlier modules releases with Lowdefy 8, the page hid its Sign in button for every new link.
  - **The workflows module builds on Lowdefy 8.1.** Its generated action pages carried an `id` beside `_ref`, which Lowdefy 8.1 refuses. The id was never used: each page's template sets it.
  - **Support screenshots upload on Lowdefy 8.** The support form's screenshot block sent an empty second request id, which Lowdefy 8 refuses with "Request null not defined", so no screenshot was attached. It now requests only the upload policy.
  - **The support module's Pelican connection can reach a local address.** Lowdefy 8 refuses requests to local and private-network addresses unless the connection allows them. Set the new `pelican_internal_address` var to `true` when `pelican_url` points at Pelican's local dev server or a test stub. It defaults to `false`, so production apps need no change.
  - `@lowdefy/modules-mongodb-plugins` peers on `@lowdefy/*` `^8.1.0`.

- [#358](https://github.com/lowdefy/modules-mongodb/pull/358) [`4289ae6`](https://github.com/lowdefy/modules-mongodb/commit/4289ae68b838ce5ed96958633197858c42ccd671) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **The plugin's peer dependencies match Lowdefy 8.**
  
  - `mongodb` peers on `^7`, the driver Lowdefy 8 runs. It was `^6`, and no 6.x release fixes the driver's SRV and OIDC advisories.
  - `react` and `react-dom` peer on `^19`, which Lowdefy 8's blocks already require.
  - `@lowdefy/community-plugin-mongodb` is no longer a peer. The plugin stopped using it when the workflow engine moved to its own pooled client. Apps that installed it only for this plugin can remove it. That also removes the mongodb 6.3.0, next-auth 4 and uuid 9 it brought in.
  - The AI connections run on AI SDK 7 (`ai` ^7.1.1, `@ai-sdk/gateway` ^4.0.163), the version Lowdefy 8.1.1 ships. The reporting catalog CLI uses js-yaml 5.

### Minor Changes

- [#346](https://github.com/lowdefy/modules-mongodb/pull/346) [`932ed97`](https://github.com/lowdefy/modules-mongodb/commit/932ed97dfda54a6025bbf474793ce133556dc897) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **The reporting catalog can hide fields, and a request can limit rows.** Declaring a collection in the catalog exposed every field it stores: an empty pipeline returned whole documents, and a `$match` or `$regex` on an undeclared field could probe its values. A catalog entry now takes an optional `prefix`, an array of stages (typically one `$project` keeping the allowed fields) that runs before the first stage of every query on that collection and before the first stage of every `$lookup` into it, at any depth and inside `$facet`. A field the prefix drops cannot be returned, filtered, sorted, grouped on or reached through a report filter. A prefix belongs to its catalog key: give a view over a prefixed collection its own `prefix`.
  
  The `AnalyticsPipeline` request also takes `scope`, a map from collection name to a `$match` query holding the rows the caller may read. It runs first on that collection, before the `prefix`, at the root and inside every `$lookup`. Set it on the server, from `_user` or server-evaluated config like `roles`, never from `_payload`. A `scope` naming a collection that is not in the catalog is refused, and so is one with no condition, an empty `$and` / `$or` branch, or a value that resolved to `null` anywhere in it, `$eq`, `$in` and `$or` branches included (a user missing the attribute), since each would widen the rows. Under an odd number of `$ne`, `$nin`, `$not` or `$nor` a `null` or an empty branch limits the rows, so it is allowed; two of them cancel, so `{ owner: { $not: { $ne: null } } }` is refused. The module's own endpoints do not pass a `scope` yet.
  
  A `$lookup` into a collection with a `prefix` or a `scope` must use `let` + `pipeline`; `localField` / `foreignField` is refused, because MongoDB matches `foreignField` against the stored documents before any scoping stage runs. Collections with neither behave exactly as before, so nothing changes on upgrade until you add a `prefix` or wire `scope`. See [The collections catalog](https://github.com/lowdefy/modules-mongodb/blob/main/docs/ai-reporting/reference/catalog.md#field-and-row-scoping).

- [#347](https://github.com/lowdefy/modules-mongodb/pull/347) [`4efa7e8`](https://github.com/lowdefy/modules-mongodb/commit/4efa7e86d54cc298e8410aa62116ac225de1870f) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **AI reporting works under `auth.organizations.policy: tenant`.** The `ReportingData` connection declared no tenant capability, so any app on the `tenant` policy that included `ai-reporting` failed to build with "Connection type ReportingData declares no tenant capability". It now implements the tenant scoping contract. Every reporting query starts with a `$match` on the caller's active organization, and so does every `$lookup` inside it, at any depth and inside `$facet`. AI-authored queries, saved report sections, report filters and the agent's own reads therefore see only the caller's organization. A `localField` / `foreignField` `$lookup` keeps working: it gains a sub-pipeline holding the organization `$match`. Under `pinned` (the default) nothing changes.
  
  Under `tenant`, every collection in the reporting catalog must carry `organization_id`, views included; one without it returns no rows. A view's own `$lookup` runs inside MongoDB, outside the wall. See [The collections catalog](https://github.com/lowdefy/modules-mongodb/blob/main/docs/ai-reporting/reference/catalog.md#organizations-the-tenant-wall).

## 2.1.1

## 2.1.0

## 2.0.1

### Patch Changes

- [#334](https://github.com/lowdefy/modules-mongodb/pull/334) [`dda6f59`](https://github.com/lowdefy/modules-mongodb/commit/dda6f5969261acb3c89d65820a6fb8007109d733) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **Report filters render again instead of "This section contains values the report page cannot display".** Two rules of the report's dynamic blocks policy refused filter controls, and each refused control rendered as that Alert in its place, with its Reset button:

  - A filter driving more than nine sections ran more than the policy's default 20 actions on change. The report policy now allows 47, the most a 24-section report can emit, and a test holds the limit to what the compiler emits.
  - From Lowdefy 7.2.0, content may read a select's value (its options are data) only in an API call's payload or a condition. Every filter change, Reset and the AI summary button copied filter values into `summary.filter_values`, so on 7.2.0 every select filter was refused. The copy is gone: filter controls keep their values under one `filters` state object, and the AI summary drawer sends that object to `summarize-report` when you press Generate.

  `summarize-report` reads each filter's value at its field's path in `filters`, so a dotted field such as `owner.user_id` is sent nested (`{ owner: { user_id } }`). An app that calls the endpoint itself with a dotted field as a flat key moves it to the nested shape. No stored data changes.

## 2.0.0

### Major Changes

- [#316](https://github.com/lowdefy/modules-mongodb/pull/316) [`a02baef`](https://github.com/lowdefy/modules-mongodb/commit/a02baef69a4f2634d530a186d47aa99d5ad86926) Thanks [@Gervwyk](https://github.com/Gervwyk)! - **Breaking: every download block renders plain links to a link endpoint, named by `linkEndpointId`, instead of signing through a page request.** A page request signs whatever key the browser sends; a link endpoint loads the record and checks access every time the link is opened, then redirects to a short-lived signed link.

  - **New `FileDownload` block:** lists `fileList`, each file as `<a href target="_blank" rel="noopener noreferrer">` to `<basePath>/api/endpoints/<linkEndpointId>/<...linkPath>/<key>`, where the key is the file's `_id`, else its `key`. Links open in a new tab and can be copied. The block fetches nothing and needs no `CallAPI` on the page.
  - **FileManager, EventsTimeline, DataDescriptions and SmartDescriptions** take `linkEndpointId` and an optional `linkPath` in place of `s3GetPolicyRequestId`, and link their file values the same way. FileManager links each row's name and download button, and fires `onDownload` when either is clicked (left or middle click). It records a click: a refused file still fires it, and opening a copied link does not.
  - **Upgrade:** replace `s3GetPolicyRequestId` with `linkEndpointId`, pointing at a link endpoint (`type: Api`, `link: true`) that redirects to the file. For files module records that is the files module's `file` (`files/file` in app config); for workflow form files the workflows module's `form-file` with `linkPath: [workflow_id]`. With only `s3GetPolicyRequestId` set, these blocks show no links.
  - The plugin no longer imports `@lowdefy/plugin-aws`'s `S3Download`.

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

- [#316](https://github.com/lowdefy/modules-mongodb/pull/316) [`2291db8`](https://github.com/lowdefy/modules-mongodb/commit/2291db82cf6ad313a83407512d5c099eee7f7fbe) Thanks [@Gervwyk](https://github.com/Gervwyk)! - **Breaking: workflow form files open through the workflows module's `form-file` link endpoint.** It signs a file's key only when the key is in the form slots of actions the caller may view in that workflow and is the caller's own organization's form file, so holding a key is no longer enough.

  - **`form-file`** (exported, see its own entry) finds the key with the files module's `files-bucket` connection, and answers another organization's workflow, a key in no form slot, and a key in the slot of an action (or keyed slot) the caller holds no verb on with a bare 404. Files uploaded before the upgrade keep opening.
  - **New WorkflowAPI request `GetWorkflowFormFile`**, which finds the key using the same access filter and `form_data` pruning as the overview pages.
  - **Overview pages** no longer instantiate the files module's `download-policy` request; their action cards link form files to `form-file`. File upload fields now render on the cards as links.
  - **`file_download` field:** renders `FileDownload`. `link_endpoint_id` and `link_path` replace `s3GetPolicyRequestId`, and default to `form-file` with the page's `[workflow_id]`, so form files need no app config. **Upgrade:** drop `s3GetPolicyRequestId`; to list files module records in the field, set `link_endpoint_id: files/file` and `link_path: []`.
  - **Form file keys carry the organization.** Submitting a form refuses a file whose key is not under the caller's `{organization_id}/workflows/`, unless it is already in that form, and names the field. `form-file` opens only those keys and keys with no module prefix, which form files uploaded before the upgrade have. **Upgrade:** the app's `upload_files` request must mint keys under `{organization_id}/workflows/`.
  - The `files` dependency now supplies only the `files-bucket` connection and the shared signing part.

### Minor Changes

- [#333](https://github.com/lowdefy/modules-mongodb/pull/333) [`0f711e1`](https://github.com/lowdefy/modules-mongodb/commit/0f711e1dcf8d5e5d19ee0dd77e347e39fcf44bb7) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **ai-assistant, ai-reporting:** Model calls run with zero data retention and only on Anthropic by default, and both chats show a notice under the composer.

  - **Changed defaults, ai-reporting:** the reporting assistant and the report page's AI summary now send `zeroDataRetention: true` and `only: [anthropic]` to the AI Gateway, from the new vars `zero_data_retention` (default `true`) and `providers` (default `[anthropic]`). If you set `model` to a non-Anthropic model, set `providers` to match.
  - **Changed defaults, ai-assistant:** the thread-title call now runs with `title_zero_data_retention: true` (was `false`) and the new `title_providers: [anthropic]`, and `title_model` defaults to `anthropic/claude-haiku-5.5` (was `openai/gpt-5-mini`, which an Anthropic-only route cannot serve). If you set `title_model` to another provider's model, set `title_providers` to match. Your own agent is yours to configure: set `zeroDataRetention: true` and `only: [anthropic]` on it, as the docs now show.
  - **A notice under the composer, by default, in both modules:** "Don't enter personal information such as names, ID or employee numbers, salaries or contact details. Chats are processed by an AI service and kept for 90 days. Privacy Notice". New vars on both: `privacy_notice_url` (the Privacy Notice link, opened in a new tab; left out when unset) and `retention_days` (default 90, the number in the notice; your TTL index on the conversations collection should match). ai-reporting gains `composer_note`. In both, `composer_note` replaces the text and `composer_note: false` hides the note. **ai-assistant apps that left `composer_note` unset now show this notice**; set `composer_note: false` to keep the old look.
  - **Plugins:** the `AiText` connection's `GenerateChatTitle` takes `only`, and `SummarizeReportData` takes `zeroDataRetention` and `only`, passed to the AI Gateway as `providerOptions.gateway`.

- [#317](https://github.com/lowdefy/modules-mongodb/pull/317) [`08020dd`](https://github.com/lowdefy/modules-mongodb/commit/08020dd24edc6a155ff4106e3291d1a1b03e6691) Thanks [@Gervwyk](https://github.com/Gervwyk)! - `MessageComposer` has Playwright helpers, so an app's e2e specs can drive it with `ldf.block(id)`: `do.fill(text)`, `do.clear()`, `do.send()` (presses the composer's Send), `get.value()` and `expect.value(text)`. The plugin exports them from `@lowdefy/modules-mongodb-plugins/e2e`, where `@lowdefy/e2e-utils` looks them up. Nothing to change in your app.

### Patch Changes

- [#316](https://github.com/lowdefy/modules-mongodb/pull/316) [`397ac4e`](https://github.com/lowdefy/modules-mongodb/commit/397ac4e07cf28c81fa6ad1b8f565743f5d098130) Thanks [@Gervwyk](https://github.com/Gervwyk)! - **The files components, and the modules that use them, now work through the files module's endpoints.**

  - **files:** `file-manager` and `file-card` list through `list-files` on mount and again after each save and delete, get each upload's policy from `upload-policy`, save with `save-file` (sending the key and the thumbnail) and delete with `delete-file`. `file-list` lists through `list-files`. Every file is a plain link to the module's `file` link endpoint, through the `FileDownload` block. With `log_events`, clicking a file link in `file-manager` or `file-card` logs a `download-file` event and runs `on_download`; both mean the link was clicked, not that the file was served. A refused upload shows the endpoint's message and is dropped. The components need no page requests, and their vars are unchanged.
  - **events:** the `events-timeline` component's `s3GetPolicyRequestId` var is replaced by `file_link_endpoint_id` (default null). Set it to the files module's `file` (`files/file`) to show links for files on `event.files`; a file that is not a file record answers 404. Unset, event files are not shown.
  - **support:** uploads land under `{organization_id}/support/{user id}/{uuid}/{name}`, or `support/{user id}/…` for a user with no organization, who can still attach files. `create-ticket` and `post-message` accept only files under the caller's own prefix. An app that signs or checks support keys by the `support/{user id}/` prefix must accept the organization prefix too.
  - **deals:** the deal files panel lists through `list-files` when a deal is opened or switched and when the upload modal closes, and the upload modal lists the selected deal's files each time it opens.
  - **plugins:** `FileDownload` gives each file without a `uid` one from its `_id` or `key`, so a file is listed once.

## 1.4.1

## 1.4.0

### Minor Changes

- [#320](https://github.com/lowdefy/modules-mongodb/pull/320) [`e373cc9`](https://github.com/lowdefy/modules-mongodb/commit/e373cc990d3c9ab9ff290c83adb99126f4fc5c36) Thanks [@JohannMoller](https://github.com/JohannMoller)! - **Breaking:** the plugin's CSV download action is renamed from `DownloadCsv` to `DownloadAnalyticsCsv`. If your app calls `DownloadCsv` with `columns`, it still builds and runs after this upgrade, but it now runs Lowdefy's own `DownloadCsv`, which ignores `columns`, so the file's columns change without an error. Switch it to `DownloadAnalyticsCsv` (same params), or keep `DownloadCsv` and pass `fields`.

  The plugin's action had the same name as Lowdefy's and replaced it in every app that loads the plugin, so a `DownloadCsv` with `fields` ignored `fields` and wrote every key of every row, nested objects as JSON. `DownloadCsv` is Lowdefy's action again. The ai-reporting module uses the new name already.

## 1.3.0

## 1.2.0

### Minor Changes

- [#313](https://github.com/lowdefy/modules-mongodb/pull/313) [`07e7fdd`](https://github.com/lowdefy/modules-mongodb/commit/07e7fdd8767333240d7551b188957b9000aa4d8a) Thanks [@puffin-mrm](https://github.com/puffin-mrm)! - **A reply that finishes after the person leaves the page is kept.** Only the browser saved the assistant's reply, when it finished streaming, so moving to another page mid-reply lost it, even though the agent finished on the server. The new `save-thread-on-finish` endpoint stores the reply from the server. Set it as your agent's `onFinish` hook:

  ```yaml
  agents:
    - id: support
      hooks:
        onFinish:
          - ai-assistant/save-thread-on-finish
  ```

  Each time the panel opens it re-reads the stored thread, so the finished reply is there, also when the chat was streaming when the person left. A page with the embedded chat gets the same by running `enter` in its `onMount` as well as its `onInit`. A thread still waiting for its reply shows a one-line status above the chat, "The assistant is still replying.", with a **Check again** link.

  `save-thread` now merges the history it is sent with the stored one rather than replacing it, so a reply the hook stored survives the browser's next save. The chat sends `known_ids`, the ids of every message it has held, and a stored message is dropped only when it is one of those. An app that calls `save-thread` itself without `known_ids` gets the old behaviour: its history replaces the stored one.

  The `FloatingPanel` block's `onOpen` event now carries `{ first }`, true on the first open since the block mounted, when its children mount.

## 1.1.0

### Minor Changes

- [#306](https://github.com/lowdefy/modules-mongodb/pull/306) [`6006ed7`](https://github.com/lowdefy/modules-mongodb/commit/6006ed7645529afbcea0041edf4b50620ca7c3be) Thanks [@puffin-mrm](https://github.com/puffin-mrm)! - **A viewer can pick their notification sound.** The `NotificationSound` block takes `sounds`, a list of `{ id, title, description?, src? }`: the first is the default, a sound without `src` is the chirp, and a pick that is no longer offered falls back to the first. Sound files play through the same Web Audio context as the chirp, so the viewer's first click or key press unlocks them for live notifications too. With `picker: true` the block draws a dropdown of the sounds, each with a button to hear it; picking one stores it in the browser beside the on/off setting, turns the sound on and plays it. While the sound is off the dropdown reads `offLabel` ("Off"), and the Sound switch turns it off.

  Pass the list through the notifications module's new `sounds` var, which reaches the page-wide player and the inbox's Sound switch:

  ```yaml
  - id: notifications
    vars:
      sounds:
        _ref: sounds.yaml # [{ id: chirp, title: Chirp }, { id: bell, title: Bell, src: /sounds/bell.mp3 }]
  ```

  To let the viewer pick, draw the block on a page with the same list:

  ```yaml
  - id: notification_sound_picker
    type: NotificationSound
    properties:
      app:
        _build.app: slug
      picker: true
      sounds:
        _ref: sounds.yaml
  ```

  Without `sounds` nothing changes: the switch and the chirp, as before.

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

- [#303](https://github.com/lowdefy/modules-mongodb/pull/303) [`240e981`](https://github.com/lowdefy/modules-mongodb/commit/240e981479be3a5747ad200a0ace8458d2c0c1c2) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **Breaking: the profile name and avatar are derived on the server when a profile is written.** `contacts`' `create-contact` and `update-contact`, and the shared `write-profile` fragment that `user-account` and `user-admin` use, all call one derivation (`modules/shared/profile/derive-profile.js.njk`). It sets `profile.name`, `profile.avatar_color` and `profile.picture`.

  - **A payload's `profile.picture` is ignored.** The write computes it, so renames update the avatar on every path. The contacts create and edit forms do not render an avatar preview.
  - **`profile.name` is the non-empty given and family names joined by a space**, so a person with only one name part keeps their name. Initials are the first letter of each part, or the first two letters of the only part.
  - **A profile with no `avatar_color` is given one random palette entry, and it is stored** so it stays stable. Picking a colour still wins, and people who already have a stored colour keep it. Because the rendered avatar is stored too, existing people are recoloured on their next write, not at upgrade. To recolour everyone, clear `profile.avatar_color` in a migration. See `docs/shared/avatar-colors.md`.
  - **A profile with no name stores no `picture`**, so the Avatar block shows its person icon.
  - **Profile photos.** The new `AvatarUpload` plugin block is a round avatar that is also the upload control. It crops, downscales and compresses the image in the browser to a data URI, which is stored inline. The shared avatar picker (onboarding and the profile modals) binds it to `profile.photo`, and an uploaded photo becomes the stored `profile.picture`. Removing the photo goes back to the initials avatar. `update-profile` rejects a photo that is not an image data URI or is over about 512 KB.
  - **`create-contact` mints the contact `_id` on the server and ignores a payload `_id`.** Read the new id from the response's `contactId`. A payload carrying a known `_id` with a new email could otherwise overwrite that contact.
  - **Every payload value these writes put into an aggregation update is wrapped in `$literal`**, so a value that begins with `$` (a `given_name` of `$email`, or an email local part) is stored as written instead of being read as a field path.

  `request_stages.write` stages still run last, so a stage that overrides `profile.name` or `profile.picture` still wins.

- [#303](https://github.com/lowdefy/modules-mongodb/pull/303) [`f7659a7`](https://github.com/lowdefy/modules-mongodb/commit/f7659a77af93cd37291a62869accf0cfcd123f7d) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **A person's contact links to their auth user through `user-contacts.user_id`.** A contact belongs to one organization, while the auth `user` is global, so the link lives on the contact and a person holds one contact per organization.

  - The caller's own contact is the one with `{ organization_id, user_id }`: the organization from the tenant wall and the user from the session. The shared `modules/shared/contact/resolve-own-contact.yaml` fragment resolves it. If the person has no linked contact there, it claims the unlinked contact for their verified address and stamps `user_id`. A contact already linked to someone else is never claimed. After the claim, identity is by id, so an email change does not break the link.
  - `modules/shared/contact/ensure-contact.yaml` makes sure a contact exists and is safe to run on every sign-in. It sets `user_id` only when there is an auth user, so a contact minted for an invitee who has no login yet is unlinked until they first sign in.
  - Joins from `users` to `user-contacts` match through `modules/shared/contact/contact-match-expr.yaml`: `user_id`, or the address while the contact is still unclaimed.
  - The events timeline (`GetEventsTimeline`) finds an author's picture through the contact's `user_id`. Under `policy: tenant` only the caller's organization's contact is read. An author whose contact has no `user_id` yet shows initials.
  - App config that needs the caller's contact should resolve it with `resolve-own-contact`, or match `{ organization_id, user_id }` in a join.

  **New required index** on `user-contacts`: `{ organization_id: 1, user_id: 1 }`, unique, partial on `user_id: { $exists: true }`, alongside the partial-unique `{ organization_id: 1, lowercase_email: 1 }`. Under `pinned` the single-field `{ user_id: 1 }` and `{ lowercase_email: 1 }` work too. See `docs/user-account/reference/indexes.md`. No backfill is needed: an existing contact is claimed on its person's next sign-in.

  Contacts are minted and claimed only for a verified email. Turn on `requireEmailVerification` so that an unverified signup holds no session.

- [#244](https://github.com/lowdefy/modules-mongodb/pull/244) [`f6d14d8`](https://github.com/lowdefy/modules-mongodb/commit/f6d14d8ceeb03d88aa1b70dfb5259bb8b624144b) Thanks [@SamTolmay](https://github.com/SamTolmay)! - FileManager can take its upload policy from the page's own actions instead of a page request.

  When a page defines the new `onUploadPolicy` event, the block triggers it before each upload in place of the `s3PostPolicyRequestId` request, with `_event` set to `{ file, pasted }`. The actions fetch the policy (for example from an API endpoint that checks permissions and picks the key on the server) and hand it back with the new `setUploadPolicy` method. If the event ends without a policy, the block holds the upload quietly, with no error state, so the page can ask the user and then send it (`setUploadPolicy` with the policy and the file's `uid`) or drop it (the new `cancelUpload` method with the `uid`, which from the event itself drops the upload instead of holding it). A file pasted from the clipboard carries `pasted: true` in the policy event and on `onSave`'s `file`. Apps that set `s3PostPolicyRequestId` and define no `onUploadPolicy` behave as before.

  Each upload now keeps its own thumbnail, so two uploads started close together no longer swap thumbnails on `onSave`.

- [#242](https://github.com/lowdefy/modules-mongodb/pull/242) [`9e083dc`](https://github.com/lowdefy/modules-mongodb/commit/9e083dc8a2696abeee3c91004c75fdc2606196d8) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **Breaking: icon names are Lowdefy 7 semantic and Lucide names.** Lowdefy 7 replaces react-icons with Lucide and fails the build on a react-icons name, so every `AiOutline*`, `AiFill*` and `Lu*` name in the modules and the plugin blocks is rewritten with the `@lowdefy/codemods` `v7-0-0/react-icons-to-lucide.json` table: a semantic name (`edit`, `delete`, `mail`) where one fits, otherwise the Lucide name (`Waypoints`, `FileSpreadsheet`).

  The modules now need a Lowdefy version with Lucide icons. Glyphs the table marks for review: filled status icons (`check-circle`, `close-circle`, `CircleAlert`) are outline, the FileManager's PDF and Word icons are both `FileText` and its Excel icon is `FileSpreadsheet`, and the Cluster icon is `Waypoints`.

  Apps that pass icon names into module vars (menu entries, enum `icon` fields, `event_types`) need the same rewrite; `lowdefy upgrade` applies it.

- [#300](https://github.com/lowdefy/modules-mongodb/pull/300) [`d2642ae`](https://github.com/lowdefy/modules-mongodb/commit/d2642ae6bebbcd02828b5d5cda708f6f972f5942) Thanks [@Gervwyk](https://github.com/Gervwyk)! - **New `NotificationSound` block: an opt-in chirp for live notifications.** It plays a short two-tone chirp synthesised in the browser (no audio file), at most once per batch of notifications across every open tab and reload. The sound is off until the viewer turns it on with the block's Sound switch (`toggle: true`); the setting is kept per app in the browser's `localStorage`, so it holds per device and other tabs follow a change at once. Without `toggle` the block draws nothing and only plays, through its `play(ids)` method.

- [#303](https://github.com/lowdefy/modules-mongodb/pull/303) [`f7659a7`](https://github.com/lowdefy/modules-mongodb/commit/f7659a77af93cd37291a62869accf0cfcd123f7d) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **Module links follow Lowdefy page paths and `basePath`.** No module builds a page URL by hand any more, so nothing breaks when a page has a `path` or the app has a `basePath`.

  - **Pages with paths.** The layout `page` component takes a `path` var, such as `tickets/{ticket_id}`, to serve the page at a URL pattern.
  - **Record links.** Links in HTML (company and contact lists, the activities timeline, the company hierarchy, the deal card and the deal's people, the workflow open-actions card and the overview subtitle) are `data-page-id` links, so they move within the app without a full page load. `DataDescriptions` and `SmartDescriptions` render contact and company links with Lowdefy's `Link`, and `ActionSteps`, `WorkflowProgress` and `EventsTimeline` pass a link's `pathParams` to it. The sign-in, sign-up, forgot-password and accept pages link to each other by page id.
  - **Workflows.** A workflow's `entity:` block takes `id_path_key`, the entity page's path placeholder for the entity id (for a page at `deals/{deal_id}`, `id_path_key: deal_id`); the entity link then carries the id in `pathParams`. `id_query_key` defaults to `_id` only when `id_path_key` is not set, so set both to also pass the id in the query. `tracker.start_link` and the custom-kind `status_map` `link:` / `view_link:` cells take `pathParams` next to `urlQuery`, with the same `action_id: true` / `entity_id: true` sentinels. Breadcrumbs, the return to the entity after a terminal signal, the events timeline and the deal's open items pass `pathParams` too.
  - **Breaking (events): `contact_page_url` is replaced by `contact_page_id`.** Set it to the contact page's id, such as `contacts/view`. The contact id goes in the query as `contact_id_query_key` (default `_id`), in the path value `contact_id_path_key` names when the page has a path like `contacts/{contact_id}`, or both. The events-timeline component takes the same three vars per call, and the `EventsTimeline` block takes `contactPageId`, `contactIdQueryKey` and `contactIdPathKey` in place of `contactPageUrl`. The timeline's avatar, timestamp and note @mentions link to the contact page; `note-capture` stores each @mention as a `#contact-<id>` link, and mentions in notes saved before this show unlinked.
  - **Breaking (ai-reporting): `generate-report`, `create-report` and `duplicate-report` return `{ ok, report_id }` without `url`.** Open a report with a `Link` to the `report` page and `urlQuery: { report_id }`. The reporting agent points the user to the panel's "Reports from this chat" list instead of replying with a link.
  - **Fix (deals):** deal event titles name the user as plain text. The old link pointed at `/contacts/view` with the user's id, which is not a contact id.

- [#286](https://github.com/lowdefy/modules-mongodb/pull/286) [`497fc1f`](https://github.com/lowdefy/modules-mongodb/commit/497fc1fe75a31068c4056797296b413d8d355201) Thanks [@Gervwyk](https://github.com/Gervwyk)! - **New `ChatThread` block.** A two-party conversation thread: own messages on the right, the other side on the left with avatars, day pills, grouping of one author's messages within five minutes, linked URLs, and image or file attachments. It is its own scroll container and stays at the bottom while the reader is there. See `docs/plugins/chat-thread.md`.

- [#290](https://github.com/lowdefy/modules-mongodb/pull/290) [`08abd4d`](https://github.com/lowdefy/modules-mongodb/commit/08abd4dbc1a68bc67b9a554b759ebdcabe8ec80a) Thanks [@Gervwyk](https://github.com/Gervwyk)! - Pages that use the plugin connections now run in Lowdefy data-set journeys.

  - `EventsTimeline`, `WorkflowAPI` and `ReportingData` declare `meta.dataSet: redirect`, so a journey points them at its own database.
  - `AiText` declares `meta.dataSet: external` and keeps calling the AI Gateway.
  - These connections share one MongoDB client per URI but open the connection's `databaseName` on every request. Before, the first database opened on a URI was reused for every later request on it, whatever `databaseName` it named.

- [#294](https://github.com/lowdefy/modules-mongodb/pull/294) [`b2e7950`](https://github.com/lowdefy/modules-mongodb/commit/b2e795061d60d82bb6000a6e3384b1e97a3b6edf) Thanks [@Gervwyk](https://github.com/Gervwyk)! - **New `MessageComposer` block.** One bordered message box: the text on top, the attached images and PDFs as small removable thumbnails with upload progress, and along the bottom an attach button, a short hint and the send button. Pasting an image or dropping a file onto the box attaches it, and Ctrl or Cmd with Enter sends. See `docs/plugins/message-composer.md`.

- [#286](https://github.com/lowdefy/modules-mongodb/pull/286) [`e4dc983`](https://github.com/lowdefy/modules-mongodb/commit/e4dc983bfa4ffad5aa41bd6deb421caf7110b1b0) Thanks [@Gervwyk](https://github.com/Gervwyk)! - **New `SupportContext` block, `_support_context` operator and error recorder.** When the plugin's blocks or the operator load, a recorder on `window` starts keeping the tab's last 20 `console.error` calls, uncaught errors and unhandled rejections, in memory only. The `SupportContext` block renders nothing; its `snapshot` method sets its value to the page URL, user agent, viewport, screen, locale, time zone and those errors, and fires `onSnapshot`, for a support form to send with a ticket. The `_support_context` operator gives the same snapshot with the page id as a value, for an agent's shared state. See `docs/plugins/support-context.md`.

- [#286](https://github.com/lowdefy/modules-mongodb/pull/286) [`0f463b9`](https://github.com/lowdefy/modules-mongodb/commit/0f463b9dae79706feb16c6ef0bd1309278a9a489) Thanks [@Gervwyk](https://github.com/Gervwyk)! - **New `SupportScreenshot` block.** A Take screenshot button that draws the visible page to a PNG from its DOM (no browser permission prompt), with every password input, every `[data-support-mask]` element and every `maskSelectors` match drawn as a solid box, and `hideSelectors` left out. The user can blur or crop the result before it is uploaded through an S3 presigned POST policy request; `onUse` fires with the uploaded file only after S3 stores it. With `attachTo`, a CSS selector of a file input on the page, **Use** hands the image to that input instead and the block uploads nothing. The page itself is left as it was. See `docs/plugins/support-screenshot.md`. Adds `modern-screenshot` as a dependency.

- [#286](https://github.com/lowdefy/modules-mongodb/pull/286) [`cb004d1`](https://github.com/lowdefy/modules-mongodb/commit/cb004d18bdb879121f78d5716df46431509154b2) Thanks [@Gervwyk](https://github.com/Gervwyk)! - **New `SupportWebhook` connection with a `SupportWebhookVerify` request.** It checks that a webhook delivery from Pelican's support desk was signed with the app's webhook secret: any `sha256=<hex>` entry in `Pelican-Signature` must be the HMAC-SHA256 of `"{Pelican-Timestamp}.{rawBody}"`, and the timestamp must be within five minutes of the server's clock. It is meant for an endpoint's `webhook: { verify }` gate, and fails verification rather than throwing on bad input. See `docs/plugins/support-webhook.md`.

### Patch Changes

- [#253](https://github.com/lowdefy/modules-mongodb/pull/253) [`5e4d09e`](https://github.com/lowdefy/modules-mongodb/commit/5e4d09e1650bb9748e046f299699e01ea4068996) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **The ai-assistant module installs under `auth.organizations.policy: tenant`.** The threads connection is walled like any MongoDB connection, so each organization keeps its own thread history. The `AiText` connection (thread titling) holds no data and declares itself non-scopable (`tenant: false`).

- [#266](https://github.com/lowdefy/modules-mongodb/pull/266) [`97ba374`](https://github.com/lowdefy/modules-mongodb/commit/97ba37430af68d9d488d69703378ff2d9a2b1bf1) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **A contact with one name part is labelled correctly in contact lists.** The `ContactSelector` block's `appendContact` method named a newly created contact by joining the given and family names as written, so a contact with only one of them was added to the selection as `Thandi undefined` or `undefined Nkosi`. It now uses the trimmed non-empty parts joined by a space, and no name when both are empty, in which case the list item shows the email. The activities and companies contact lists, when a contact has no stored picture, now build the initials with the same rule as the shared profile derivation: the first letter of each part when both are set, otherwise the first two letters of the part that is set, and `?` when neither is.

- [#286](https://github.com/lowdefy/modules-mongodb/pull/286) [`2ed0457`](https://github.com/lowdefy/modules-mongodb/commit/2ed0457bf0a5f0f4011cbee0236887a3815ba87c) Thanks [@Gervwyk](https://github.com/Gervwyk)! - **A refused upload is an error, not a saved file.** `FileManager` treated the end of every upload post as success, so a post S3 refused (a file over the policy's size cap, an expired policy) or a network error still fired `onSave` for a file that never arrived. Only a 2xx answer is now a stored file; any other answer, a network error or an abort shows the upload as failed and fires no `onSave`.

- [#266](https://github.com/lowdefy/modules-mongodb/pull/266) [`31984eb`](https://github.com/lowdefy/modules-mongodb/commit/31984ebcb833426bc587dcec015a0900cbb1dc94) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **Fix: report rows can no longer run as operators.** `compileReport` now strips, at any depth, every key that starts with `_` from the section rows it inlines into a report, except `_id`. Before this, a query field named `__function`, `_state` or `__api` ran as a live operator in the viewer's browser. `_id` is not an operator, so a `$group` result can still use it as a table column or KPI value. A contract that declares any other underscore key now renders that section as an Alert naming the available columns. Project the field under another name to show it.

## 0.48.0

## 0.47.0

## 0.46.0

## 0.45.0

## 0.44.2

## 0.44.1

## 0.44.0

### Minor Changes

- [#248](https://github.com/lowdefy/modules-mongodb/pull/248) [`48676e9`](https://github.com/lowdefy/modules-mongodb/commit/48676e945078271bf904a8b67432ff4fdbe4a085) Thanks [@Yianni99](https://github.com/Yianni99)! - ai-assistant: `title_zero_data_retention` keeps thread titling on zero-data-retention providers

  Titling sends a thread's first question and reply to the title model. An agent can already restrict
  its routing to providers with a zero data retention policy, but titling had no way to follow, so it
  could land on a provider that retains what it's sent. The `GenerateChatTitle` request takes
  `zeroDataRetention`, and the module passes it from the new var, which defaults to off.

## 0.43.1

## 0.43.0

### Patch Changes

- [#237](https://github.com/lowdefy/modules-mongodb/pull/237) [`4ca9350`](https://github.com/lowdefy/modules-mongodb/commit/4ca9350cf1e467d17c5b70253f58e1ce6da45272) Thanks [@Yianni99](https://github.com/Yianni99)! - walkthroughs: a new walkthrough is stored on its first save, not when the editor opens

  **Breaking:** `create-walkthrough` is removed. Open the editor with no `walkthrough_id` instead, and
  `load` starts a new walkthrough under an id it mints. Nothing is written until the author saves:
  `save-draft` with a null `updated_timestamp` inserts the walkthrough, and refuses an id that already
  exists. Before, every press of a New button stored an empty walkthrough whether or not anyone saved
  it.

  A walkthrough that has never been published can now be deleted: `delete-walkthrough`, and a Delete
  button in the editor with an `on_deleted` hook. It follows the `deleted` change-stamp soft delete
  used across the modules, and every read and update now skips a deleted walkthrough. A published one is
  still retired rather than deleted, since other records may point at it.

  `save-draft` now requires `walkthrough_id` to be a uuid on every save, as `presign-step-image`
  already did, since a first save inserts under it.

  To upgrade, an app that gives the authoring endpoints their own `auth.api.roles` entry removes
  `walkthroughs/create-walkthrough` from it and adds `walkthroughs/delete-walkthrough`. Left out, the
  new endpoint is open to any signed-in user.

  `get-walkthrough` now returns null for a walkthrough that is unknown, deleted or never published,
  where it used to return an empty one, and the player says the walkthrough is not available.
  `save-draft` also checks each step's screenshot key against the layout the module issues.

  Fixes:

  - Saving while in Preview stored a draft with no steps. Save is now disabled in Preview.
  - Discard on a walkthrough that was never published emptied it. It is disabled until the
    walkthrough has been published once; Delete covers the case before that.
  - A picked PNG was stored labelled as a JPEG. A picked file that is not a JPEG is now re-encoded.
  - A capture whose upload failed left an empty step behind. The step is now added only after the
    upload succeeds.
  - A new walkthrough starts with an empty title rather than the text "Untitled walkthrough".
  - Uploading over plain HTTP failed with a script error, and the capture block pointed authors at
    uploading. Both now say screenshots need HTTPS.
  - Double-clicking Share a screen could leave a screen share running after the editor closed.

  `load` also no longer throws when there is nothing to fetch. Lowdefy evaluates an action's params
  before its `skip`, so its seeding step used to run against a draft that was never loaded.

## 0.42.0

### Minor Changes

- [#234](https://github.com/lowdefy/modules-mongodb/pull/234) [`a52d4dd`](https://github.com/lowdefy/modules-mongodb/commit/a52d4dd5679334463076e94aa3f2c92ba226c8c8) Thanks [@Yianni99](https://github.com/Yianni99)! - walkthroughs: a new module for step-by-step guides

  Step-by-step walkthroughs, stored and played in-app rather than at a third-party host. A
  walkthrough is a title, an overview and an ordered list of steps; a step is a caption with an
  optional screenshot and an optional focus point marking where the highlight belongs. The
  annotation is held as data, so a highlight can be moved without re-shooting the step.

  The module ships the data model, a player that renders one step at a time, and an editor that
  works on a draft and publishes it explicitly — what a reader sees changes only when the author
  says so. Authoring is off unless the app sets `writable`, which keeps both connections read-only
  and makes every authoring endpoint refuse outright.

  `WalkthroughCapture`, `WalkthroughImageTarget` and the `WalkthroughUploadStepImage` action are new
  in the plugins package. Capture shares a window or screen and returns a still frame; the upload
  action hashes the bytes, asks for a presigned policy and posts it.

## 0.41.0

## 0.40.0

### Minor Changes

- [#229](https://github.com/lowdefy/modules-mongodb/pull/229) [`82473ca`](https://github.com/lowdefy/modules-mongodb/commit/82473ca1f790082ffeb45920ae8015969f0a335f) Thanks [@Yianni99](https://github.com/Yianni99)! - ai-assistant: let an app colour the chat where it currently inherits antd's primary

  Three surfaces took their colour from `--ant-color-primary*` with no way to change it: the
  selected chat in the thread list, the embedded toolbar's buttons, and the assistant's name chip
  in the docked panel. That is right where the app's primary IS its accent, and wrong where it is
  a neutral — an app with a grey `colorPrimary` gets a grey selected chat that looks hovered, and
  a grey name chip on a grey tint, which is the one thing that chip exists to avoid. Nothing an
  app could write in its own stylesheet fixed it: the thread list's selected class is generated,
  and the panel's chip rule lands at the same specificity a consumer can reach, so the two tie
  and the plugin wins on order.

  - `thread_selection` — `{ border, background }` for the selected chat.
  - `toolbar` — `{ size, accent, accent_text, secondary }` for the embedded shell's toolbar: the
    antd button size, the fill marking the primary action, and the fill behind the rest.
  - `--fp-role-assistant-bg` / `--fp-role-assistant-fg` — CSS custom properties the FloatingPanel
    stylesheet now reads for the assistant's name chip.

  The chat title's size is also pinned to 1rem. `level: 5` asked for a semantic heading, so the
  title took whatever the consuming app decided `h5` means — an app that styles h5 as metadata,
  which is a common choice, rendered the chat title at secondary-text size. A consumer that had
  deliberately sized the title through `h5` will now see 1rem instead.

  Decisions:

  - Every default is today's value, so no existing consumer changes appearance. `toolbar.size`
    stays `small` for the same reason, even though 24px is slight for what are the shell's
    primary actions — an app that wants bigger now says so.
  - `toolbar` covers the embedded shell only. The panel's buttons are icon-only in a 420px
    column, where `small` is right and a fill would read as chrome rather than as an action.
  - The toolbar fills are set on the blocks via their `.element` css key rather than left to a
    consumer stylesheet. Reaching those buttons from outside means selecting on module-internal
    block ids, which a release can rename with nothing raising an error on the consumer's side.
  - The panel chip uses CSS custom properties rather than a var, because the rule lives in the
    plugin's stylesheet and never passes through the module's var resolution.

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

### Patch Changes

- [#205](https://github.com/lowdefy/modules-mongodb/pull/205) [`1c35006`](https://github.com/lowdefy/modules-mongodb/commit/1c35006132524afc63671864c18ae31e5d1ec532) Thanks [@Yianni99](https://github.com/Yianni99)! - ai-assistant: add a `feedback_values` var so stored ratings come back

  The chat block persists no rating: `on_feedback` hands one to the app and the app stores
  it. There was no way to hand it back, so a reload or a thread switch showed every message
  unrated even where the app had recorded the rating — a lost write rather than a display
  gap, as far as the user could tell.

  `feedback_values` takes a map of message id to `like` or `dislike`, in the same vocabulary
  `on_feedback` reports. A rating clicked during the visit takes precedence, so the thumb
  still responds immediately.

  Rebuild the map for the thread being opened, on both seams that open one. `on_thread_change`
  covers every switch, and a new `on_panel_open` var covers the thread the `panel` resumes when
  it opens — which nothing could see before, because `enter` runs inside the panel and no
  consumer actions followed it. Wiring only `on_thread_change` leaves the thumbs missing on the
  thread the user lands on and appearing once they switch, which is the confusing half-state.
  The `embedded` shell still has no open moment: a page using it splices its own actions after
  the `enter` component, as before.

  Requires Lowdefy 5.6.0, the release carrying the AgentChat `feedbackValues` property; on
  an older build the property is ignored and nothing changes. The plugin package's Lowdefy
  peer range now accepts `5.6.0` and no longer accepts
  `0.0.0-experimental-20260827105525` — that build predates the property, so it was only
  ever the pre-release stand-in for this release.

## 0.36.0

### Patch Changes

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

### Patch Changes

- [#201](https://github.com/lowdefy/modules-mongodb/pull/201) [`fa99a04`](https://github.com/lowdefy/modules-mongodb/commit/fa99a04e93f6fc17244cb959d63169ab76d764e0) Thanks [@Yianni99](https://github.com/Yianni99)! - ai-assistant: add an `on_link_click` var, and soften the selected-thread highlight

  A link in an answer was a plain anchor, so following a citation was a full browser
  navigation out of the conversation with no way for an app to show the target in
  place. `AgentChat` now carries an `onLinkClick` event, and this exposes it as the
  `on_link_click` seam alongside `on_before_send`, `on_user_message`, `on_data_part`
  and `on_feedback`. The event gives you `href` and `text`.

  It is wired only when you supply actions. The block decides whether to intercept a
  click from the event's presence, and an event declared with an empty action array is
  still present — so passing the var through unconditionally would suppress every
  anchor in every consuming app and then run nothing. Wiring nothing changes nothing.

  Two things to know once you do wire it: an href you do not recognise navigates
  nowhere, because interception covers the whole message, so handle the fall-through;
  and modified or non-primary clicks are never delivered, so open-in-new-tab keeps
  working.

  The manage-chats list also passes its own `.selected` style now. `ListSelector`
  defaults to a primary border plus a `0 0 0 1px` primary ring, and a box-shadow ring
  keeps the radius it is given rather than growing to stay concentric — so the two
  curves fell out of phase and every corner rendered thick and faceted. It is now one
  soft primary border over a tinted fill, from theme tokens, so it follows dark mode
  and your own primary colour.

  Also widens the plugin package's Lowdefy peer range to accept
  `0.0.0-experimental-20260827105525`, the first published build carrying the event.

## 0.33.0

## 0.32.1

## 0.32.0

### Minor Changes

- [#124](https://github.com/lowdefy/modules-mongodb/pull/124) [`11049eb`](https://github.com/lowdefy/modules-mongodb/commit/11049eb9766d5836ae01847ec80e0da4d030e86c) Thanks [@JohannMoller](https://github.com/JohannMoller)! - Add the reporting module: an AI assistant that answers questions and builds saved reports over an app's MongoDB data.

  **Open query engine.** The assistant authors read-only MongoDB aggregation pipelines over an app-supplied collections catalog — `$lookup`, `$unwind`, array work, window functions, faceting — with joins composed directly from catalog `relationships`. Safety rests on two layers: every pipeline is validated against three independent default-deny grammars (stages, aggregation expressions, `$match` query documents) plus resource caps, and then **reconstructed** so only nodes the validator explicitly approved reach the driver; the connection points at a read-only MongoDB principal. The catalog is both the assistant's data dictionary and its authorization boundary, bound at the connection so a request cannot substitute a wider one. (A pre-built MongoDB view can back a collection where a fixed grain or field hiding is wanted.) The engine is exposed as the `ReportingData` connection's `AnalyticsPipeline` request, the `_analytics` server operator, and a `DownloadCsv` action.

  **Charts.** Charts — in the chat results panel and in saved reports — are compiled server-side by the `flint-chart` compiler (pinned exactly `0.5.0`; its output shape is the contract), which derives axis names, label rotation, grid padding, colours and pie labels from the result rows. A chart section declares `chart` / `x` / `y`; the assistant contributes no chart config. A chart's canvas is a constant plot area plus the axis furniture its labels need, so heights vary between sections and a filter change can resize the section it re-queries. Two behaviours are documented in `docs/reporting/reference/presentation-contract.md`: bar charts over plain category labels render sorted by value descending regardless of the pipeline's `$sort`, and tooltips use the ECharts defaults because the compiled option travels to the browser as JSON. A bar chart accepts `stacked: true` to stack multiple `y` series into one bar per category (a validation error on `line`/`pie`). Two columns that humanize to the same display name — or an `x` column whose display name lands on `Measure`/`Value` — are rejected with the rename that fixes it. Filtered chart sections re-query through a `chart-data` endpoint (a chart needs a compiled option back, not rows); table sections use `query-data`. The plugin exposes `_analytics.buildFlintOption` (`{ chart, x, y, rows }` → `{ option, height }`, JSON-safe); `compileReport` takes a `chartEndpointId` alongside the other endpoint ids.

  **Report filters.** Reports support multi-select filters with `any`/`all` matching over scalar and array fields, and filters whose options are looked up from another collection rather than typed by hand — a foreign-key filter that shows names instead of ids, a pre-filtered list, or the distinct values of an array field. A looked-up list resolves on every report open, through the same pipeline validation and per-viewer role gate as any section's query. Two behaviours worth knowing: a bound filter matches **documents**, not array elements (a section that `$unwind`s the filtered array still sees every element of a matching document); and an options query's `valueKey` must project a string or number, because the value round-trips through the browser and an ObjectId would arrive back as a bare hex string that no longer equals the field — a non-scalar `valueKey` fails the options contract and renders as an Alert naming `$toString`. The catalog enum `values` a filter can fall back on are role-gated: a collection the viewer may not query contributes no options. The relevant caps are `MAX_QUERY_FILTER_OPTIONS` (500) and `MAX_ARRAY_LITERAL_LENGTH` (500, the pipeline **text** an `$in`/`$nin`/`$all` literal may hold), which sit under the pipeline byte and node budgets.

  **Catalog bootstrap CLI.** The plugins package ships a bin, `lowdefy-reporting-catalog`, that drafts a collections catalog from a live database — `pnpm exec lowdefy-reporting-catalog` in any app that installs the package. It depends on `js-yaml` (`mongodb` is a peer). See `docs/reporting/how-to/bootstrap-catalog.md`.

  **Data model.** Persisted report and conversation documents follow the repo's snake_case + change-stamp convention: `created` / `updated` are full change stamps (`{ timestamp, user: { name, id } }`), and fields use `conversation_id`, `data_parts`, and a `report_id` endpoint/URL parameter (the report page reads `?report_id=`). Model ownership is a named reference, `owner: { user_id, name }`, following the shape `deals.salesperson` uses: `owner.user_id` is the authorization key every scope filter and mutation matches, and `owner.name` rides along so a list row or report header can name the owner without a lookup — kept distinct from the `created` change stamp, since `owner` is current state and the stamps are history. Three fragments under `modules/reporting/defaults/` keep this mechanical rather than per-caller: `user_id.yaml` (the `sub ?? id` derivation, `_ref`'d by every read and write site so a writer and reader can never silently disagree), `owner.yaml`, and `change_stamp.yaml` (reporting declares no dependencies, so it carries its own stamp shape rather than the events module's, though the shape is identical). The report **spec** vocabulary (`optionsQuery`, `valueKey`, `labelKey`, `filterBy`) stays camelCase: a spec is a config DSL, closer to Lowdefy's own vocabulary than to a Mongo document. Names owned by the framework — `conversationId` (the `AgentChat` block property and agent-hook payload key) and `messages` / `steps` / `toolResults` (the `onFinish` payload) — are left as the framework spells them.

## 0.31.1

## 0.31.0

## 0.30.0

### Minor Changes

- [#182](https://github.com/lowdefy/modules-mongodb/pull/182) [`98b846f`](https://github.com/lowdefy/modules-mongodb/commit/98b846f5d08136963ef716e331a4ffa8d5714f21) Thanks [@Yianni99](https://github.com/Yianni99)! - New `ai-assistant` module: a persisted, multi-thread chat with one of the app's agents, in two shapes — a docked assistant for any page (an Intercom-style corner launcher and floating panel) and an `embedded` variant that sits inline in a page's own layout. Both share one thread history per (scope, user), with a searchable thread list, in-place rename, delete, and titles generated from each thread's first exchange.

  The module owns the chat shell and the thread lifecycle; it owns no domain knowledge. The agent, what the agent is told about the page (`shared_state`), how threads are partitioned (`scope`), and every string the user reads are vars. Mount `panel` into a page and splice `state` into its `onInit`; a page using `embedded` also splices `enter` (the resume-or-mint chain the panel runs on first open) after it. One shell per page — the two share block ids and state on purpose.

  The plugin package gains what the module rides on:

  - `FloatingPanel` block — a corner launcher + floating panel over a `pointer-events: none` wrapper, so the page behind stays fully clickable (a Drawer masks or reflows it). Children are lazy-mounted then kept mounted across close, and the body publishes its measured height as `--fp-body-height` for children that must fill it exactly.
  - `AiText` connection with a `GenerateChatTitle` request — names a thread from the first exchange (question AND reply) over the Vercel AI Gateway. An agent's own `generateTitle` sees only the opening message, which behind welcome suggestion prompts is one of a handful of canned strings, so every thread comes out with the same name. Best-effort: every failure returns `title: null` and the caller keeps its provisional title.

## 0.29.0

## 0.28.0

### Minor Changes

- [#166](https://github.com/lowdefy/modules-mongodb/pull/166) [`e0aa5d0`](https://github.com/lowdefy/modules-mongodb/commit/e0aa5d0b4e532da730a60dd7876b0becbedc6718) Thanks [@Saiby100](https://github.com/Saiby100)! - `DataDescriptions` now titles array-item cards from an `itemTitle` Nunjucks template rendered against each item (its fields are the template context, plus `_index` — the item's 0-based position), producing the title as HTML — so a title can reference multiple fields and emit markup. The list's own `title` is also rendered as HTML. Falls back to `Item N` when `itemTitle` is absent or renders empty.

  **Breaking:** the previous `itemKey` property (a single dot-notation key) is removed. Replace `itemKey: name` with `itemTitle: "{{ name }}"`.

## 0.27.0

## 0.26.0

## 0.25.1

### Patch Changes

- [#156](https://github.com/lowdefy/modules-mongodb/pull/156) [`9467f55`](https://github.com/lowdefy/modules-mongodb/commit/9467f55a7d7dc0f7a24b3e1b0cdbee3074bb554c) Thanks [@Saiby100](https://github.com/Saiby100)! - DataDescriptions array fields accept an optional `itemKey` — a dot-notation key relative to each array item — that titles each item's collapsible card from the item's own data (e.g. `itemKey: name` shows `devices[i].name`). Cards fall back to `Item N` when `itemKey` is absent or the value is missing or empty.

- [#156](https://github.com/lowdefy/modules-mongodb/pull/156) [`831a1b0`](https://github.com/lowdefy/modules-mongodb/commit/831a1b044d68da037ec6b2272732e32d49939cf7) Thanks [@Saiby100](https://github.com/Saiby100)! - DataDescriptions renders nested array fields (controlled_list inside controlled_list) at any depth. Previously data below the first list level was silently dropped in form-config mode.

## 0.25.0

### Minor Changes

- [#155](https://github.com/lowdefy/modules-mongodb/pull/155) [`a96d1a2`](https://github.com/lowdefy/modules-mongodb/commit/a96d1a2db63f73464bf7a2769614ff203888838e) Thanks [@JohannMoller](https://github.com/JohannMoller)! - Files: file rows can now show read-only tags from a file's metadata.

  The files module's `file-manager` and `file-card` gain a `metadata_tags` var — a list of `{ key, label, when, color }` entries. Each renders a small tag under a file row when that file's metadata field matches (any truthy value, or an exact match when `when` is set), in both editable and read-only views. This lets a surface flag files inline — for example an "Available to client" tag — without a bespoke file list. Tags are display-only and never affect upload, save, or delete.

## 0.24.0

## 0.23.1

## 0.23.0

### Patch Changes

- [#147](https://github.com/lowdefy/modules-mongodb/pull/147) [`125c0b0`](https://github.com/lowdefy/modules-mongodb/commit/125c0b04c7003d28ddc84aa039e3d3b80fde7a84) Thanks [@Yianni99](https://github.com/Yianni99)! - `WorkflowProgress`'s action buttons are smaller — 12px text with 4px/10px padding, about 26px tall where they were 31px. They sit under each action group's label, so a workflow with several groups spends most of its height on them, and the extra bulk bought nothing.

  This applies everywhere the block renders, not just the deals workspace. Consumers wanting a different size can style the `button` cssKey rather than carry a fork.

## 0.22.0

### Minor Changes

- [#138](https://github.com/lowdefy/modules-mongodb/pull/138) [`254289d`](https://github.com/lowdefy/modules-mongodb/commit/254289dcc89444eb4efa294f6feda47db7db06b8) Thanks [@Saiby100](https://github.com/Saiby100)! - Five selectors in the form-components library — `selector`, `multiple_selector`, `button_selector`, `radio_selector`, `checkbox_selector` — now take an `enum` var as an alternative to `options`. An enum map (`slug → { title, color, icon }`) is converted to options for you: the title becomes the label, the slug is the stored value, the colour tints the selected value and the icon shows on a `multiple_selector` tag. `options` wins when both are set, and an operator-valued `enum` (`_global: enums.x`, `_module.var: y`) still resolves. `tree_multiple_selector` stays `options`-only: a flat enum map cannot express the `primaryKey`/`parentKey` hierarchy it exists for, and for flat choices `multiple_selector` renders enum colours and icons that the tree drops.

  On read-only surfaces, an enum-driven selector now shows the entry's title. The `DataDescriptions` block reads the field's `enum` map off the form config and renders the matching entry's `title`, colour and icon instead of formatting the stored slug — so a `status` of `in-progress` with title "In progress" no longer displays as "In Progress". Overview action cards carry the `enum` map through, so they resolve too. Nothing else changes: an `options`-driven selector, an unknown value, and a field with no `enum` all keep their existing display.

  **Breaking:** the `enum_selector` component is removed — it was a `Selector`-only special case of what `selector` + `enum` now does. Replace `component: enum_selector` with `component: selector` and keep the same `enum:` map. Two behaviour differences to expect: the label is no longer hardcoded to `align: right / span: 12` (declare `label_inline` / `label_span` if you relied on it), and the enum's colour now actually tints the selected value, which the old component's option shape never did.

### Patch Changes

- [#138](https://github.com/lowdefy/modules-mongodb/pull/138) [`b8f7213`](https://github.com/lowdefy/modules-mongodb/commit/b8f7213de6a58e9d43375e1a38e3ec908d986616) Thanks [@Saiby100](https://github.com/Saiby100)! - A `checkbox_selector` field now uses the `selector` renderer on read-only surfaces, like every other selector. It was the one options-taking selector missing from the `DataDescriptions` component hints, so its stored slugs fell through to the generic string renderer. That path already rendered them as tags, so the visible fix is enum resolution: an enum-backed checkbox list showed "Weekly" (the slug, title-cased) instead of the entry's title "Weekly review", and dropped the entry's colour and icon.

## 0.21.0

### Minor Changes

- [#133](https://github.com/lowdefy/modules-mongodb/pull/133) [`66d0e4a`](https://github.com/lowdefy/modules-mongodb/commit/66d0e4a1bbe58c1bf3b21e51496812f17d56ea19) Thanks [@Saiby100](https://github.com/Saiby100)! - Honour `show_comment` on `kind: check` actions. The flag chooses whether an action's working surface offers the optional free-text comment box — it has worked on form actions since it shipped, but check actions silently ignored it and always rendered the box. Declaring `show_comment: false` on a check action now removes it, on both the standalone check page and the in-context check modal.

  Each check action's declaration is honoured independently even though one `{workflow_type}-action` page serves them all. The flag is resolved from workflow config on every read (like `description` and `universal_fields`), so it is never stored on the action document — change it and redeploy, and in-flight actions pick it up with nothing to migrate.

  Only the **optional** comment is gated. The two mandatory comment inputs always render, because the engine needs their text: the reviewer's brief in the review-mode Request Changes modal, and the recovery note on an action sitting in the `error` stage. This matches what form actions already did.

  `show_comment` is now validated: a non-boolean value fails the build instead of being silently accepted. If an app authored a quoted `show_comment: "false"`, that build will now error — the quoted string was never honoured as `false`, so update it to a real boolean. The field is also now documented in the authoring grammar reference, where it was previously missing entirely.

## 0.20.0

## 0.19.0

### Minor Changes

- [#129](https://github.com/lowdefy/modules-mongodb/pull/129) [`339a42b`](https://github.com/lowdefy/modules-mongodb/commit/339a42b9d1766df645c82614da133c881124504f) Thanks [@Saiby100](https://github.com/Saiby100)! - Honour `universal_fields` on `kind: check` actions. The flag chooses which of the two action-level fields (`assignees`, `due_date`) an action's UI shows — it has worked on form actions since it shipped, but check actions silently ignored it and always rendered both. Declaring `universal_fields: [due_date]` on a check action now hides the assignees chip and drops the assignees input from the ✎ edit modal, on both the standalone check page and the in-context check modal.

  Each check action's declaration is honoured independently even though one `{workflow_type}-action` page serves them all. The presence list is resolved from workflow config on every read (like `description`), so it is never stored on the action document — change it and redeploy, and in-flight actions pick it up with nothing to migrate.

  This is presence, not permission: hiding a field does not gate who may change it (use `access:` for that), and a hidden field is never written or cleared, so narrowing the list on an action that already has assignees stops showing them rather than wiping them. `universal_fields` is now documented in the authoring grammar reference, where it was previously missing entirely.

## 0.18.0

### Patch Changes

- [#126](https://github.com/lowdefy/modules-mongodb/pull/126) [`87c465c`](https://github.com/lowdefy/modules-mongodb/commit/87c465c5ee4a7e286d35bd36fed1478f76cb84f9) Thanks [@Yianni99](https://github.com/Yianni99)! - Removed the redundant status-colored dot from workflow actions: the leading bullet on each action in the WorkflowProgress panel, and the dot beside the status text on action events in the EventsTimeline card. The status colour is already carried by the surrounding button/text, so the dot added visual noise. Timeline node markers, group icons, and the standard ActionSteps step list are unchanged.

## 0.17.0

## 0.16.0

### Minor Changes

- [#118](https://github.com/lowdefy/modules-mongodb/pull/118) [`cdd1772`](https://github.com/lowdefy/modules-mongodb/commit/cdd1772bdd70ac5d01f8cc6cab245924a07b8748) Thanks [@Saiby100](https://github.com/Saiby100)! - Add a checkable-tree multi-select field for workflow action forms. Report types (or any grouping) show as parent nodes and their items as checkable leaves; checking a group selects all its items. The selection now also renders on the read-only view page instead of showing nothing.

## 0.15.0

## 0.14.1

### Patch Changes

- [#115](https://github.com/lowdefy/modules-mongodb/pull/115) [`c75bad2`](https://github.com/lowdefy/modules-mongodb/commit/c75bad2bfbefde062b3e689618dffb9fcdfb7538) Thanks [@Yianni99](https://github.com/Yianni99)! - Align the suite to lowdefy 5.5.1 and migrate block stylesheets to CSS Modules.

  Blocks that shipped a global `style.css` — `ActionSteps`, `DataDescriptions`,
  `EventsTimeline`, `SmartDescriptions`, `WorkflowProgress` — now import a
  `style.module.css` whose selectors are wrapped in `:global(...)` inside
  `@layer components`, matching the convention used by the official
  `@lowdefy/blocks-antd` blocks. The Turbopack build in lowdefy 5.5.1 rejects
  global-CSS imports from transpiled first-party packages; the rendered class
  names are unchanged, so consumers see no visual difference.

## 0.14.0

### Minor Changes

- [#114](https://github.com/lowdefy/modules-mongodb/pull/114) [`f8b6d19`](https://github.com/lowdefy/modules-mongodb/commit/f8b6d197d010ce025a6e6443184f079d6170fe66) Thanks [@Saiby100](https://github.com/Saiby100)! - Add the WorkflowProgress block and the workflows module's `workflow-progress` component — a presentation variant of `actions-on-entity` that renders an entity's workflows as collapsible sections of grouped, status-colored action buttons, with progress rings, done-fractions, and the shared check-action click handling baked in.

## 0.13.0

### Minor Changes

- [#109](https://github.com/lowdefy/modules-mongodb/pull/109) [`ee7ee3c`](https://github.com/lowdefy/modules-mongodb/commit/ee7ee3c6371452876025e81b110f4df09fcfe626) Thanks [@Saiby100](https://github.com/Saiby100)! - Add the `require` signal: a narrow, pre-hook-only cascade that reopens a `not-required` form/check action back to `action-required`. It is the `not-required` counterpart of `unblock` (which narrowly reopens `blocked`) and is kept distinct from the broad `activate` so a cascade can re-enable a skipped action without accidentally reopening completed (`done`) work. Enables patterns like a boolean form field that toggles a dependent action between `action-required` and `not-required` indefinitely.

## 0.12.0

### Patch Changes

- [#105](https://github.com/lowdefy/modules-mongodb/pull/105) [`70622be`](https://github.com/lowdefy/modules-mongodb/commit/70622be1ff6e42e50f8e39474a520e9120aa4570) Thanks [@Saiby100](https://github.com/Saiby100)! - Center the ContactSelector row actions (verify/edit buttons) within their
  fixed-width container instead of right-aligning them.

## 0.11.0

### Minor Changes

- [#100](https://github.com/lowdefy/modules-mongodb/pull/100) [`dd309b8`](https://github.com/lowdefy/modules-mongodb/commit/dd309b83299d3f37d2fb2fd380ed288e42bdf97f) Thanks [@JohannMoller](https://github.com/JohannMoller)! - Log file downloads for parity with upload/delete auditing. The `FileManager`
  block now fires an `onDownload` event (payload `{ fileDoc }`) when a download is
  initiated. The `file-manager` / `file-card` components expose a new `on_download`
  var (action list, default `[]`) for consumer-supplied handlers, and — when
  `log_events` is on — record a `download-file` event via the events module,
  matching how uploads and deletes are logged.

## 0.10.1

## 0.10.0

## 0.9.2

### Patch Changes

- [`384da61`](https://github.com/lowdefy/modules-mongodb/commit/384da6108b4c5ef599ff075ea6368eb95d2da050) Thanks [@JohannMoller](https://github.com/JohannMoller)! - **Fix: EventsTimeline inline card text invisible in dark mode** — the action card set a fixed light background tint but rendered its message with no explicit color, so the text inherited the theme foreground and washed out to light-on-light in dark mode. The message now uses the status's `titleColor` (the same dark accent already used for the badge dot), with an undefined `titleColor` for unknown statuses correctly falling back to inherited color.

- [`384da61`](https://github.com/lowdefy/modules-mongodb/commit/384da6108b4c5ef599ff075ea6368eb95d2da050) Thanks [@JohannMoller](https://github.com/JohannMoller)! - **Fix: group `on_complete` routines were never dispatched** — `makeWorkflowApis` emitted the `{type}-group-{id}-on-complete` InternalApis and `planSubmit` computed `completedGroups`, but nothing ever fired the endpoints, so an authored group `on_complete` silently never ran (the docs promised the engine fires it). A new `dispatchGroupOnComplete` phase now fires each completed group's routine post-commit, after the tracker cascade and ahead of the post-hook.

  Fan-out covers **both the submitted workflow and any parent workflow** reached by tracker propagation: when a child completes and a parent group thereby transitions to `done`, that parent group's `on_complete` fires too, with `context.workflow` set to the parent doc. `planTrackerLevel` computes each cascade level's completed-group diff; the submit endpoint carries a build-resolved `workflow_type → group_id → endpoint` bundle (own workflow + ancestors) on `params.group_on_complete`, and the dispatcher resolves each completion by its `workflow_type` (same `_module.endpointId` mechanism as hooks). The payload mirrors the post-hook `context` so a routine can reach the committed workflow doc. Failures propagate after writes have landed, so `on_complete` routines must be idempotent — the same contract as post-hooks. Does not fire on cancel or close.

- [`771d738`](https://github.com/lowdefy/modules-mongodb/commit/771d738a76c7981e73f758c913b13d6e04a7b403) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **Action-card verb-default button labels** — the collapsed action link is now stamped with a label that names the action the _resolved verb_ performs: `edit → Complete`, `review → Review`, `error → Resolve`, `view → View`. So a view-only user on an `action-required` action reads "View", not "Complete". Previously every card fell back to the `EventsTimeline` default "View".

  An author-provided `title` on a custom-action `link:` / `view_link:` cell (or a tracker `start_link`) is preserved through `resolveCellLink` and wins over the verb default. Documented in `docs/workflows/how-to/custom-actions.md` (§ The action card button label) and `docs/plugins/events-timeline.md`.

- [`e87504a`](https://github.com/lowdefy/modules-mongodb/commit/e87504aeb6e125f0a9ec96ca5b1a249adf3572cc) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **Smaller EventsTimeline avatars** — the timeline avatars are shrunk to sit better against the compact rows: compact 22→16px, default 32→26px (font size scaled to match).

## 0.9.1

### Patch Changes

- [#86](https://github.com/lowdefy/modules-mongodb/pull/86) [`1d7160c`](https://github.com/lowdefy/modules-mongodb/commit/1d7160cd75a13318c1405542bef791a1319fdda2) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **Overview progress breakdown (Part 66)** — the two workflow overview pages now render a **segmented status bar** in place of the single-colour antd `Progress` line. One coloured segment per action state (`done, in-review, changes-required, error, in-progress, action-required, blocked`, `not-required` excluded), sized by each state's count and coloured from the shared `action_statuses` enum's `titleColor`, so the bar shows not just _how much_ is done but _what state the rest is in_. Built as a shared `Html` + `_nunjucks` component (`overview-progress-bar.yaml`) `_ref`-ed by both pages.

  The percentage is corrected to `done / (total − not_required)` — waiving an action removes it from the pool rather than counting it as filled — and the caption reads `{done} of {pool} done · {n} not required`, so the green `done` segment's width equals the percentage exactly.

  Because the counts are now derived on read, the denormalised `summary` / `groups[]` cache is **dropped from the workflow doc**, making the action docs the single source of truth. A new pure `summarizeStatuses(actions)` counter feeds the three overview resolvers; `GetWorkflowActionGroupOverview` re-sources its existence guard, `id`, `status`, and `summary` from the loaded actions / config, and `GetEntityWorkflows` recomputes group `status` from grouped actions. The write path stops persisting `summary` / `groups`, and `planSubmit`'s `completed_groups` diff recomputes both sides from actions via `recomputeGroups` (behaviour-equivalent, no staleness). No migration — the module is unreleased.

## 0.9.0

### Minor Changes

- [#82](https://github.com/lowdefy/modules-mongodb/pull/82) [`2076040`](https://github.com/lowdefy/modules-mongodb/commit/2076040218c3f932f54843ee1e54e06cdce81870) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **Feature:** the action workspace now surfaces the reviewer's request-changes comment as a read-only callout while an action is in `changes-required` (Part 62). The callout sits in the middle column's bare-alerts slot — below the `workflow_closed_banner`, above the content card — as a `type: warning` Alert ("Changes requested" + the comment), so the reworker sees the "what to fix" brief without hunting the History timeline.

  The brief is resolved server-side in the `GetWorkflowAction` envelope as a new `changes_requested` field: a single gated read of the latest `action-request_changes` event (`sort date desc, limit 1`), projecting the calling app's `{app_name}.description` bucket. App-scoping is inherited from the multi-app comment-visibility model for free — an `internal` reviewer note resolves to `null` for an app that can't see it; the read is skipped (and `null`) in every other stage. Empty/whitespace-only HTML normalizes to `null` so the callout never renders blank. The Alert sanitizes the comment HTML at render (`renderHtml` → DOMPurify).

  The WorkflowAPI connection now declares `eventsCollection` (string, default `"log-events"`), and the request-changes comment inputs are now text-only (inline image uploads disabled), so the callout only ever renders a text brief.

  Host apps in a multi-app deployment must add a `{ action_ids: 1 }` index to the events collection (`log-events`) — see the workflows Indexes reference.

- [#82](https://github.com/lowdefy/modules-mongodb/pull/82) [`5dce3ba`](https://github.com/lowdefy/modules-mongodb/commit/5dce3bacb7f5e69d91454a2951eee94356d76e81) Thanks [@SamTolmay](https://github.com/SamTolmay)! - **Feature (Part 26):** workflows declare an inline `entity.data` routine on the `entity:` block (authored exactly like a hook — `{ routine: [...] }`) that returns host-shaped data about the entity instance. The module generates an engine-only `{type}-entity-data` InternalApi from the routine (`makeWorkflowApis`) and carries the resolved endpoint id on `entity.data_endpoint` (`makeWorkflowsConfig`, with the build-only `data` routine stripped from the runtime config). The single-workflow read handlers — `GetWorkflowAction`, `GetWorkflowOverview`, `GetWorkflowActionGroupOverview` — call the endpoint server-side via the engine's `callApi` (same authenticated user) through a shared `resolveEntityData` helper.

  The routine's reserved `name` key is lifted onto `entity_link.name` for the breadcrumb / back-link; all other keys are host-owned and merged onto the action response's `entity` object (consumed by the action page's `DataDescriptions` summary and the `entity_view` slot). Resolution never fails the read — a missing endpoint, a throwing routine, or a deleted entity all degrade to `name: null` (chrome falls back to the type label) and `entity: { id }`.

  This replaces the previous `entity.name_field` dot-path + the per-page `get_entity` request: the request file is deleted, all five action templates (`view`/`review`/`edit`/`error`/`action`) drop the `get_entity` request + onMount read and source the instance name from `entity_link.name` and entity fields from `get_workflow_action.entity`. The action-workspace shell stops blanking the page on the self-set `entity_id` — the middle/right content show content-shaped skeletons gated on the `get_workflow_action` request, and the entity-id mount gate is narrowed to just the `actions-on-entity` and History panels.

  `entity.data` must be an object with a `routine:` array; a string value (the legacy external-endpoint-id shape) hard-errors with a migration hint. The demo onboarding workflow declares an `entity.data` routine and its `entity_view` slot reads `get_workflow_action.entity.*`.

### Patch Changes

- [#82](https://github.com/lowdefy/modules-mongodb/pull/82) [`fb190ff`](https://github.com/lowdefy/modules-mongodb/commit/fb190ff753b887c89fab689eb52a1dd19412b087) Thanks [@SamTolmay](https://github.com/SamTolmay)! - Fix block styling never reaching the app. ActionSteps, EventsTimeline, DataDescriptions and SmartDescriptions each shipped their global CSS via a `style.module.css` imported only for side effects (`import "./style.module.css"`). Vite/Rollup tree-shakes such an import — the CSS-module proxy is treated as side-effect-free because its exported class map is unused — so none of the `:global(...)` rules were emitted into the client bundle (badge stacking, timeline rails, dataview value styling all silently missing). Every selector in these files was already `:global(...)`, so they were CSS modules in name only. Renamed each to a plain `style.css` and import it as a plain global stylesheet, which Vite always keeps.

  Also fix ActionSteps action items wrapping side-by-side: the per-group actions now render in a flex-column container so they stack regardless of stylesheet loading.

- [#82](https://github.com/lowdefy/modules-mongodb/pull/82) [`f1be116`](https://github.com/lowdefy/modules-mongodb/commit/f1be116224290306c358c2267bfb6c55d8d960ca) Thanks [@SamTolmay](https://github.com/SamTolmay)! - Strip leftover `:global(...)` wrappers from the block stylesheets so their rules actually apply. When `ActionSteps`, `EventsTimeline`, `DataDescriptions` and `SmartDescriptions` were converted from `style.module.css` to a plain `style.css`, the rename kept the file content byte-for-byte — including the `:global(...)` wrapper around every selector. `:global()` is a CSS Modules construct, not valid CSS; in a plain stylesheet (processed with `modules: false`) css-loader passes it through verbatim, the browser sees an unknown pseudo-class, treats the whole selector as invalid, and drops the rule. So even though the side-effect import now reaches the production bundle, every styled rule was silently a no-op (badge layout, timeline rails, dataview value/link/tag/array styling).

  Removed the `:global(...)` wrapper from each rule, leaving the inner selector. These classes (`action-steps-*`, `dataview-*`, `events-timeline-compact`) are already namespaced, so there is no module scope to escape in a plain stylesheet. No other blocks are affected: `ContactSelector` and `FileManager` ship no stylesheet, and there are no remaining `.module.css` files in the package.

- [#82](https://github.com/lowdefy/modules-mongodb/pull/82) [`e0f646a`](https://github.com/lowdefy/modules-mongodb/commit/e0f646a1900269a245c6402ad9eda497319833f4) Thanks [@SamTolmay](https://github.com/SamTolmay)! - Restore the `DataDescriptions` block.

## 0.8.1

## 0.8.0

### Minor Changes

- [#79](https://github.com/lowdefy/modules-mongodb/pull/79) [`afa3f13`](https://github.com/lowdefy/modules-mongodb/commit/afa3f1341af84c5bc7c8da5e26d0e67afef6212a) Thanks [@Saiby100](https://github.com/Saiby100)! - SmartDescriptions: render plain objects and arrays of objects instead of crashing (React error [#31](https://github.com/lowdefy/modules-mongodb/issues/31)).

  - New generic `object` field type in the registry (priority 99, after the specific object shapes): renders unknown objects as label/value rows, each value recursing through its own detected field type via a `renderNested` callback now injected into all registry renderers. Reference-style objects (`name` / `label` / `title`) display their label field only.
  - `processFields` now skips fields with `visible: false`, matching Lowdefy block semantics.
  - Empty state keeps rendering the Descriptions header (title / extra) with a muted "No data to display" item, instead of dropping the title.
  - Auto-discovery (data mode) behavior change: single unrecognized objects now render as one row of nested label/value rows instead of flattening into dotted-key rows.

## 0.7.0

## 0.6.0

## 0.5.2

## 0.5.1

## 0.5.0

## 0.4.2

## 0.4.1

## 0.4.0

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

### Patch Changes

- [#25](https://github.com/lowdefy/modules-mongodb/pull/25) [`ac1d28a`](https://github.com/lowdefy/modules-mongodb/commit/ac1d28ac694167584a788ec0edd26ee65c2b0cb4) Thanks [@Yianni99](https://github.com/Yianni99)! - Bump `@lowdefy/block-utils`, `@lowdefy/blocks-antd`, `@lowdefy/blocks-basic`, `@lowdefy/helpers`, and `@lowdefy/nunjucks` peer-dep pins from `0.0.0-experimental-20260421070726` to `0.0.0-experimental-20260429140004`.

- [#27](https://github.com/lowdefy/modules-mongodb/pull/27) [`4d3eff1`](https://github.com/lowdefy/modules-mongodb/commit/4d3eff1318b77870f680b679d1d2e0632e663bd5) Thanks [@Yianni99](https://github.com/Yianni99)! - Improve the `EventsTimeline` block and `events-timeline` component:

  - **New block properties**: `compact` (boolean, default `false`) renders smaller avatars and tighter padding, and applies an `events-timeline-compact` class on the root for additional dense styling; `contactPageUrl` (string) is a URL template for linking each user avatar and timestamp to a contact page, supporting `{id}` substitution and falling back to appending `?_id=<userId>`; `disableContactLink` (boolean, default `false`) opts out of the contact-page wrapping per call. Avatars are also wrapped in a Popover showing the user's name on hover.
  - **Component vars**: the `events-timeline` component exposes the new properties via `contact_page_url` module var and per-call `_var` overrides (`contact_page_url`, `disable_contact_link`, `compact`). All defaults are off, so existing consumers see no change.
  - **Fix: `get-events` request never fired** because the component declared the request but had no `onMount` Request action to trigger it. Added the trigger.
  - **Fix: Avatar didn't render** for events without a description — the React `EventTimelineItem` only included `<Avatar>` inside the `EventDescription` branch. Restructured so the title-only branch also renders the avatar.

- [#19](https://github.com/lowdefy/modules-mongodb/pull/19) [`46234e1`](https://github.com/lowdefy/modules-mongodb/commit/46234e1fc925c64a848a660bb7bf16629114f946) Thanks [@JohannMoller](https://github.com/JohannMoller)! - Rewrite the two linked-record sidebar tiles — contacts on company-detail and companies on contact-detail — from a broken antd-style `List` (`properties.dataSource` + `properties.renderItem`) to a plain `Html` block. Both tiles previously rendered blank; both now list the linked records with name + email / display name and link through to the record's detail page using `_module.pageId`.

  Adds an optional `{ label, value }` extension slot per tile under each module's `components` var group:

  - `components.contact_card_extra_fields` on the companies module — appends rows under each contact's name/email on the company-detail tile.
  - `components.company_card_extra_fields` on the contacts module — appends rows under each company's display name on the contact-detail tile.

  `value` must be a top-level key on the document as projected by `get_company_contacts` / `get_contact_companies`. Falsy primitives (`0`, `false`, `""`) render; only `null`/`undefined` are skipped.

  Plugin housekeeping: declare `@lowdefy/nunjucks` as a peer dependency of `@lowdefy/modules-mongodb-plugins`. The plugin's `parseNunjucks.js` imports it but the package wasn't declared anywhere — Turbopack failed to resolve it on fresh installs.

- [#29](https://github.com/lowdefy/modules-mongodb/pull/29) [`cd7e574`](https://github.com/lowdefy/modules-mongodb/commit/cd7e5749956c6d5087726f53dbbcc34d722732b4) Thanks [@SamTolmay](https://github.com/SamTolmay)! - Remove the unused `DataDescriptions` block from `@lowdefy/modules-mongodb-plugins`. The block was exported by the plugin but not referenced by any module or app in this repo; `SmartDescriptions` covers the in-repo use cases. Consumers still importing `DataDescriptions` from this plugin should switch to `SmartDescriptions` or pin to `^0.1.1`.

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

- [#31](https://github.com/lowdefy/modules-mongodb/pull/31) [`fcd328b`](https://github.com/lowdefy/modules-mongodb/commit/fcd328b031df108450147a91b87d85a508c1f008) Thanks [@Yianni99](https://github.com/Yianni99)! - Small UX fixes across modules and the EventsTimeline block:

  - `release-notes`: Empty-state fallback now triggers when `content` is null OR an empty/whitespace-only string. The previous `_if_none` only caught null, so consumers with an empty `CHANGELOG.md` saw a blank Card instead of the "No release notes available yet" message.
  - `companies` / `contacts` / `user-admin` table components: Added a conditional `overlayNoRowsTemplate` that renders "Loading…" while the `get_all_*` request is in flight and "No rows" once the request completes empty. Previously AG Grid's default "No Rows To Show" appeared during the initial load, indistinguishable from a genuinely empty result.
  - `EventsTimeline` (plugin): Avatar hover swapped from `<Popover>` to `<Tooltip>` so it matches the timestamp's TimeAgo style — same name-on-hover, lighter dark-tooltip styling.

## 0.1.1

## 0.1.0

### Minor Changes

- [#11](https://github.com/lowdefy/modules-mongodb/pull/11) [`f969cdf`](https://github.com/lowdefy/modules-mongodb/commit/f969cdf833334cdf2182b1784ad8605835788f95) Thanks [@SamTolmay](https://github.com/SamTolmay)! - Initial release.
