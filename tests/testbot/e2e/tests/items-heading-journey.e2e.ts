import { test, expect, checkRequestPayload, getBaseUrl, newSkyrampPlaywrightPage } from "@skyramp/skyramp";
import { ItemsPage } from "../pages/items-page";
import { LoginPage, uiCredentials } from "../pages/login-page";

const baseUrl = getBaseUrl("SKYRAMP_TEST_BASE_URL", "http://localhost:3000");

// The app has no route to delete an item, so the item this journey adds stays in the app.
test("user signs in, sees Your items, adds an item and still sees it after a reload", async ({ page }) => {
  page = newSkyrampPlaywrightPage(page);
  const { username, password } = uiCredentials();
  const login = new LoginPage(page);
  const items = new ItemsPage(page);
  const name = `Journey item ${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  let before: string[] = [];
  const isListLoad = (r: { url(): string; request(): { method(): string } }) =>
    r.url().endsWith("/api/items") && r.request().method() === "GET";

  await test.step("1. sign in through /login", async () => {
    await login.goto(baseUrl);
    const listLoaded = page.waitForResponse(isListLoad);
    await login.signInAs(username, password);
    before = ((await (await listLoaded).json()) as { name: string }[]).map((i) => i.name);
    await expect.soft(page).toHaveURL(`${baseUrl}/items`);
  });

  await test.step("2. see the heading and the sign-in status", async () => {
    await expect.soft(items.level1Headings).toHaveCount(1);
    await expect.soft(items.level1Headings).toHaveText("Your items");
    await expect.soft(items.heading).toBeVisible();
    await expect.soft(items.userStatus).toHaveText(`Signed in as ${username}`);
    await expect.soft(items.items).toHaveText(before);
  });

  await test.step("3. add an item", async () => {
    await items.newItem.fill(name);
    const responsePromise = page.waitForResponse(
      (r) => r.url().endsWith("/api/items") && r.request().method() === "POST",
    );
    await items.addItem.click();
    const response = await responsePromise;
    checkRequestPayload(response.request().postDataJSON(), { name });
    expect.soft(response.status()).toBe(201);
    await expect.soft(items.newItem).toHaveValue("");
    await expect.soft(items.error).toBeHidden();
    await expect.soft(items.items).toHaveText([...before, name]);
  });

  await test.step("4. reload /items", async () => {
    const listLoaded = page.waitForResponse(isListLoad);
    await items.goto(baseUrl);
    await listLoaded;
    await expect.soft(items.level1Headings).toHaveCount(1);
    await expect.soft(items.level1Headings).toHaveText("Your items");
    await expect.soft(items.oldHeading).toHaveCount(0);
    await expect.soft(items.userStatus).toHaveText(`Signed in as ${username}`);
    await expect.soft(items.error).toBeHidden();
    await expect.soft(items.newItem).toHaveValue("");
    await expect.soft(items.items).toHaveText([...before, name]);
    await expect.soft(items.items.filter({ hasText: name })).toHaveCount(1);
    await expect.soft(items.items).toHaveCount(before.length + 1);
    const after = await items.items.allTextContents();
    expect.soft(after.slice(0, before.length)).toEqual(before);
    expect.soft(after[after.length - 1]).toBe(name);
  });
});
