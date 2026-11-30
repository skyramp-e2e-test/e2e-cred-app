import { test, expect } from "@playwright/test";
import { newSkyrampPlaywrightPage } from "@skyramp/skyramp";
import { LoginPage, uiLogin } from "../pages/login-page";
import { ItemsPage, uniqueItemName } from "../pages/items-page";

test("sign in, open my items and add one under the Saved items heading", async ({ page: basePage }, testInfo) => {
  const page = newSkyrampPlaywrightPage(basePage, testInfo);
  const { email, password } = uiLogin();
  const login = new LoginPage(page);
  const items = new ItemsPage(page);
  const name = uniqueItemName("journey-item");

  await test.step("1. sign in through /login", async () => {
    await login.goto();
    await login.signIn(email, password);
    await expect(page).toHaveURL(/\/items$/);
  });

  await test.step("2. /items shows the Saved items heading and the signed-in status", async () => {
    await expect.soft(items.heading).toHaveCount(1);
    await expect.soft(items.heading).toHaveText("Saved items");
    await expect.soft(items.userStatus).toHaveText(`Signed in as ${email}`);
  });

  await test.step("3. add a uniquely named item", async () => {
    const posted = page.waitForRequest((r) => r.url().endsWith("/api/items") && r.method() === "POST");
    await items.addItem(name);
    expect.soft((await posted).postDataJSON()).toEqual({ name });
    await expect.configure({ soft: true }).poll(async () => (await items.itemNames()).at(-1)).toBe(name);
    await expect.soft(items.nameInput).toHaveValue("");
    await expect.soft(items.error).toBeHidden();
  });

  await test.step("4. reload: heading, status and the added item persist", async () => {
    await items.reload();
    const saved: { id: number; name: string }[] = await (await page.request.get("/api/items")).json();
    const upToMine = saved.slice(0, saved.findIndex((i) => i.name === name) + 1).map((i) => i.name);
    await expect.soft(items.heading).toHaveText("Saved items");
    await expect.soft(items.userStatus).toHaveText(`Signed in as ${email}`);
    await expect.configure({ soft: true }).poll(async () => (await items.itemNames()).at(-1)).toBe(name);
    // Every earlier item is still listed before it, in id order.
    expect.soft(upToMine.at(-1)).toBe(name);
    await expect.soft(items.items).toHaveText(upToMine);
    await expect.soft(items.nameInput).toHaveValue("");
    await expect.soft(items.error).toBeHidden();
  });
});
