---
"@lowdefy/modules-mongodb-plugins": patch
---

**FloatingPanel's launcher, expand and close buttons carry their names as text.** Each button keeps its `aria-label` and now also holds that name in a visually hidden span, so tests and tools that find a button by its text (Lowdefy journeys, Playwright's `hasText`) can reach the icon-only buttons. Nothing changes on screen. A launcher with a visible `label` keeps showing that label. Nothing to change in your app.
