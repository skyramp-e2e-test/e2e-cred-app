import { test, expect, checkRequestPayload, newSkyrampPlaywrightPage } from "@skyramp/skyramp";
import { ItemsPage, LoginPage, requiredEnv } from "../pages/app-pages";

test("sign in, open the Items list and add an item", async ({ page }) => {
  test.setTimeout(90000);
  page = newSkyrampPlaywrightPage(page);
  const email = requiredEnv("SKYRAMP_UI_USERNAME");
  const login = new LoginPage(page);
  const items = new ItemsPage(page);
  const newName = `J1 item ${Date.now()}`;
  let countBefore = 0;
  let namesBefore: string[] = [];

  await test.step("1. sign in on /login and land on /items", async () => {
    await login.goto();
    const listLoaded = page.waitForResponse(
      (r) => r.url().endsWith("/api/items") && r.request().method() === "GET",
    );
    await login.signInAs(email, requiredEnv("SKYRAMP_UI_PASSWORD"));
    await expect(page).toHaveURL(/\/items$/);
    namesBefore = ((await (await listLoaded).json()) as { name: string }[]).map((item) => item.name);
    countBefore = namesBefore.length;
  });

  await test.step("2. the Items page heading reads Items list", async () => {
    await expect.soft(items.heading("Items list")).toBeVisible();
    await expect.soft(items.levelOneHeadings).toHaveText("Items list");
    await expect.soft(items.levelOneHeadings).toHaveCount(1);
    await expect.soft(items.heading("Items")).toHaveCount(0);
    await expect.soft(items.userStatus).toHaveText(`Signed in as ${email}`);
  });

  await test.step("3. add an item", async () => {
    await expect(items.items).toHaveCount(countBefore);
    await items.newItem.fill(newName);
    const created = page.waitForResponse(
      (r) => r.url().endsWith("/api/items") && r.request().method() === "POST",
    );
    await items.addItem.click();
    const response = await created;
    checkRequestPayload(response.request().postDataJSON(), { name: newName });
    expect.soft(response.status()).toBe(201);
    await expect.soft(items.items).toHaveCount(countBefore + 1);
    await expect.soft(items.items).toHaveText([...namesBefore, newName]);
    await expect.soft(items.newItem).toHaveValue("");
    await expect.soft(items.itemError).toBeHidden();
  });

  await test.step("4. reload /items and see the heading and the new item", async () => {
    await items.goto();
    await expect(items.levelOneHeadings).toHaveText("Items list");
    await expect(items.levelOneHeadings).toHaveCount(1);
    await expect(items.heading("Items")).toHaveCount(0);
    await expect(items.userStatus).toHaveText(`Signed in as ${email}`);
    await expect(items.items).toHaveCount(countBefore + 1);
    await expect(items.items).toHaveText([...namesBefore, newName]);
    await expect(items.itemError).toBeHidden();
    await expect(items.newItem).toHaveValue("");
  });
});
