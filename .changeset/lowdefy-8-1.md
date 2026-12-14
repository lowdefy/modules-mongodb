---
"@lowdefy/modules-mongodb-user-account": major
"@lowdefy/modules-mongodb-workflows": patch
"@lowdefy/modules-mongodb-support": minor
"@lowdefy/modules-mongodb-ai-reporting": patch
"@lowdefy/modules-mongodb-plugins": major
---

**The modules need Lowdefy 8.1.1 and Node 26.** Upgrade Lowdefy to 8.1.1 or later, and run the app on Node 26, together with this release. The modules, the plugin and the demo apps are built and tested on Lowdefy 8.1.1, React 19 and Node 26.

**Lowdefy 7 apps stay on 2.x.** Keep pinning a 2.x release until the app moves to Lowdefy 8. 2.x gets security fixes only, from a 2.x branch cut when the first one is needed; new features and fixes land on 3.x.

- **Magic-link sign-in works on Lowdefy 8.** Lowdefy 8 puts the sign-in token in the link's fragment (`/magic-link#token=…`), which browsers never send, so it stays out of request logs. The user-account magic-link page now reads the token with `_url_hash`, then `_url_query`, so new links and links emailed before the upgrade both sign in. On earlier modules releases with Lowdefy 8, the page hid its Sign in button for every new link.
- **The workflows module builds on Lowdefy 8.1.** Its generated action pages carried an `id` beside `_ref`, which Lowdefy 8.1 refuses. The id was never used: each page's template sets it.
- **Support screenshots upload on Lowdefy 8.** The support form's screenshot block sent an empty second request id, which Lowdefy 8 refuses with "Request null not defined", so no screenshot was attached. It now requests only the upload policy.
- **The support module's Pelican connection can reach a local address.** Lowdefy 8 refuses requests to local and private-network addresses unless the connection allows them. Set the new `pelican_internal_address` var to `true` when `pelican_url` points at Pelican's local dev server or a test stub. It defaults to `false`, so production apps need no change.
- **The ai-reporting module declares `@lowdefy/connection-ai-gateway` 8.1.1.** It pinned 7.2.0. An app that pins the connection itself should move it to 8.1.1 too.
- `@lowdefy/modules-mongodb-plugins` peers on `@lowdefy/*` `^8.1.0`.
