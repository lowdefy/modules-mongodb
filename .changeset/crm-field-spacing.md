---
"@lowdefy/modules-mongodb-activities": patch
"@lowdefy/modules-mongodb-contacts": patch
"@lowdefy/modules-mongodb-deals": patch
---

**CRM forms space their fields 16px apart on Lowdefy 8.** Lowdefy 8 adds `--lf-field-gap` (16px by default) below every labelled field, and the contacts, deals and activities forms added their own gap on top of it, so their fields sat 24px, 28px and 32px apart. They now take Lowdefy 8's gap alone, like the companies form and an app's own Lowdefy 8 forms. An app that sets `--lf-field-gap` changes these forms with it. Nothing to change in your app, unless it fills the activity form's attachments slot (below).

Fields placed side by side in these forms, including fields an app passes into `fields.profile`, `fields.global_attributes`, `fields` on deals and `fields.attributes` on activities, keep their horizontal gap.

The activity form no longer puts a gap between the blocks of its `components.form_attachments` slot. The default slot is unchanged on screen. If your app passes its own blocks there, labelled fields get Lowdefy 8's field gap, and any other block sits flush against the next one: give it a `style: { marginBottom: 16 }` if it needs space below it.
