import { test, expect, newSkyrampPlaywrightPage } from "@skyramp/skyramp";
import { ItemsPage, LoginPage, requiredEnv } from "../pages/app-pages";

test.describe("Items page heading", () => {
  test("signed in, /items shows one level-1 heading reading exactly Items list", async ({ page }) => {
    test.setTimeout(60000);
    page = newSkyrampPlaywrightPage(page);
    const email = requiredEnv("SKYRAMP_UI_USERNAME");
    const login = new LoginPage(page);
    const items = new ItemsPage(page);

    await test.step("sign in on /login", async () => {
      await login.goto();
      await login.signInAs(email, requiredEnv("SKYRAMP_UI_PASSWORD"));
      await expect(page).toHaveURL(/\/items$/);
      await expect(items.userStatus).toHaveText(`Signed in as ${email}`);
    });

    await test.step("read the level-1 heading on /items", async () => {
      await expect(items.levelOneHeadings).toHaveCount(1);
      await expect(items.levelOneHeadings).toHaveText("Items list");
      await expect(items.levelOneHeadings).toHaveCount(1);
      await expect(items.heading("Items")).toHaveCount(0);
    });
  });

  test("not signed in, /items shows one level-1 heading reading exactly Items list", async ({ page }) => {
    test.setTimeout(60000);
    page = newSkyrampPlaywrightPage(page);
    const items = new ItemsPage(page);

    await items.goto();
    await expect(items.userStatus).toHaveText("You are not signed in.");
    await expect(items.levelOneHeadings).toHaveCount(1);
    await expect(items.levelOneHeadings).toHaveText("Items list");
    await expect(items.levelOneHeadings).toHaveCount(1);
    await expect(items.heading("Items")).toHaveCount(0);
  });
});
