// The Items page (/items) after sign-in: its heading reads "Saved items", and the page still
// shows who is signed in and adds items under it.
import { expect, test } from "@playwright/test";
import { newSkyrampPlaywrightPage } from "@skyramp/skyramp";
import { ItemsPage, LoginPage, testUser } from "../pages/items-app";

test.describe("Items page", () => {
  let items: ItemsPage;

  test.beforeEach(async ({ page: rawPage }, testInfo) => {
    const page = newSkyrampPlaywrightPage(rawPage, testInfo);
    const login = new LoginPage(page);
    const { email, password } = testUser();
    await login.goto();
    await login.signIn(email, password);
    items = new ItemsPage(page);
    await items.expectLoaded();
  });

  test("main heading reads exactly Saved items", async ({ page }) => {
    await expect(items.heading).toHaveCount(1);
    await expect(items.heading).toHaveText("Saved items", { useInnerText: true });
    // The old heading text is gone.
    await expect(page.getByRole("heading", { level: 1, name: "Items", exact: true })).toHaveCount(0);
  });

  test("shows the signed-in user and adds an item that stays after reload", async ({ page }) => {
    const { email } = testUser();
    const name = `saved-item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    await test.step("status names the signed-in user", async () => {
      await expect(items.userStatus).toHaveText(`Signed in as ${email}`);
    });

    await test.step("adding an item appends it to the list", async () => {
      const request = page.waitForRequest((r) => r.method() === "POST" && new URL(r.url()).pathname === "/api/items");
      await items.add(name);
      expect((await request).postDataJSON()).toEqual({ name });
      await expect.poll(async () => (await items.itemNames()).at(-1)).toBe(name);
      await expect(items.newItem).toHaveValue("");
      await expect(items.error).toBeHidden();
    });

    await test.step("the item is still listed after a reload", async () => {
      await page.reload();
      await expect(items.heading).toHaveText("Saved items");
      await expect(items.item(name)).toHaveCount(1);
      await expect.poll(async () => (await items.itemNames()).at(-1)).toBe(name);
    });
  });
});
