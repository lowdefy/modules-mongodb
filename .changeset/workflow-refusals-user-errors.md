---
"@lowdefy/modules-mongodb-plugins": patch
---

**A workflow refusal reaches the caller as its own message instead of "Something went wrong."** When a caller without the verb submits an action, sends a signal the action's stage does not allow, or submits or closes a completed or cancelled workflow, the workflows connection now throws a Lowdefy `UserError`. Lowdefy 8 answered every other error from a request as a server fault: it logged a server error and showed the generic message. The refusal now shows its own message (for example "is cancelled; cannot close") and is logged as a warning. Missing workflows or actions, invalid seeds and other engine faults stay server errors. Nothing to change in your app.
