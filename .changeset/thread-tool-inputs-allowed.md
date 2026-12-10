---
"@lowdefy/modules-mongodb-ai-assistant": patch
---

**Chats keep saving once Lowdefy refuses `$` keys in payloads.** The Lowdefy release that closes MongoDB operator injection refuses a browser payload holding any key that starts with `$`. A chat's tool inputs can hold such keys (`{ status: { $in: [open] } }`), so `save-thread` now declares `payloadOperators: { allow: [messages] }`: the messages it stores may hold them, and `conversationId`, which it reads into its filters, is still refused with a 400. Upgrade Lowdefy to the release that carries that check together with this one; on an older Lowdefy the build warns that `payloadOperators` is an unknown key and the thread saves as before. An app that keeps threads through its own save endpoint declares the same on it.
