// Recorded with the Skyramp walk helper (sign in, Items page, Add item), then fitted to the cases:
// the Items page's main heading reads "All items", and a signed-in user can add an item that stays after a reload.

// Import of required libraries
import { test, checkRequestPayload, expect, getBaseUrl, newSkyrampPlaywrightPage } from "@skyramp/skyramp";
import type { Page } from "@playwright/test";
import { seededUser } from "../support/credentials";

const pageTimeout = 15000;

// URL for test requests
const baseUrl = getBaseUrl("SKYRAMP_TEST_BASE_URL", "http://localhost:3000");

test.use({
  viewport: { width: 1280, height: 900 },
});

// The Items page's elements, located by role, label or test id.
const itemsPage = (page: Page) => ({
  mainHeading: page.getByRole("heading", { level: 1 }),
  allItemsHeading: page.getByRole("heading", { name: "All items", exact: true }),
  oldItemsHeading: page.getByRole("heading", { name: "Items", exact: true }),
  navItems: page.getByTestId("nav-items"),
  userStatus: page.getByTestId("user-status"),
  newItemInput: page.getByLabel("New item"),
  addItemButton: page.getByRole("button", { name: "Add item" }),
  itemsList: page.getByTestId("items-list"),
  items: page.getByTestId("items-list").getByTestId("item"),
  itemError: page.getByTestId("item-error"),
});

async function signIn(page: Page) {
  const user = seededUser();
  await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toHaveText("Sign in");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(`${baseUrl}/items`);
}

test("the Items page heading reads All items", async ({ page }) => {
  page.setDefaultTimeout(pageTimeout);
  // Wrap playwright page with Skyramp page
  page = newSkyrampPlaywrightPage(page);
  const items = itemsPage(page);

  await page.goto(`${baseUrl}/login`);
  await signIn(page);

  await expect(items.mainHeading).toHaveCount(1);
  await expect(items.mainHeading).toHaveText("All items");
  await expect(items.allItemsHeading).toBeVisible();
  await expect(items.oldItemsHeading).toHaveCount(0);
  await expect(items.navItems).toHaveText("Items");
});

test("sign in, open the items list, add an item and see it kept", async ({ page }) => {
  test.setTimeout(60000);
  page.setDefaultTimeout(pageTimeout);
  // Wrap playwright page with Skyramp page
  page = newSkyrampPlaywrightPage(page);
  const items = itemsPage(page);
  const user = seededUser();
  const itemName = `journey-item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  // Expected request payloads for network assertions
  const expectedPayload1 = { name: itemName };

  // The names the list shows, in the order it shows them (the order is what the journey checks).
  const listedNames = () => items.items.allTextContents();
  const apiNames = async () =>
    ((await (await page.request.get(`${baseUrl}/api/items`)).json()) as Array<{ name: string }>).map((item) => item.name);

  await test.step("1. open / and click the Login link", async () => {
    await page.goto(`${baseUrl}/`);
    await page.getByRole("link", { name: "Login" }).click();
    await expect.soft(page).toHaveURL(`${baseUrl}/login`);
    await expect.soft(page.getByRole("heading", { level: 1, name: "Sign in" })).toHaveText("Sign in");
  });

  await test.step("2. sign in as the test user", async () => {
    await signIn(page);
  });

  await test.step("3. the items page shows the heading and who is signed in", async () => {
    await expect.soft(items.mainHeading).toHaveText("All items");
    await expect.soft(items.allItemsHeading).toBeVisible();
    await expect.soft(items.userStatus).toHaveText(`Signed in as ${user.email}`);
    await expect.soft(items.userStatus).toHaveText("Signed in as test@example.com");
  });

  await test.step("4. add an item", async () => {
    await items.newItemInput.fill(itemName);
    const responsePromise0 = page.waitForResponse(
      (response) => response.url().endsWith("/api/items") && response.request().method() === "POST",
    );
    await items.addItemButton.click();
    const response0 = await responsePromise0;
    // Validate request payload
    checkRequestPayload(response0.request().postDataJSON(), expectedPayload1);
    expect.soft(response0.status(), "POST /api/items status").toBe(201);

    await expect.soft(items.items.filter({ hasText: itemName })).toHaveCount(1);
    await expect.poll(async () => (await listedNames()).at(-1), { message: "new item is the last entry" }).toBe(itemName);
    await expect.soft(items.newItemInput).toHaveValue("");
    await expect.soft(items.itemError).toBeHidden();
  });

  await test.step("5. reload the items page", async () => {
    await page.reload();
    await expect.soft(page).toHaveURL(`${baseUrl}/items`);
    await expect.soft(items.mainHeading).toHaveText("All items");
    await expect.soft(items.userStatus).toHaveText("Signed in as test@example.com");
    await expect
      .poll(async () => JSON.stringify(await listedNames()) === JSON.stringify(await apiNames()), {
        message: "items list matches GET /api/items in id order",
      })
      .toBe(true);
    await expect.soft(items.items.filter({ hasText: itemName })).toHaveCount(1);
    await expect.poll(async () => (await listedNames()).at(-1), { message: "new item is still the last entry" }).toBe(itemName);
    await expect.soft(items.newItemInput).toHaveValue("");
    await expect.soft(items.itemError).toBeHidden();
  });
});
