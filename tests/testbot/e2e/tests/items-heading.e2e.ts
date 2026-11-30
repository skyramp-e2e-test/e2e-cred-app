// The Items page heading, seen after signing in, and the sign-in / add-item journey through it.
import { test, expect, checkRequestPayload, newSkyrampPlaywrightPage } from "@skyramp/skyramp";
import type { Page } from "@playwright/test";

const baseUrl = process.env.SKYRAMP_TEST_SERVICE_URL_UI || process.env.SKYRAMP_TEST_BASE_URL || "http://localhost:3000";

function credentials(): { username: string; password: string } {
  const username = process.env.SKYRAMP_UI_USERNAME;
  const password = process.env.SKYRAMP_UI_PASSWORD;
  if (!username || !password) {
    throw new Error("SKYRAMP_UI_USERNAME and SKYRAMP_UI_PASSWORD must be set: these tests sign in with them");
  }
  return { username, password };
}

async function signIn(page: Page, username: string, password: string): Promise<void> {
  await page.goto(`${baseUrl}/login`);
  await page.getByLabel("Email").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test.use({ viewport: { width: 1280, height: 900 } });

test("items page shows the single level-1 heading Items list after sign-in", async ({ page }) => {
  page = newSkyrampPlaywrightPage(page);
  const { username, password } = credentials();

  await signIn(page, username, password);

  await expect(page).toHaveURL(`${baseUrl}/items`);
  const h1 = page.getByRole("heading", { level: 1 });
  await expect(h1).toHaveCount(1);
  await expect(h1).toHaveText("Items list");
  await expect(page.getByRole("heading", { level: 1, name: "Items", exact: true })).toHaveCount(0);
});

test("signed-in user sees Items list and adds an item that stays after reload", async ({ page }) => {
  test.setTimeout(60000);
  page = newSkyrampPlaywrightPage(page);
  const { username, password } = credentials();
  const itemName = `J1 item ${Date.now()}`;
  const items = page.getByTestId("item");
  const h1 = page.getByRole("heading", { level: 1 });
  let countBefore = 0;

  await test.step("1. sign in at /login and land on /items", async () => {
    const itemsLoaded = page.waitForResponse((r) => r.url() === `${baseUrl}/api/items` && r.request().method() === "GET");
    const itemsDocument = page.waitForResponse((r) => r.url() === `${baseUrl}/items` && r.request().resourceType() === "document");
    await signIn(page, username, password);
    const redirect = (await itemsDocument).request().redirectedFrom();
    expect.soft(redirect?.method()).toBe("POST");
    expect.soft((await redirect?.response())?.status()).toBe(303);
    await expect(page).toHaveURL(`${baseUrl}/items`);
    countBefore = ((await (await itemsLoaded).json()) as unknown[]).length;
  });

  await test.step("2. items page shows the heading Items list and who is signed in", async () => {
    await expect.soft(h1).toHaveCount(1);
    await expect.soft(h1).toHaveText("Items list");
    await expect.soft(page.getByRole("heading", { name: "Items list", exact: true })).toBeVisible();
    await expect.soft(page.getByRole("heading", { level: 1, name: "Items", exact: true })).toHaveCount(0);
    await expect.soft(page.getByTestId("user-status")).toHaveText(`Signed in as ${username}`);
    await expect.soft(page).toHaveTitle("Items - E2E Cred App");
    await expect(items).toHaveCount(countBefore);
  });

  await test.step("3. add a new item", async () => {
    await page.getByLabel("New item").fill(itemName);
    const created = page.waitForResponse((r) => r.url() === `${baseUrl}/api/items` && r.request().method() === "POST");
    await page.getByRole("button", { name: "Add item" }).click();
    const response = await created;
    checkRequestPayload(response.request().postDataJSON(), { name: itemName });
    expect.soft(response.status()).toBe(201);
    expect.soft((await response.json()).name).toBe(itemName);
    await expect.soft(items.filter({ hasText: itemName })).toHaveText(itemName);
    await expect.soft(items).toHaveCount(countBefore + 1);
    await expect.soft(page.getByTestId("item-error")).toBeHidden();
    await expect.soft(page.getByLabel("New item")).toHaveValue("");
  });

  await test.step("4. reload /items: heading, new item and sign-in status persist", async () => {
    await page.reload();
    await expect.soft(h1).toHaveCount(1);
    await expect.soft(h1).toHaveText("Items list");
    await expect.soft(page.getByRole("heading", { level: 1, name: "Items", exact: true })).toHaveCount(0);
    await expect.soft(items.filter({ hasText: itemName })).toHaveText(itemName);
    await expect.soft(items).toHaveCount(countBefore + 1);
    await expect.soft(page.getByTestId("user-status")).toHaveText(`Signed in as ${username}`);
    await expect.soft(page.getByLabel("New item")).toHaveValue("");
    await expect.soft(page.getByTestId("item-error")).toBeHidden();
  });
});
