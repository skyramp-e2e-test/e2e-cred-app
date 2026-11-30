// Items page heading: a signed-in user on /items sees the level-1 heading "Your items".
// Drafted with the Skyramp walk helper, then strengthened.
import { test, expect, checkRequestPayload, getBaseUrl, newSkyrampPlaywrightPage } from "@skyramp/skyramp";
import type { Page } from "@playwright/test";

const baseUrl = getBaseUrl("SKYRAMP_TEST_BASE_URL", "http://localhost:3000");

function loginFromEnv(): { email: string; password: string } {
  const email = process.env.SKYRAMP_UI_USERNAME;
  const password = process.env.SKYRAMP_UI_PASSWORD;
  if (!email || !password) {
    throw new Error("SKYRAMP_UI_USERNAME and SKYRAMP_UI_PASSWORD must be set: these tests sign in through /login");
  }
  return { email, password };
}

async function signIn(page: Page, email: string, password: string): Promise<void> {
  await page.goto(`${baseUrl}/login`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(`${baseUrl}/items`);
}

test("signed-in user sees the items page heading Your items", async ({ page }) => {
  page = newSkyrampPlaywrightPage(page);
  const { email, password } = loginFromEnv();

  await signIn(page, email, password);

  const h1 = page.getByRole("heading", { level: 1 });
  await expect(h1).toHaveCount(1);
  await expect(h1).toHaveText("Your items");
  await expect(page.getByRole("heading", { name: "Items", exact: true })).toHaveCount(0);
});

test("journey: sign in, view my items and add one", async ({ page }) => {
  page = newSkyrampPlaywrightPage(page);
  const { email, password } = loginFromEnv();
  const itemName = `Journey item ${Date.now()}`;
  const items = page.getByTestId("item");
  const heading = page.getByRole("heading", { name: "Your items", exact: true });
  let countBefore = 0;

  await test.step("1. sign in through /login and land on /items", async () => {
    await signIn(page, email, password);
  });

  await test.step("2. see the heading Your items and the signed-in status", async () => {
    await expect.soft(heading).toBeVisible();
    await expect.soft(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect.soft(page.getByTestId("user-status")).toHaveText(`Signed in as ${email}`);
  });

  await test.step("3. add a new item", async () => {
    // Wait for the page's list request to finish before counting it.
    await page.waitForLoadState("networkidle");
    countBefore = await items.count();
    await page.getByLabel("New item").fill(itemName);
    const responsePromise = page.waitForResponse(
      (r) => r.url() === `${baseUrl}/api/items` && r.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Add item" }).click();
    const response = await responsePromise;
    checkRequestPayload(response.request().postDataJSON(), { name: itemName });
    expect.soft(response.status()).toBe(201);
    await expect.soft(items.filter({ hasText: itemName })).toHaveText(itemName);
    // The new item is the list's last entry: order is what this checks.
    await expect.soft.poll(async () => (await items.allTextContents()).at(-1)).toBe(itemName);
    await expect.soft(items).toHaveCount(countBefore + 1);
    await expect.soft(page.getByTestId("item-error")).toBeHidden();
  });

  await test.step("4. reload /items: heading and new item persist", async () => {
    await page.reload();
    await expect(heading).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your items");
    await expect(page.getByTestId("user-status")).toHaveText(`Signed in as ${email}`);
    await expect(page.getByTestId("item-error")).toBeHidden();
    await expect(items.filter({ hasText: itemName })).toHaveText(itemName);
    await expect.poll(async () => (await items.allTextContents()).at(-1)).toBe(itemName);
    await expect(items.filter({ hasText: itemName })).toHaveCount(1);
  });
});
