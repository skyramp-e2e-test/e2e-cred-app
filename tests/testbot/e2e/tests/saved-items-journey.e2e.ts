import { test, expect } from "@playwright/test";
import { newSkyrampPlaywrightPage } from "@skyramp/skyramp";
import { LoginPage, uiLogin } from "../pages/login-page";
import { ItemsPage } from "../pages/items-page";

test('signs in, sees "Saved items", adds an item and keeps it after reload', async ({ page: rawPage }) => {
  const page = newSkyrampPlaywrightPage(rawPage);
  const { email, password } = uiLogin();
  const login = new LoginPage(page);
  const items = new ItemsPage(page);
  const itemName = `journey-item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  let itemsBefore: string[] = [];

  await test.step("1. sign in on /login and get redirected to /items", async () => {
    await login.goto();
    await login.signIn(email, password);
  });

  await test.step("2. the page heading reads \"Saved items\" and the user is signed in", async () => {
    await expect.soft(items.heading).toHaveText("Saved items");
    await expect.soft(items.headingNamed("Items")).toHaveCount(0);
    await expect.soft(items.userStatus).toHaveText(`Signed in as ${email}`);
    // The list loads after the page; wait for the GET to settle before reading it.
    await page.waitForLoadState("networkidle");
    itemsBefore = await items.items.allTextContents();
  });

  await test.step("3. add a uniquely named item", async () => {
    await items.newItemInput.fill(itemName);
    const addRequest = page.waitForRequest(
      (req) => req.method() === "POST" && new URL(req.url()).pathname === "/api/items",
    );
    await items.addItemButton.click();
    const request = await addRequest;
    expect.soft(request.postDataJSON()).toEqual({ name: itemName });
    const response = await request.response();
    expect.soft(response?.status()).toBe(201);
    await expect.soft(items.itemNamed(itemName)).toBeVisible();
    // The list is ordered by id, so the new item must be the last entry.
    await expect.soft.poll(async () => (await items.items.allTextContents()).at(-1)).toBe(itemName);
    await expect.soft(items.itemError).toBeHidden();
    await expect.soft(items.newItemInput).toHaveValue("");
  });

  await test.step("4. reload: heading, status and items persist", async () => {
    await page.reload();
    await expect(items.heading).toHaveText("Saved items");
    await expect(items.headingNamed("Saved items")).toBeVisible();
    await expect(items.userStatus).toHaveText(`Signed in as ${email}`);
    await expect(items.itemNamed(itemName)).toBeVisible();
    await expect.poll(async () => (await items.items.allTextContents()).at(-1)).toBe(itemName);
    await expect(items.itemNamed(itemName)).toHaveCount(1);
    const itemsAfter = await items.items.allTextContents();
    for (const name of itemsBefore) {
      expect(itemsAfter).toContain(name);
    }
    await expect(items.itemError).toBeHidden();
  });
});
