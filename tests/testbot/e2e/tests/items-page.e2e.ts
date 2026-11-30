import { test, expect, type Page } from "@playwright/test";
import { newSkyrampPlaywrightPage } from "@skyramp/skyramp";
import { LoginPage, uiLogin } from "../pages/login-page";
import { ItemsPage, uniqueItemName } from "../pages/items-page";

async function signInToItems(page: Page): Promise<ItemsPage> {
  const { email, password } = uiLogin();
  const login = new LoginPage(page);
  await login.goto();
  await login.signIn(email, password);
  await expect(page).toHaveURL(/\/items$/);
  return new ItemsPage(page);
}

test("items page main heading reads Saved items", async ({ page: basePage }, testInfo) => {
  const page = newSkyrampPlaywrightPage(basePage, testInfo);
  const items = await signInToItems(page);

  await expect(items.heading).toHaveCount(1);
  await expect(items.heading).toHaveText("Saved items", { useInnerText: true });
  await expect(items.heading).toHaveText(/^Saved items$/);
  // The old heading text is gone.
  await expect(page.getByRole("heading", { level: 1, name: "Items", exact: true })).toHaveCount(0);
});

test("items page adds an item under the new heading and keeps it after reload", async ({ page: basePage }, testInfo) => {
  const page = newSkyrampPlaywrightPage(basePage, testInfo);
  const { email } = uiLogin();
  const items = await signInToItems(page);
  const name = uniqueItemName("items-page-item");

  await expect(items.heading).toHaveText("Saved items");
  await expect(items.userStatus).toHaveText(`Signed in as ${email}`);
  await expect(items.navHome).toHaveText("Home");
  await expect(items.navLogin).toHaveText("Login");
  await expect(items.navItems).toHaveText("Items");
  await expect(items.logoutButton).toHaveText("Sign out");

  const posted = page.waitForRequest((r) => r.url().endsWith("/api/items") && r.method() === "POST");
  const created = page.waitForResponse((r) => r.url().endsWith("/api/items") && r.request().method() === "POST");
  await items.addItem(name);
  expect((await posted).postDataJSON()).toEqual({ name });
  const response = await created;
  expect(response.status()).toBe(201);
  expect((await response.json()).name).toBe(name);

  await expect.poll(async () => (await items.itemNames()).at(-1)).toBe(name);
  await expect(items.nameInput).toHaveValue("");
  await expect(items.error).toBeHidden();
  await expect(items.userStatus).toHaveText(`Signed in as ${email}`);

  await items.reload();
  await expect(items.heading).toHaveText("Saved items");
  await expect.poll(async () => (await items.itemNames()).at(-1)).toBe(name);
  await expect(items.items.filter({ hasText: name })).toHaveCount(1);
  await expect(items.userStatus).toHaveText(`Signed in as ${email}`);
});
