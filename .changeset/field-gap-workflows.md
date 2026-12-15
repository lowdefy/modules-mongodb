---
"@lowdefy/modules-mongodb-workflows": patch
"@lowdefy/modules-mongodb-ai-reporting": patch
"@lowdefy/modules-mongodb-support": patch
"@lowdefy/modules-mongodb-walkthroughs": patch
---

**Workflow forms and the ai-reporting, support and walkthroughs forms are spaced by Lowdefy 8's field gap.** Lowdefy 8 puts `var(--lf-field-gap, 16px)` below every field with a stacked label, and these forms added their own gap on top, so fields sat up to 32px apart. The containers that hold fields now set no gap between them, so fields sit one field gap apart, and an app that changes `--lf-field-gap` changes these forms with it. A form's last field keeps its field gap, so what follows a run of fields (a comment box, buttons, a list) sits 16px further down than on Lowdefy 7.

In a workflow `form:`, every library component ends with the field gap and the form adds none between entries. A raw block or consumer-supplied field component that is an input with a stacked label gets the gap from Lowdefy. Any other raw block (an `Html`, an `Alert`, an input with an inline or hidden label) now sits flush against the next field: give it `style: { marginBottom: var(--lf-field-gap, 16px) }`. See [Raw inline blocks](https://github.com/lowdefy/modules-mongodb/blob/main/docs/workflows/reference/form-components.md#raw-inline-blocks).
