# Lowdefy modules — MongoDB

A set of reusable [Lowdefy](https://lowdefy.com) modules backed by MongoDB — authentication, user admin, contacts, companies, file attachments, audit events, notifications, and more.

> **Requires Lowdefy 8.1.1 or later and Node 26.** Pin module sources to a release tag. Apps on Lowdefy 7 stay on 2.x.

Full documentation: [`docs/`](docs/index.md)

## Quick start

Declare the app's `slug` on the root of your `lowdefy.yaml`, then add modules to the `modules` array, pinning each to a tagged release:

```yaml
name: My App
slug: my-app # kebab-case; modules scope themselves to it via `_build.app: slug`

modules:
  - id: events
    source: "github:lowdefy/modules-mongodb/modules/events@v2.1.1"

  - id: layout
    source: "github:lowdefy/modules-mongodb/modules/layout@v2.1.1"

  - id: user-account
    source: "github:lowdefy/modules-mongodb/modules/user-account@v2.1.1"

  - id: notifications
    source: "github:lowdefy/modules-mongodb/modules/notifications@v2.1.1"
```

The slug is declared once and read by every module that scopes data per app — there is no per-module app-name var. Where a value needs it explicitly, use the operator; the audit stamp's app attribution is the common case (the stored field stays named `app_name`, its value is the slug):

```yaml
- id: events
  source: "github:lowdefy/modules-mongodb/modules/events@v2.1.1"
  vars:
    change_stamp:
      timestamp:
        _date: now
      user:
        name:
          _user: profile.name
        id:
          _user: id
      app_name:
        _build.app: slug
```

The minimum set for an authenticated app is `layout` + `events` + `user-account` + `notifications`. See [`docs/index.md`](docs/index.md) for the full module list, dependency graph, and "what to use when" guide, and [`docs/shared/app-name.md`](docs/shared/app-name.md) for how the slug scopes stored data.

## Documentation

See [`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md) for the docs front-matter and authoring schema. Release notes live in [`CHANGELOG.md`](CHANGELOG.md).
