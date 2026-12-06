import { test, expect, getBaseUrl, newSkyrampPlaywrightPage } from "@skyramp/skyramp";
import { ItemsPage } from "../pages/items-page";
import { LoginPage, uiCredentials } from "../pages/login-page";

const baseUrl = getBaseUrl("SKYRAMP_TEST_BASE_URL", "http://localhost:3000");

test.describe("items page heading", () => {
  test("signed-in user lands on /items with the heading Your items", async ({ page }) => {
    page = newSkyrampPlaywrightPage(page);
    const { username, password } = uiCredentials();
    const login = new LoginPage(page);
    const items = new ItemsPage(page);

    await login.goto(baseUrl);
    await login.signInAs(username, password);
    await expect(page).toHaveURL(`${baseUrl}/items`);
    await expect(items.userStatus).toHaveText(`Signed in as ${username}`);

    await expect(items.level1Headings).toHaveCount(1);
    await expect(items.level1Headings).toHaveText("Your items");
    await expect(items.oldHeading).toHaveCount(0);
  });

  test("signed-out visitor sees the heading Your items and the not-signed-in status", async ({ browser }) => {
    const context = await browser.newContext();
    try {
      expect(await context.cookies()).toEqual([]);
      const page = newSkyrampPlaywrightPage(await context.newPage());
      const items = new ItemsPage(page);

      await items.goto(baseUrl);
      await expect(page).toHaveURL(`${baseUrl}/items`);
      await expect(items.userStatus).toHaveText("You are not signed in.");
      await expect(items.level1Headings).toHaveCount(1);
      await expect(items.level1Headings).toHaveText("Your items");
      await expect(items.heading).toBeVisible();
      await expect(items.oldHeading).toHaveCount(0);
    } finally {
      await context.close();
    }
  });
});
