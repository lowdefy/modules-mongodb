---
"@lowdefy/modules-mongodb-activities": patch
"@lowdefy/modules-mongodb-companies": patch
"@lowdefy/modules-mongodb-contacts": patch
"@lowdefy/modules-mongodb-deals": patch
---

**CRM forms space their fields 16px apart on Lowdefy 8, and keep their Lowdefy 7 spacing around section dividers.** Lowdefy 8 adds `--lf-field-gap` (16px by default) below every labelled field, and the contacts, deals and activities forms added their own gap on top of it, so their fields sat 24px, 28px and 32px apart. They now take Lowdefy 8's gap alone, like the companies form and an app's own Lowdefy 8 forms. An app that sets `--lf-field-gap` changes these forms with it. Nothing to change in your app, unless it fills the activity form's attachments slot (below).

Section dividers and the deal people modal's role headings keep the space they had on Lowdefy 7 above and below them, so the field gap doesn't add 16px after each group of fields. Three places come within a few pixels, because the field gap above them is larger than the space they had: a companies form divider sits 16px below the field above it (8px on Lowdefy 7), the deal form's Details divider 24px (20px), and a deal people role heading 16px below the picker above it (12px). A form or modal that ends on a field keeps Lowdefy 8's field gap below that field.

Fields placed side by side in these forms, including fields an app passes into `fields.profile`, `fields.global_attributes`, `fields` on deals and `fields.attributes` on activities, keep their horizontal gap.

The activity form no longer puts a gap between the blocks of its `components.form_attachments` slot. The default slot is unchanged on screen. If your app passes its own blocks there, labelled fields get Lowdefy 8's field gap, and any other block sits flush against the next one: give it a `style: { marginBottom: 16 }` if it needs space below it.
