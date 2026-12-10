---
"@lowdefy/modules-mongodb-user-admin": minor
---

**A user-admin instance can be told which roles it offers.** Every instance offered the whole `auth.roles` catalogue, so an app with two instances for two organizations offered one organization's roles to the other's members. The new `assignable_roles` var lists the role ids an instance offers; the catalogue still supplies each label and description.

```yaml
- id: customer-user-admin
  vars:
    org_slug: customer-portal
    assignable_roles:
      - customer
```

- The invite form, the access dialog and the Members role filter offer only the listed roles.
- An id that `auth.roles` does not declare fails the build with a message naming it.
- An instance leaves the roles it does not list alone: a member who holds one does not show it on that instance, and keeps it when an administrator saves their access there.
- An instance without the var offers the whole catalogue, as before.

The new how-to "Two instances in one app" in the user-admin docs walks through the setup.
