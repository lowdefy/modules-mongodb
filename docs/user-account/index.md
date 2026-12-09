---
title: User Account
module: user-account
type: index
concepts:
  [
    auth-pages,
    account-workspace,
    auth-methods,
    write-pathways,
    onboarding,
    magic-link,
    magic-link-landing,
    email-otp,
    passwordless,
    two-factor-required,
    two_factor_enrolled,
    mcp-tokens,
  ]
---

# User Account

The **self-service auth surface for one app**, rebuilt on the BetterAuth-based
auth engine. One package, two page families:

- **Public auth pages** — login, signup, forgot / reset password, verify email,
  magic-link landing, two-factor challenge, accept invitation, logout. This module **is** the app's
  auth-pages module: the build points `auth.authPages.*` at these pages.
- **The signed-in account workspace** — a single `view` page with section-scoped
  tiles (profile, security, sessions), plus a chrome-less `onboarding` page for
  first-login profile completion.

It is the end-user counterpart to [`user-admin`](../user-admin/index.md) (the
operator console). Both run against the same `contact` / `user` / `member` /
`session` record model, under either organizations policy: `pinned` (one
organization, org = app) or `tenant` (the caller's active organization).

## What it does

- **Login** (`login` page) — renders whichever sign-in methods the deployment
  enables (email + password, magic link, OAuth buttons, passkey), read live from
  the app's auth config via `_build.authConfig` — **not** a module var. OAuth
  button label/icon/order come from the `providers` var. Magic-link adds an email
  → "send me a link" send that flips to a `link-sent` "check your email" state
  (it returns no session, so it never navigates inline). Also serves the
  `authPages.error` role: OAuth / magic-link failures redirect here and render as
  a login-page error state (an expired link as a retryable `INVALID_TOKEN`
  notice). A 2FA-enrolled sign-in routes to the `two-factor` page. See
  [Auth methods](concepts/auth-methods.md). An app with a sign-in page of its
  own points `auth.authPages.signIn` (and `signUp`, `error`) at it, the app
  winning per role, and sets the `sign_in_page_id` var to that page's id so the
  module's own links back to sign-in (accept, logout, magic-link, verify email,
  password reset, two-factor) go there too.
