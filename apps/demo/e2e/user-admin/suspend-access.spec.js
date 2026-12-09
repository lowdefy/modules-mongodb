import { test, expect } from "../fixtures.js";

// Suspend access and Reinstate access act on the member row of the organization
// the instance administers; Ban login and Lift ban act on the login. The demo's
// `user-admin` entry (organization `demo`) sets `ban: true`, and
// `customer-user-admin` (organization `customer-portal`) leaves it off, so the
// same target is read through both.
//
// SuspendMember, UnsuspendMember, BanUser and UnbanUser are auth actions, which
// the e2e server does not run. These specs cover what the module owns: the
// status each stored flag gives, which buttons and copy the view page offers,
// the payload each confirm sends, and the rejection the vars put first.

const TARGET_ID = "e2e-suspend-target";
const DEMO_MEMBER_ID = "e2e-suspend-member-demo";
const CUSTOMER_MEMBER_ID = "e2e-suspend-member-customer";

const ADMIN = {
  id: "e2e-suspend-admin",
  name: "Suspend Admin",
  email: "suspend-admin@example.com",
  roles: ["user-admin", "customer-user-admin"],
  profile: { name: "Suspend Admin" },
};

function blockLocator(page, id) {
  return page.locator(`#bl-${id}, #${id}`);
}

// One membership per administered organization. `demo` and `customer` are
// merged onto the two member rows; `user` onto the login.
async function seedTarget(mdb, { user = {}, demo = {}, customer = {} } = {}) {
  await mdb.seed("users", [
    {
      _id: TARGET_ID,
      name: "Suspend Target",
      email: "suspend-target@example.com",
      email_verified: true,
      ...user,
    },
  ]);
  await mdb.seed("user-members", [
    {
      _id: DEMO_MEMBER_ID,
      user_id: TARGET_ID,
      organization_id: "demo",
      role: "member",
      app_roles: ["user"],
      created_at: new Date(),
      ...demo,
    },
    {
      _id: CUSTOMER_MEMBER_ID,
      user_id: TARGET_ID,
      organization_id: "customer-portal",
      role: "member",
      app_roles: ["user"],
      created_at: new Date(),
      ...customer,
    },
  ]);
}

async function openView(ldf, entryId) {
  await ldf.goto(`/${entryId}/view?user_id=${TARGET_ID}`);
  await ldf.request("get_user_detail").expect.toFinish();
  await ldf.block("revoke_btn").expect.visible();
}

// Stands in for an endpoint: records the payload it was called with, applies
// the write the auth step would make, and answers success.
async function stubEndpoint(page, path, write) {
  const call = { payload: null };
  await page.route(`**/api/endpoints/${path}`, async (route) => {
    call.payload = JSON.parse(route.request().postData()).payload;
    await write();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, response: { success: true } }),
    });
  });
  return call;
}

