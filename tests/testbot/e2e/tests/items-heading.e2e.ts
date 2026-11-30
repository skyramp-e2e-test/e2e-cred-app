// The Items page heading reads "All items" (public/items.html).
import { test, checkRequestPayload, expect, getBaseUrl, newSkyrampPlaywrightPage } from "@skyramp/skyramp";
import type { Page } from "@playwright/test";

const pageTimeout = 15000;
const baseUrl = process.env.SKYRAMP_TEST_SERVICE_URL_UI || getBaseUrl("SKYRAMP_TEST_BASE_URL", "http://localhost:3000");

test.use({
  viewport: { width: 1280, height: 900 },
});

async function expectAllItemsHeading(page: Page) {
  const h1 = page.getByRole("heading", { level: 1 });
  await expect.soft(h1).toHaveCount(1);
  await expect.soft(h1).toHaveText("All items");
  await expect.soft(page.getByRole("heading", { name: "All items", exact: true })).toBeVisible();
  // The old heading is gone.
  await expect.soft(page.getByRole("heading", { name: "Items", exact: true })).toHaveCount(0);
}

test("the Items page's only level-1 heading reads All items", async ({ page }) => {
  page.setDefaultTimeout(pageTimeout);
  page = newSkyrampPlaywrightPage(page);

  await page.goto(`${baseUrl}/items`);
  await expectAllItemsHeading(page);
});

test("signing in lands on All items with the status, add-item form and list, and an added item stays after reload", async ({ page }) => {
  test.setTimeout(60000);
  page.setDefaultTimeout(pageTimeout);
  page = newSkyrampPlaywrightPage(page);

  const loginEmail = process.env.SKYRAMP_UI_USERNAME;
  const loginPassword = process.env.SKYRAMP_UI_PASSWORD;
  if (!loginEmail || !loginPassword) {
    throw new Error("SKYRAMP_UI_USERNAME and SKYRAMP_UI_PASSWORD must be set: this test signs in as the seeded test user");
  }
  const itemName = `journey-item-${Date.now()}`;
  const expectedPayload = { name: itemName };

  await test.step("1. home page: open Login", async () => {
    await page.goto(`${baseUrl}/`);
    await page.getByTestId("nav-login").click();
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  });

  await test.step("2. login: sign in as the test user", async () => {
    await page.getByLabel("Email").fill(loginEmail);
    await page.getByLabel("Password").fill(loginPassword);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(`${baseUrl}/items`);
  });

  await test.step("3. items: heading All items, sign-in status and add-item form", async () => {
    await expectAllItemsHeading(page);
    await expect.soft(page.getByTestId("user-status")).toHaveText("Signed in as test@example.com");
    await expect.soft(page.getByLabel("New item")).toBeVisible();
    await expect.soft(page.getByRole("button", { name: "Add item" })).toBeVisible();
  });

  await test.step("4. items: add an item", async () => {
    await page.getByLabel("New item").fill(itemName);
    const responsePromise = page.waitForResponse(
      (r) => r.url().endsWith("/api/items") && r.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Add item" }).click();
    const response = await responsePromise;
    checkRequestPayload(response.request().postDataJSON(), expectedPayload);
    expect.soft(response.status()).toBe(201);
    await expect.soft(page.getByTestId("items-list").getByTestId("item").filter({ hasText: itemName })).toHaveText(itemName);
    await expect.soft(page.getByTestId("item-error")).toBeHidden();
    await expect.soft(page.getByLabel("New item")).toHaveValue("");
  });

  await test.step("5. items: reload keeps the heading, the item and the status", async () => {
    await page.reload();
    await expectAllItemsHeading(page);
    await expect.soft(page.getByTestId("items-list").getByText(itemName, { exact: true })).toHaveCount(1);
    await expect.soft(page.getByTestId("items-list").getByTestId("item").filter({ hasText: itemName })).toHaveText(itemName);
    await expect.soft(page.getByTestId("user-status")).toHaveText("Signed in as test@example.com");
    await expect.soft(page.getByLabel("New item")).toHaveValue("");
    await expect.soft(page.getByTestId("item-error")).toBeHidden();
  });
});
