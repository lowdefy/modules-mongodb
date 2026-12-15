---
"@lowdefy/modules-mongodb-workflows": patch
"@lowdefy/modules-mongodb-ai-reporting": patch
"@lowdefy/modules-mongodb-support": patch
"@lowdefy/modules-mongodb-walkthroughs": patch
---

**Workflow forms and the ai-reporting, support and walkthroughs forms are spaced by Lowdefy 8's field gap.** Lowdefy 8 puts `var(--lf-field-gap, 16px)` below every field with a stacked label, and these forms added their own gap on top, so fields sat up to 32px apart. The containers that hold fields now set no gap between them, so fields sit one field gap apart, and an app that changes `--lf-field-gap` changes these forms with it. The block right after a form's fields (a workflow form's comment box, the walkthrough editor's toolbar, the support form's screenshot button) shares their box and sits one field gap below the last field, as on Lowdefy 7. Where nothing follows inside the same container, the last field's gap stays at its bottom: a workflow action card, a `section` card or a list item that ends on a field is 16px taller than on Lowdefy 7.

In a workflow `form:`, every library component ends with the field gap and the form adds none between entries. A raw block or consumer-supplied field component that is an input with a stacked label gets the gap from Lowdefy. Any other raw block (an `Html`, an `Alert`, an input with an inline or hidden label) now sits flush against the next field: give it `style: { marginBottom: var(--lf-field-gap, 16px) }`. See [Raw inline blocks](https://github.com/lowdefy/modules-mongodb/blob/main/docs/workflows/reference/form-components.md#raw-inline-blocks).