test.describe("user-admin suspend access", () => {
  test.beforeEach(async ({ ldf }) => {
    await ldf.user(ADMIN);
  });

  test("an active member is offered Suspend access, and Ban login where ban is on", async ({
    ldf,
    mdb,
    page,
  }) => {
    await seedTarget(mdb);
    await openView(ldf, "user-admin");

    await expect(blockLocator(page, "title-status-pill").first()).toHaveText(
      "Active",
    );
    await ldf.block("suspend_btn").expect.visible();
    await ldf.block("ban_btn").expect.visible();
    await expect(blockLocator(page, "reinstate_btn").first()).toBeHidden();
    await expect(blockLocator(page, "unban_btn").first()).toBeHidden();
  });

  test("Ban login is left out where the ban var is off", async ({
    ldf,
    mdb,
    page,
  }) => {
    await seedTarget(mdb);
    await openView(ldf, "customer-user-admin");

    await ldf.block("suspend_btn").expect.visible();
    for (const id of ["ban_tooltip", "ban_btn", "modal_ban"]) {
      await expect(blockLocator(page, id)).toHaveCount(0);
    }
  });

  test("confirming Suspend sends the member row of this organization", async ({
    ldf,
    mdb,
    page,
  }) => {
    await seedTarget(mdb);
    const call = await stubEndpoint(page, "user-admin/suspend", () =>
      mdb
        .collection("user-members")
        .updateOne({ _id: DEMO_MEMBER_ID }, { $set: { suspended: true } }),
    );
    await openView(ldf, "user-admin");

    await ldf.block("suspend_btn").do.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Suspend Suspend Target?");
    await expect(dialog).toContainText("this app only");
    await expect(dialog).toContainText("keep their roles");
    await dialog.getByRole("button", { name: "Suspend access" }).click();

    await expect(page.getByText("Access suspended.")).toBeVisible();
    expect(call.payload).toMatchObject({
      member_id: DEMO_MEMBER_ID,
      user_id: TARGET_ID,
      target_name: "Suspend Target",
      target_email: "suspend-target@example.com",
    });
    await expect(blockLocator(page, "title-status-pill").first()).toHaveText(
      "Suspended",
    );
    await ldf.block("reinstate_btn").expect.visible();
    await expect(blockLocator(page, "suspend_btn").first()).toBeHidden();
  });

  test("a membership suspended outside the module shows Suspended and is reinstated from the view page", async ({
    ldf,
    mdb,
    page,
  }) => {
    await seedTarget(mdb, { demo: { suspended: true } });
    const call = await stubEndpoint(page, "user-admin/reinstate", () =>
      mdb
        .collection("user-members")
        .updateOne({ _id: DEMO_MEMBER_ID }, { $set: { suspended: false } }),
    );
    await openView(ldf, "user-admin");

    const pill = blockLocator(page, "title-status-pill").first();
    await expect(pill).toHaveText("Suspended");
    await ldf.block("reinstate_btn").expect.visible();
    await expect(blockLocator(page, "suspend_btn").first()).toBeHidden();

    await ldf.block("reinstate_btn").do.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Reinstate Suspend Target?");
    await expect(dialog).toContainText("this app");
    await dialog.getByRole("button", { name: "Reinstate access" }).click();

    await expect(page.getByText("Access reinstated.")).toBeVisible();
    expect(call.payload).toMatchObject({
      member_id: DEMO_MEMBER_ID,
      user_id: TARGET_ID,
    });
    await expect(pill).toHaveText("Active");
    await ldf.block("suspend_btn").expect.visible();
  });

  test("a suspension in one organization leaves the other instance's status unchanged", async ({
    ldf,
    mdb,
    page,
  }) => {
    await seedTarget(mdb, { customer: { suspended: true } });

    await openView(ldf, "customer-user-admin");
    await expect(blockLocator(page, "title-status-pill").first()).toHaveText(
      "Suspended",
    );
    await ldf.block("reinstate_btn").expect.visible();

    await openView(ldf, "user-admin");
    await expect(blockLocator(page, "title-status-pill").first()).toHaveText(
      "Active",
    );
    await ldf.block("suspend_btn").expect.visible();
    await expect(blockLocator(page, "reinstate_btn").first()).toBeHidden();
  });

  test("an owner's Suspend dialog says to change their organization role and cannot be confirmed", async ({
    ldf,
    mdb,
    page,
  }) => {
    await seedTarget(mdb, { demo: { role: "owner" } });
    await openView(ldf, "user-admin");

    await ldf.block("suspend_btn").do.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("an owner cannot be suspended");
    await expect(dialog).toContainText(
      "Change their organization role to admin or member first",
    );
    await expect(
      dialog.getByRole("button", { name: "Suspend access" }),
    ).toBeDisabled();
  });

  test("a banned login shows Banned, never Active, and Lift ban is offered where ban is off", async ({
    ldf,
    mdb,
    page,
  }) => {
    await seedTarget(mdb, { user: { banned: true } });
    const call = await stubEndpoint(page, "customer-user-admin/unban", () =>
      mdb
        .collection("users")
        .updateOne({ _id: TARGET_ID }, { $set: { banned: false } }),
    );
    await openView(ldf, "customer-user-admin");

    const pill = blockLocator(page, "title-status-pill").first();
    await expect(pill).toHaveText("Banned");
    await ldf.block("unban_btn").expect.visible();

    await ldf.block("unban_btn").do.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("every app they belong to");
    await dialog.getByRole("button", { name: "Lift ban" }).click();

    await expect(page.getByText("Ban lifted.")).toBeVisible();
    expect(call.payload).toMatchObject({ user_id: TARGET_ID });
    await expect(pill).toHaveText("Active");
    await expect(blockLocator(page, "unban_btn").first()).toBeHidden();
  });

  test("the members list gives each stored flag its own status", async ({
    ldf,
    mdb,
    page,
  }) => {
    await seedTarget(mdb, { demo: { suspended: true } });
    // Inserted, not seeded: a second seed of a collection replaces the first.
    await mdb.collection("users").insertOne({
      _id: "e2e-suspend-banned",
      name: "Banned Person",
      email: "banned-person@example.com",
      email_verified: true,
      banned: true,
    });
    await mdb.collection("user-members").insertOne({
      _id: "e2e-suspend-banned-member",
      user_id: "e2e-suspend-banned",
      organization_id: "demo",
      role: "member",
      app_roles: ["user"],
      created_at: new Date(),
    });
    await ldf.goto("/user-admin/all");
    await ldf.request("get_all_members").expect.toFinish();

    const suspendedRow = page.getByRole("row", { name: /Suspend Target/ });
    await expect(suspendedRow).toContainText("Suspended");
    const bannedRow = page.getByRole("row", { name: /Banned Person/ });
    await expect(bannedRow).toContainText("Banned");
    await expect(bannedRow).not.toContainText("Active");
  });

  test("ban rejects and bans nobody where the ban var is off", async ({
    mdb,
    page,
  }) => {
    await seedTarget(mdb);
    const raw = await page.request.post(
      "/api/endpoints/customer-user-admin/ban",
      { data: { payload: { user_id: TARGET_ID } } },
    );
    const body = await raw.json();

    expect(body.success).toBe(false);
    expect(body.status).toBe("reject");
    expect(JSON.stringify(body.error)).toContain('\\"ban\\" var');
    const user = await mdb.collection("users").findOne({ _id: TARGET_ID });
    expect(user.banned).not.toBe(true);
  });
});
