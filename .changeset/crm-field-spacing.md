---
"@lowdefy/modules-mongodb-activities": patch
"@lowdefy/modules-mongodb-contacts": patch
"@lowdefy/modules-mongodb-deals": patch
---

**CRM forms space their fields 16px apart on Lowdefy 8.** Lowdefy 8 adds `--lf-field-gap` (16px by default) below every labelled field, and the contacts, deals and activities forms added their own gap on top of it, so their fields sat 24px, 28px and 32px apart. They now take Lowdefy 8's gap alone, like the companies form and an app's own Lowdefy 8 forms. An app that sets `--lf-field-gap` changes these forms with it. Nothing to change in your app.

Fields placed side by side in these forms, including fields an app passes into `fields.profile`, `fields.global_attributes`, `fields` on deals and `fields.attributes` on activities, keep their horizontal gap.
