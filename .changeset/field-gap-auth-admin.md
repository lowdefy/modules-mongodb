---
"@lowdefy/modules-mongodb-user-account": patch
"@lowdefy/modules-mongodb-user-admin": patch
"@lowdefy/modules-mongodb-organizations": patch
"@lowdefy/modules-mongodb-deals": patch
"@lowdefy/modules-mongodb-ai-reporting": patch
---

**Sign-in, account, user admin and organization forms take Lowdefy 8's field gap.** Lowdefy 8 puts `var(--lf-field-gap, 16px)` below every field with a stacked label. These forms stopped adding their own space on top of it, so their fields are evenly 16px apart, like the app's own Lowdefy 8 forms. On the sign-in, sign-up and other auth pages the last field now sits 16px above its button, the same as the space between the buttons. The invite page's Check button lines up with the email box again. An app that sets `--lf-field-gap` changes these forms with it.

The `fields.profile` and `fields.member_attributes` blocks an app passes in now sit in boxes with no gap of their own: in the onboarding page, both profile modals and the invite form. A labelled field carries its own gap and needs nothing. Give any other block there (an Html note, a Divider, a field with `label.disabled` or `label.inline`) a `style.marginBottom` of `var(--lf-field-gap, 16px)` to keep it 16px from the next block. On onboarding, a last `fields.profile` block without one sits flush against what follows.

**Seven buttons look as they did on Lowdefy 7.** On antd 6.7.0 a button with a `variant` and no `color` draws that variant, where antd 6.6.5 drew the default outlined button. The report sheet's move up and move down, the deal files upload, the organization switcher, the authenticator modal's Back, the passkey rename and the invite page's "Use a different email" now set `color: default` and `variant: outlined`.
