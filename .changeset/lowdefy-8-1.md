---
"@lowdefy/modules-mongodb-user-account": major
"@lowdefy/modules-mongodb-workflows": patch
"@lowdefy/modules-mongodb-plugins": major
---

**The modules need Lowdefy 8.1.** Upgrade Lowdefy to 8.1.0 or later together with this release.

- **Magic-link sign-in works on Lowdefy 8.** Lowdefy 8 puts the sign-in token in the link's fragment (`/magic-link#token=…`), which browsers never send, so it stays out of request logs. The user-account magic-link page now reads the token with `_url_hash`, then `_url_query`, so new links and links emailed before the upgrade both sign in. On earlier modules releases with Lowdefy 8, the page hid its Sign in button for every new link.
- **The workflows module builds on Lowdefy 8.1.** Its generated action pages carried an `id` beside `_ref`, which Lowdefy 8.1 refuses. The id was never used: each page's template sets it.
- `@lowdefy/modules-mongodb-plugins` peers on `@lowdefy/*` `^8.1.0`.