- **Signup** (`signup` page) — built only when `emailAndPassword.enabled`; it
  ships unconditionally under `invite-only` (admission is engine policy, not the
  page's) and with `requireEmailVerification` shows the check-your-email state. It
  captures **email and password only** — the account is created without a name and
  `onboarding` is where the profile (including the name) is captured. In
  a **passwordless** deployment (password off, magic-link on) there is **no
  `/signup` route** — sign-up collapses into the login page's one email → link
  action, and the app must set `auth.authPages.signUp: login`. See
  [Passwordless-primary](concepts/auth-methods.md#passwordless-primary-sign-up-collapses-into-sign-in).
- **Password + verification flows** — `forgot-password`, `reset-password`, and
  `verify-email` (one page, two renders: the post-signup "check your email"
  prompt and the emailed-link landing). Every verification email the module
  sends (signup, its resend, the login wall's resend and verify-email's own)
  carries the page's inbound `?callbackUrl=`, and the landing's **Continue to
  sign in** passes it to login. An invitee who registers from the accept page
  therefore returns to it after verifying and signing in.
- **Magic-link landing** (`magic-link` page) — the `authPages.magicLink` target.
  The emailed sign-in link opens here and verifies on a button click, so a
  corporate mail scanner prefetching the link cannot consume its single-use
  token. With `auth.emailOTP.enabled` the same email also carries a code, and the
  "check your email" render takes it. See
  [Auth methods](concepts/auth-methods.md#the-link-lands-on-a-page-not-the-verify-endpoint).
- **Accept invitation** (`accept` page) — public, takes `?invitationId=…`, serves
  the `authPages.acceptInvitation` role so the invitation email's accept link
  targets it. Ensures a session, then fires one `AcceptInvitation` client action
  and logs the join through the `log-member-joined` endpoint: one
  `org-member-joined` event per accepted invitation, saved in the invitation's
  organization (not the caller's active one), naming the person joining and who
  invited them. A retry that finds the invitation already accepted, and a reload
  that shows "already a member", log it too, and the event is still saved once.
  A failed log never stops the person entering the app. Entering the app is a
  full page load to home, so the menus and home page reflect the new membership.
  Its sign-in / create-account buttons carry the invited address on to the
  `login` / `signup` page as `?email=…`, where the email field is **prefilled and
  locked** — the invitation is only accepted for a session on that address, so
  under `policy: tenant` registering a different one would hand that user their
  own organization and leave the invitation unusable.
- **Account workspace** (`view` page) — one page, section-scoped edits:
  **Profile** (contact fields), **Security** (email + verification, change
  password, 2FA, passkeys, linked accounts — read-only), **Sessions** (active
  sessions + sign-out-others), and **Access tokens** when `mcp_tokens` is on
  (see [below](#access-tokens)). Each tile writes through its own pathway. See
  [Write pathways](concepts/write-pathways.md).
- **Onboarding** (`onboarding` page) — chrome-less first-login profile
  completion; on save it sets `profile.profile_created: true`, the marker the
  app router reads to stop routing the user here.
- **Two-factor enrolment** (`two-factor-enrol` page) — the module's contributed
  `authPages.twoFactorEnrol` target. When the deployment sets
  `auth.twoFactor.required`, a signed-in caller who has not yet enrolled a
  qualifying factor (TOTP or passkey) is redirected here on their next
  request. Unlike every other auth page in this module, it is **protected**,
  not public. See [Auth methods](concepts/auth-methods.md#required-enrolment-authtwofactorrequired).
- **Logout** (`logout` page) — signs out and offers a sign-in link.

## Dependencies

| Module                       | Why                                             |
| ---------------------------- | ----------------------------------------------- |
| [layout](../layout/index.md) | Page wrapper, auth-page shell, profile dropdown |
| [events](../events/index.md) | Audit logging and `change_stamp`                |

`notifications` is **not** a dependency. Every auth email (verification,
password-reset, magic-link, and the invitation sent by `user-admin`'s
`InviteMember`) dispatches through the platform's `auth.email` connection and
renders from the deployment's email theme — there is no module-shipped email
endpoint. An app that wants bespoke copy points `auth.email.templates.{flow}` at
one of its own `notifications:` entries — an app-level `auth:` override, not a
module dependency.

## Method enablement comes from the auth config

**Which** sign-in methods exist is the app's `auth:` config's call, read live via
`_build.authConfig` (`emailAndPassword.enabled`, `magicLink.enabled`,
`passkey.enabled`, `twoFactor.enabled`, and `providers` as `[{ id, type }]`).
There are **no `methods` / `two_factor` / `passkeys` mirror vars** — restating
`auth:` facts as vars is exactly the drift `_build.authConfig` exists to prevent.

The one thing the module owns is **OAuth display metadata** — label, icon, order
— which the auth config's provider projection deliberately omits. The `providers`
var supplies it, keyed by provider id; a configured provider with no metadata
entry falls back to its id. See [Auth methods](concepts/auth-methods.md).

## Write pathways

The person splits across app-owned contact data and auth-owned records, so writes
split by what they touch:

| Concern                              | Record                      | Write pathway                                                                                                              |
| ------------------------------------ | --------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Profile fields                       | `contact` (`user-contacts`) | `update-profile` API on the shared `write-profile` fragment — change-stamped contact write + `UpdateUserProfile` re-denorm |
| Login identity (password, 2FA, keys) | `user` + plugin collections | BetterAuth client actions against `/api/auth/*` (caller's own session)                                                     |
| Own sessions                         | `session` (`user-sessions`) | Native read for display; `RevokeOtherSessions` client action                                                               |
| Own member tokens (`mcp_tokens`)     | `user-mcp-tokens`           | Native read for display; `create-mcp-token` / `revoke-mcp-token` APIs (`CreateMcpToken` / `RevokeMcpToken` steps)          |
| Roles, attributes                    | `member` / `user`           | **Not self-service** — admin steps via [`user-admin`](../user-admin/index.md)                                              |

Reads stay native — the workspace aggregates over `users`, `user-sessions`,
`user-accounts`, `user-passkeys`, joined to `user-contacts` on `user_id` within the
caller's organization, all filtered to the caller. See
[Write pathways](concepts/write-pathways.md) for the profile → `_user`
denormalization and the shared fragments.

## The contact carries the link to its auth user

A contact holds `user_id`; the auth user holds no contact id. A contact row is
per-organization while the auth `user` is global, so a person holds one contact per
organization and the link belongs on the side that is already per-organization —
and on the row these modules own and can write at any moment. Every flow needing
the caller's own contact matches `{ organization_id, user_id }` through the shared
`resolve-own-contact` fragment.

The address is the **claim key**, used once. A contact minted by an invite exists
before its person has an auth user, so it is born unlinked; the first time that
person's own contact is resolved, the claim links it by matching the address they
have proved they own. Reads tolerate the address while a contact is still
unclaimed — that window is the invitee's first visit, so their invite-captured
profile still prefills. Both halves rely on the
[required indexes](reference/indexes.md).

## Every user has a contact by first verified session

The module ships a **merge-on-signup hook** (`ensure-contact-on-signup`) bound at
`session.create.after`: it matches an existing `user-contacts` record for the
verified email in the session's organization, or mints a bare one when none
matches. So the workspace and onboarding pages never handle a missing contact.
Match and write run through the shared `ensure-contact` fragment (an upsert on
`{ organization_id, lowercase_email }`) — the same fragment the invite flows use,
so the two can't mint duplicate contacts for one email in one organization. The
hook knows the session's user, so a contact minted here is born linked. It fires on
every login and is idempotent: a login whose contact already exists writes nothing
and leaves the change stamp alone.

### One id per person

A minted contact gets a new UUID as its `_id` and points at the login through
`user_id`. An app whose records and background jobs name a person by a single id,
the same value for the login and the contact, sets `contact_id_from_user: true`.
A contact the hook inserts then takes the login's id as its `_id`, and its
`user_id` holds the same value.

- Only the hook's insert changes. A contact that already exists for the verified
  email keeps its own id, and so do contacts made by an invitation or a contacts
  page.
- Use it only where a person has one contact. Under the `tenant` organizations
  policy a person gets a contact in each organization they sign in to, and a
  second insert under the same `_id` fails, which fails that sign-in. The same
  happens when a login's email no longer matches the email on its contact.

## Access tokens

With `mcp_tokens: true` the account page gets an **Access tokens** tile beside
Active sessions, where a signed-in member manages their own MCP **member
tokens**: the long-lived bearer a script sends to the app's `/api/mcp` route to
be served as that member (see Lowdefy's MCP docs, "Tokens for scripts").

- **Needs the app's MCP authorization server** — `auth.oauthProvider` in the
  app's `auth:` config. Without it the token collection does not exist and
  creating a token is refused at runtime. The build does not check this.
- **List** — the caller's own tokens in their **active organization**, newest
  first: name, `start` (the first 12 characters), created, expires ("never" for
  a token with no expiry) and last used. The stored hash is never read into the
  page.
- **Create token** — a name (up to 64 characters) and an expiry of 30 days, 90 days (the default), a
  year or none, through the `create-mcp-token` endpoint (`CreateMcpToken`). The
  token is shown **once**, with a copy button; it lives only in page state, and
  closing the dialog or reloading the page discards it for good. Only a person
  signed in with a session can create one.
- **Switch off** — a per-row button with a confirm, through the
  `revoke-mcp-token` endpoint (`RevokeMcpToken`). The token is refused on its
  next call.
- **Audit** — each create and switch-off logs an event through the `events`
  dependency's `new-event` endpoint, in the active organization:
  `org-mcp-token-created` / `org-mcp-token-revoked`, with metadata
  `{ actor_user_id, subject_user_id, member_id, token_name, token_start }`
  (actor and subject are both the caller). The token itself is never logged.
  A create whose event fails to save still returns the token, and the server
  logs a warning naming the token's id.
  Titles default from `defaults/event_display.yaml` and are overridable through
  `event_display`; templates receive `user` (`{ id, name, email }`) and `token`
  (`{ name, start }`). Give the two types a badge in the events module's
  `event_types`.

With `mcp_tokens` false (the default) the tile, its request, the two endpoints
and the `user-mcp-tokens` connection are left out of the build. The module does
not depend on the `organizations` module for any of this.

## Prerequisites

- The app runs the BetterAuth-based auth engine with a **pinned** org policy and
  an authored `auth:` config (method gates, `providers`, `auth.email`).
- The [required indexes](reference/indexes.md) exist on `user-contacts`, and on
  `user-two-factors` where two-factor auth is enabled.
- **Same-database co-location** — the adapter database, the `user-contacts`
  connection, and the module's read connections must resolve to one MongoDB
  database (the workspace's `$lookup` joins cannot cross databases). See
  [`user-admin` → Same-database co-location](../user-admin/concepts/co-location.md).

## Quickstart

```yaml
# lowdefy.yaml
modules:
  - id: user-account
    source: "github:lowdefy/modules-mongodb/modules/user-account@v2.1.1"
    vars:
      fields:
        show_honorific: true
        profile:
          _ref: modules/shared/profile/fields.yaml
      providers: # display metadata layered over _build.authConfig.providers
        - id: google
          label: Google
          icon: Search
```

There is **no `app_name` var** (per-app scoping by the old `apps.{app}` map is
gone) and **no method mirror vars** (`_build.authConfig` is the source). Drop the
`profile-default` menu into your app's `id: profile` menu for a zero-config
dropdown:

```yaml
# apps/{app}/menus.yaml
- id: profile
  links:
    _ref:
      module: user-account
      menu: profile-default
```

See `apps/demo/modules/user-account/vars.yaml` for a worked example, and the
[migration guide](how-to/migration.md) if upgrading from the v0.x surface. The
auth pages render through the `layout` module's auth-page shell — configure its
appearance on the `layout` module entry.

## Reference

- [Vars](reference/vars.md) — all module vars with types, defaults, and descriptions
- [Indexes](reference/indexes.md) — the host-app index requirements
- [Auth methods](concepts/auth-methods.md) — method enablement, the `providers` var, error handling, 2FA routing
- [Write pathways](concepts/write-pathways.md) — the record split, shared fragments, profile → `_user`
- [Migrating from v0.x](how-to/migration.md) — page/var renames and removals, dropped deps

## Shared idioms

- [Event display](../shared/event-display.md) — Nunjucks title templates (flat, non-app-keyed for this module)
- [Slots](../shared/slots.md) — `fields`, `components`, `request_stages` extension points
- [Change stamps](../shared/change-stamps.md) — audit metadata stamped on writes
- [Avatar colors](../shared/avatar-colors.md) — gradient pairs for avatar backgrounds
- [Secrets](../shared/secrets.md) — `MONGODB_URI` and other connection secrets
