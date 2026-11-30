// Items page heading "Your items": the heading itself, signed in and signed out, and the
// sign-in -> items page -> add item journey around it.
// Drafted with the Skyramp walk helper, then strengthened.
import { test, expect, type Page } from "@playwright/test";
import { checkRequestPayload, newSkyrampPlaywrightPage } from "@skyramp/skyramp";

const baseUrl = process.env.SKYRAMP_TEST_BASE_URL || process.env.SKYRAMP_TEST_SERVICE_URL_APP || "http://localhost:3000";

function credentials(): { email: string; password: string } {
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

test.use({ viewport: { width: 1280, height: 900 } });

test("signed-in user sees the items page heading 'Your items'", async ({ page: rawPage }) => {
  const page = newSkyrampPlaywrightPage(rawPage);
  const { email, password } = credentials();
  await signIn(page, email, password);

  const h1 = page.getByRole("heading", { level: 1 });
  await expect(h1).toHaveCount(1);
  await expect(h1).toHaveText("Your items");
  await expect(page.getByRole("heading", { name: "Items", exact: true })).toHaveCount(0);
});

test("signed-out visitor sees the items page heading 'Your items'", async ({ page: rawPage }) => {
  const page = newSkyrampPlaywrightPage(rawPage);
  await page.context().clearCookies();
  await page.goto(`${baseUrl}/items`);

  const h1 = page.getByRole("heading", { level: 1 });
  await expect(h1).toHaveCount(1);
  await expect(h1).toHaveText("Your items");
  await expect(page.getByRole("heading", { name: "Items", exact: true })).toHaveCount(0);
  await expect(page.getByTestId("user-status")).toHaveText("You are not signed in.");
});

test("sign in, see my items page, add an item", async ({ page: rawPage }) => {
  const page = newSkyrampPlaywrightPage(rawPage);
  const { email, password } = credentials();
  const itemName = `Journey item ${Date.now()}`;
  const heading = page.getByRole("heading", { name: "Your items", exact: true });
  const lastItemName = async () => (await page.getByTestId("items-list").getByTestId("item").allTextContents()).at(-1);

  await test.step("1. sign in through /login and land on /items", async () => {
    await signIn(page, email, password);
  });

  await test.step("2. items page shows the heading and signed-in status", async () => {
    await expect.soft(heading).toBeVisible();
    await expect.soft(page.getByRole("heading", { level: 1 })).toHaveText("Your items");
    await expect.soft(page.getByRole("heading", { name: "Items", exact: true })).toHaveCount(0);
    await expect.soft(page.getByTestId("user-status")).toHaveText(`Signed in as ${email}`);
  });

  await test.step("3. add a uniquely named item", async () => {
    await page.getByLabel("New item").fill(itemName);
    const responsePromise = page.waitForResponse(
      (r) => r.url() === `${baseUrl}/api/items` && r.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Add item" }).click();
    const response = await responsePromise;
    checkRequestPayload(response.request().postDataJSON(), { name: itemName });
    expect.soft(response.status()).toBe(201);
    // The list is ordered by id and shared by all users: only the last entry is this test's.
    await expect.soft.poll(lastItemName).toBe(itemName);
    await expect.soft(page.getByLabel("New item")).toHaveValue("");
    await expect.soft(page.getByTestId("item-error")).toBeHidden();
  });

  await test.step("4. reload: heading and the added item are still shown", async () => {
    await page.reload();
    await expect.soft(heading).toBeVisible();
    await expect.soft(page.getByRole("heading", { level: 1 })).toHaveText("Your items");
    await expect.soft(page.getByTestId("user-status")).toHaveText(`Signed in as ${email}`);
    await expect.soft(page.getByTestId("item-error")).toBeHidden();
    await expect.soft(page.getByLabel("New item")).toHaveValue("");
    await expect(page.getByTestId("items-list").getByTestId("item").filter({ hasText: itemName })).toHaveCount(1);
    await expect.poll(lastItemName).toBe(itemName);
  });
});
