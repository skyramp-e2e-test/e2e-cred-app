import { test, expect } from "@playwright/test";
import { newSkyrampPlaywrightPage } from "@skyramp/skyramp";
import { ItemsPage, LoginPage, NavBar, loginCredentials } from "../pages/app-pages";

test("sign in, see my items page and add an item", async ({ page }) => {
  page = newSkyrampPlaywrightPage(page);
  const { email, password } = loginCredentials();
  const nav = new NavBar(page);
  const login = new LoginPage(page);
  const items = new ItemsPage(page);
  const newName = `Journey item ${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  let countBefore = 0;

  await test.step("1. open home and follow the Login link", async () => {
    await page.goto("/");
    await nav.loginLink.click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(login.heading).toBeVisible();
  });

  await test.step("2. sign in", async () => {
    // The items page loads its list once it opens; wait for that before counting it in step 4.
    const [listResponse] = await Promise.all([
      page.waitForResponse((r) => r.url().endsWith("/api/items") && r.request().method() === "GET"),
      login.signIn(email, password),
    ]);
    await expect(page).toHaveURL(/\/items$/);
    const listed: unknown[] = await listResponse.json();
    await expect(items.items).toHaveCount(listed.length);
  });

  await test.step("3. items page shows the Your items heading and who is signed in", async () => {
    await expect.soft(items.heading).toBeVisible();
    await expect.soft(items.levelOneHeadings).toHaveCount(1);
    await expect.soft(items.levelOneHeadings).toHaveText("Your items");
    await expect.soft(items.oldHeading).toHaveCount(0);
    await expect.soft(items.userStatus).toHaveText(`Signed in as ${email}`);
  });

  await test.step("4. add a uniquely named item", async () => {
    countBefore = await items.items.count();
    await items.newItemInput.fill(newName);
    const [response] = await Promise.all([
      page.waitForResponse((r) => r.url().endsWith("/api/items") && r.request().method() === "POST"),
      items.addItemButton.click(),
    ]);
    expect.soft(response.status()).toBe(201);
    expect.soft(response.request().postDataJSON()).toEqual({ name: newName });
    // The journey checks order: the new item is the list's last entry.
    await expect.soft.poll(async () => (await items.items.allTextContents()).at(-1)).toBe(newName);
    await expect.soft(items.itemNamed(newName)).toHaveCount(1);
    await expect.soft(items.items).toHaveCount(countBefore + 1);
    await expect.soft(items.itemError).toBeHidden();
  });

  await test.step("5. reload /items and see the heading and the new item still there", async () => {
    await items.goto();
    await expect.soft(items.heading).toBeVisible();
    await expect.soft(items.levelOneHeadings).toHaveCount(1);
    await expect.soft(items.oldHeading).toHaveCount(0);
    await expect.soft(items.userStatus).toHaveText(`Signed in as ${email}`);
    await expect.soft(items.itemError).toBeHidden();
    // The journey checks order: the new item is the list's last entry.
    await expect.soft.poll(async () => (await items.items.allTextContents()).at(-1)).toBe(newName);
    await expect.soft(items.itemNamed(newName)).toHaveCount(1);
  });
});
