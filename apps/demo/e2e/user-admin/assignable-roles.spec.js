import { test, expect } from "../fixtures.js";

// The demo's two user-admin entries each set `assignable_roles`: `user-admin`
// lists the staff roles and `customer-user-admin` lists `customer` only. Both
// read labels from the one `auth.roles` catalogue.
//
// update-access runs auth actions, which the e2e server does not run, so the
// kept role is checked where the module decides it: the member row an entry
// reads, and the payload its Save sends.

const TARGET_ID = "e2e-roles-target";
const CUSTOMER_MEMBER_ID = "e2e-roles-member-customer";

const ADMIN = {
  id: "e2e-roles-admin",
  name: "Roles Admin",
  email: "roles-admin@example.com",
  roles: ["user-admin", "customer-user-admin"],
  profile: { name: "Roles Admin" },
};

async function seedTarget(mdb) {
  await mdb.seed("users", [
    {
      _id: TARGET_ID,
      name: "Roles Target",
      email: "roles-target@example.com",
      email_verified: true,
    },
  ]);
  await mdb.seed("user-members", [
    {
      _id: "e2e-roles-member-demo",
      user_id: TARGET_ID,
      organization_id: "demo",
      role: "member",
      app_roles: ["manager"],
      created_at: new Date(),
    },
    // Holds `manager`, a catalogue role the customer entry does not list.
    {
      _id: CUSTOMER_MEMBER_ID,
      user_id: TARGET_ID,
      organization_id: "customer-portal",
      role: "member",
      app_roles: ["customer", "manager"],
      created_at: new Date(),
    },
  ]);
}

// Opens a selector's dropdown and returns the text of each option it offers.
async function offeredOptions(page, selector) {
  await selector.locator(".ant-select-selector, .ant-select").first().click();
  const options = page.locator(
    ".ant-select-dropdown:visible .ant-select-item-option",
  );
  await expect(options.first()).toBeVisible();
  return options.allInnerTexts();
}

async function openAccessDialog(ldf, page, entryId) {
  await ldf.goto(`/${entryId}/view?user_id=${TARGET_ID}`);
  await ldf.request("get_user_detail").expect.toFinish();
  await ldf.block("attributes_edit_btn").do.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Edit attributes");
  return dialog;
}

test.describe("user-admin assignable roles", () => {
  test.beforeEach(async ({ ldf, mdb }) => {
    await seedTarget(mdb);
    await ldf.user(ADMIN);
  });

  test("the staff entry's access dialog offers its own roles, labelled from the catalogue", async ({
    ldf,
    page,
  }) => {
    const dialog = await openAccessDialog(ldf, page, "user-admin");
    const options = await offeredOptions(page, dialog.locator("#bl-roles"));

    expect(options.some((text) => text.includes("Manager"))).toBe(true);
    expect(options.some((text) => text.includes("Team manager."))).toBe(true);
    expect(options.some((text) => text.includes("Customer\n"))).toBe(false);
    expect(options.some((text) => text.includes("Signs in to"))).toBe(false);
  });

  test("the customer entry's access dialog offers only its own role", async ({
    ldf,
    page,
  }) => {
    const dialog = await openAccessDialog(ldf, page, "customer-user-admin");
    const options = await offeredOptions(page, dialog.locator("#bl-roles"));

    expect(options).toHaveLength(1);
    expect(options[0]).toContain("Customer");
    expect(options[0]).toContain("Signs in to the customer portal.");
  });

  test("the customer entry's role filter offers only its own role", async ({
    ldf,
    page,
  }) => {
    await ldf.goto("/customer-user-admin/all");
    await ldf.request("get_all_members").expect.toFinish();
    const options = await offeredOptions(
      page,
      page.locator('[id="bl-filter.roles"]'),
    );

    expect(options).toHaveLength(1);
    expect(options[0]).toContain("Customer");
  });

  test("a role the entry does not list is off the row and out of the Save", async ({
    ldf,
    page,
  }) => {
    let payload = null;
    await page.route(
      "**/api/endpoints/customer-user-admin/update-access",
      async (route) => {
        payload = JSON.parse(route.request().postData()).payload;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, response: { success: true } }),
        });
      },
    );
    const dialog = await openAccessDialog(ldf, page, "customer-user-admin");

    // The held `manager` is neither shown as a chip nor flagged as orphaned.
    await expect(dialog.locator("#bl-roles")).toContainText("Customer");
    await expect(dialog.locator("#bl-roles")).not.toContainText("Manager");
    await expect(dialog.locator("#bl-roles")).not.toContainText(
      "no longer configured",
    );

    await dialog.getByRole("button", { name: "Save attributes" }).click();
    await expect(page.getByText("Changes saved.")).toBeVisible();
    expect(payload.member_id).toBe(CUSTOMER_MEMBER_ID);
    expect(payload.roles).toEqual(["customer"]);
  });
});
