---
"@lowdefy/modules-mongodb-user-admin": minor
---

**Suspend access now covers one organization, not every app.** Suspend used to ban the person's login, which locked them out of every app that shares the auth database. It now suspends their membership of the organization the instance administers (`org_slug`): they lose that app only, and keep their roles there for when they are reinstated. Reinstate access lifts the suspension. Both stay behind the `suspension` var, and the `user-suspended` and `user-reinstated` audit events keep their names.

What changes for an app that upgrades:

- **Suspend and Reinstate** run Lowdefy's `SuspendMember` and `UnsuspendMember` on the member row, stored as `suspended: true` on `user-members`. A row suspended outside the module, by a data migration for example, shows as Suspended and is reinstated from the view page like any other. The `suspend` and `reinstate` endpoints now take `member_id` in place of `user_id`.
- **An owner cannot be suspended.** Lowdefy refuses it, so the dialog says another owner has to change their organization role first.
- **A banned login is its own status, Banned.** People your app suspended before this release have a banned login: they now show as Banned, and the view page offers **Lift ban** for them. The members list filters on Active, Suspended and Banned.
- **Banning a login is a separate action, off by default.** If your app relied on Suspend to lock a person out of every app, set `ban: true` on the user-admin entry. That adds **Ban login** to the view page, with the dialog that lists the person's other apps. Lift ban needs no var: it shows wherever a banned login does, while `suspension` is on. Ban and lift write new `user-banned` and `user-unbanned` audit events.

```yaml
- id: user-admin
  vars:
    org_slug: my-app
    ban: true
```

If your app lists user-admin's endpoints one by one under `auth.api.roles`, add `ban` and `unban` to that list.
