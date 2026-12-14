---
"@lowdefy/modules-mongodb-user-account": minor
---

**A contact created at sign-up can take the login's id.** The sign-up hook gives a person with no contact a new one under a fresh UUID, linked to the login by `user_id`. An app whose records name a person by one id, the same for the login and the contact, got a contact its own records did not point to. With the new `contact_id_from_user: true` on the user-account entry, a contact the hook inserts takes the login's id as its `_id`.

```yaml
- id: user-account
  vars:
    contact_id_from_user: true
```

Off by default, and nothing changes while it is off. A contact that already exists for the email keeps its id, and so do contacts made by an invitation or a contacts page. Use it only where a person has one contact: under the `tenant` organizations policy a person gets a contact per organization, and a second insert under the same id fails their sign-in.
