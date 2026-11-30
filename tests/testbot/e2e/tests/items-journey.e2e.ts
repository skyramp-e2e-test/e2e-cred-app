// Journey: sign in, open the saved items page and add an item.
import { expect, test } from "@playwright/test";
import { newSkyrampPlaywrightPage } from "@skyramp/skyramp";
import { ItemsPage, LoginPage, testUser } from "../pages/items-app";

test("sign in, open the saved items page and add an item", async ({ page: rawPage }, testInfo) => {
  const page = newSkyrampPlaywrightPage(rawPage, testInfo);
  const login = new LoginPage(page);
  const items = new ItemsPage(page);
  const { email, password } = testUser();
  const name = `journey-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  let before: string[] = [];

  await test.step("1. sign in on /login", async () => {
    await login.goto();
    await login.signIn(email, password);
    await expect(page).toHaveURL(/\/items$/);
  });

  await test.step("2. look at the Items page", async () => {
    await expect.soft(items.heading).toHaveCount(1);
    await expect.soft(items.heading).toHaveText("Saved items");
    await expect.soft(items.userStatus).toHaveText(`Signed in as ${email}`);
    await expect(items.list).toBeAttached();
    before = await items.itemNames();
  });

  await test.step("3. add an item", async () => {
    const request = page.waitForRequest((r) => r.method() === "POST" && new URL(r.url()).pathname === "/api/items");
    await items.add(name);
    expect.soft((await request).postDataJSON()).toEqual({ name });
    await expect.soft.poll(async () => (await items.itemNames()).at(-1)).toBe(name);
    await expect.soft(items.newItem).toHaveValue("");
    await expect.soft(items.error).toBeHidden();
  });

  await test.step("4. reload the page", async () => {
    await page.reload();
    await expect.soft(items.heading).toHaveText("Saved items");
    await expect.soft(items.userStatus).toHaveText(`Signed in as ${email}`);
    await expect.soft(items.error).toBeHidden();
    await expect.soft(items.newItem).toHaveValue("");
    await expect.soft.poll(async () => (await items.itemNames()).at(-1)).toBe(name);
    const after = await items.itemNames();
    // Every item listed before is still there, in the same order, ahead of the new one.
    expect(after.slice(0, before.length)).toEqual(before);
    expect(after.filter((n) => n === name)).toEqual([name]);
  });
});
