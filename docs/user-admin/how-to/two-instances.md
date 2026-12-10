---
title: Two instances in one app
module: user-admin
type: how-to
concepts: [org-slug, assignable-roles, roles, two-instances]
---

# Administer two organizations from one app

One `user-admin` instance administers one organization. An app that administers
a second organization, such as a staff app that also manages the users of a
customer portal, installs the module twice with a different `org_slug` on each
entry. The portal's roles are not the staff app's, so each entry also says which
roles it offers.

## 1. Declare every role in the catalogue

`auth.roles` stays the one place a role is declared, with its label and
description. Declare both organizations' roles there:

```yaml
auth:
  roles:
    - id: user-admin
      label: User Admin
    - id: manager
      label: Manager
    - id: customer-user-admin
      label: Customer User Admin
    - id: customer
      label: Customer
      description: Signs in to the customer portal.
```

## 2. Install the module twice

```yaml
modules:
  - id: user-admin
    source: "github:lowdefy/modules-mongodb/modules/user-admin@<version>"
    vars:
      org_slug: staff
      assignable_roles:
        - user-admin
        - customer-user-admin
        - manager

  - id: customer-user-admin
    source: "github:lowdefy/modules-mongodb/modules/user-admin@<version>"
    vars:
      org_slug: customer-portal
      app_title: Customer
      assignable_roles:
        - customer
```

Each entry's pages and endpoints are scoped by its `id`
(`/user-admin/all`, `/customer-user-admin/all`).

`assignable_roles` lists role ids from `auth.roles`. The invite form, the access
dialog and the Members role filter of that entry offer only those roles, with
the catalogue's labels and descriptions. An id that `auth.roles` does not
declare fails the build with a message naming it. An entry without the var
offers the whole catalogue.

## 3. Gate each entry

Gate each entry's pages and endpoints on its own role, so an administrator of
one organization cannot reach the other's:

```yaml
auth:
  pages:
    roles:
      user-admin:
        - user-admin/**
      customer-user-admin:
        - customer-user-admin/**
  api:
    roles:
      user-admin:
        - user-admin/**
      customer-user-admin:
        - customer-user-admin/**
```

## Roles an entry does not list

An entry leaves a role it does not list alone. A member who holds one, because
another entry or a migration set it, does not show it on that entry's Members
list or view page, and keeps it when an administrator saves their access there:
`update-access` writes the listed roles from the form and keeps the unlisted
ones as stored. The entry cannot add an unlisted role either: `update-access`,
`invite` and `resend-invitation` drop one from what they are sent, a resend
keeps the unlisted roles the invitation already carries, and the Excel export
leaves them out.

A role a member holds that `auth.roles` no longer declares is different: it
shows flagged "no longer configured" on every entry, and can be removed.

## The second organization must exist

The module does not create an organization. The app whose
`auth.organizations.org` names the slug creates it at startup, so the second
entry reads empty, and its invite fails, until that app has started against the
same database. See `org_slug` in the [vars reference](../reference/vars.md).

Suspend access on either entry covers that entry's organization only. See
[the access lifecycle](../index.md#the-access-lifecycle).
