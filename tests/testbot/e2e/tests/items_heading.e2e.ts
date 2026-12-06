// The Items page heading reads "Items list", and the rest of the Items page keeps working with it.
// Started from a Skyramp walk recording (skyramp generate ui rest); the request-body check of Add item is kept.
import { test, checkRequestPayload, expect, getBaseUrl, newSkyrampPlaywrightPage } from "@skyramp/skyramp";
import type { Page } from "@playwright/test";

const pageTimeout = 15000;

// URL for test requests
const baseUrl = getBaseUrl("SKYRAMP_TEST_SERVICE_URL_UI", "http://localhost:3000");

test.use({
  viewport: { width: 1280, height: 900 },
});

function credentials(): { email: string; password: string } {
  const email = process.env.SKYRAMP_UI_USERNAME;
  const password = process.env.SKYRAMP_UI_PASSWORD;
  if (!email || !password) {
    throw new Error("SKYRAMP_UI_USERNAME and SKYRAMP_UI_PASSWORD must be set: these tests sign in through the login page");
  }
  return { email, password };
}

function uniqueItemName(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function signIn(page: Page): Promise<void> {
  const { email, password } = credentials();
  await page.goto(`${baseUrl}/login`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(`${baseUrl}/items`);
}

async function addItem(page: Page, name: string): Promise<void> {
  const responsePromise = page.waitForResponse(
    (r) => r.url().endsWith("/api/items") && r.request().method() === "POST",
  );
  await page.getByLabel("New item").fill(name);
  await page.getByRole("button", { name: "Add item" }).click();
  const response = await responsePromise;
  // Validate request payload
  checkRequestPayload(response.request().postDataJSON(), { name });
  expect(response.status()).toBe(201);
}

test("Items page shows the single heading Items list", async ({ page }) => {
  page.setDefaultTimeout(pageTimeout);
  // Wrap playwright page with Skyramp page
  page = newSkyrampPlaywrightPage(page);

  await signIn(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Items list", { useInnerText: true });
  await expect(page.getByRole("heading", { name: "Items list", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Items", exact: true })).toHaveCount(0);
  await expect(page).toHaveTitle("Items - E2E Cred App");
});

test("adding an item keeps the Items list heading, the item listed and the signed-in status after reload", async ({
  page,
}) => {
  page.setDefaultTimeout(pageTimeout);
  page = newSkyrampPlaywrightPage(page);
  const name = uniqueItemName("heading-item");

  await signIn(page);
  await expect(page.getByTestId("user-status")).toHaveText("Signed in as test@example.com");

  await addItem(page, name);
  await expect(page.getByTestId("items-list").getByText(name, { exact: true })).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Items list");

  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Items list");
  await expect(page.getByTestId("items-list").getByText(name, { exact: true })).toHaveCount(1);
  await expect(page.getByTestId("user-status")).toHaveText("Signed in as test@example.com");
});

test("sign in, add an item on the Items list page, and see it kept after reload", async ({ page }) => {
  test.setTimeout(60000);
  page.setDefaultTimeout(pageTimeout);
  page = newSkyrampPlaywrightPage(page);
  const { email, password } = credentials();
  const name = uniqueItemName("journey-item");
  const list = page.getByTestId("items-list");
  const heading = page.getByRole("heading", { level: 1 });
  let before: string[] = [];

  await test.step("1. open the home page and click Login", async () => {
    await page.goto(`${baseUrl}/`);
    await page.getByTestId("nav-login").click();
    await expect.soft(page).toHaveURL(`${baseUrl}/login`);
    await expect.soft(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  });

  await test.step("2. sign in with email and password", async () => {
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(`${baseUrl}/items`);
  });

  await test.step("3. the heading reads Items list and the status shows the signed-in user", async () => {
    await expect.soft(heading).toHaveCount(1);
    await expect.soft(page.getByRole("heading", { name: "Items list", exact: true })).toBeVisible();
    await expect.soft(page.getByRole("heading", { name: "Items", exact: true })).toHaveCount(0);
    await expect.soft(page.getByTestId("user-status")).toHaveText("Signed in as test@example.com");
  });

  await test.step("4. add an item with a unique name", async () => {
    // The list has loaded once the status is shown and the list request has answered.
    await page.waitForLoadState("networkidle");
    before = await list.getByTestId("item").allTextContents();
    await addItem(page, name);
    await expect.soft(list.getByText(name, { exact: true })).toHaveCount(1);
    await expect.soft(page.getByLabel("New item")).toHaveValue("");
    await expect.soft(page.getByTestId("item-error")).toBeHidden();
  });

  await test.step("5. reload the Items page", async () => {
    await page.reload();
    await expect.soft(heading).toHaveCount(1);
    await expect.soft(heading).toHaveText("Items list");
    await expect.soft(page.getByRole("heading", { name: "Items", exact: true })).toHaveCount(0);
    await expect.soft(page.getByTestId("user-status")).toHaveText("Signed in as test@example.com");
    await expect.soft(list.getByText(name, { exact: true })).toHaveCount(1);
    // In id order: the items that were there before stay first, the new one comes after them.
    const after = await list.getByTestId("item").allTextContents();
    expect.soft(after.slice(0, before.length)).toEqual(before);
    expect.soft(after.indexOf(name)).toBeGreaterThanOrEqual(before.length);
    await expect.soft(page.getByLabel("New item")).toHaveValue("");
    await expect.soft(page.getByTestId("item-error")).toBeHidden();
  });
});
