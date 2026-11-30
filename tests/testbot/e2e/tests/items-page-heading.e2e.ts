// Started from a Skyramp walk draft (sign in through /login), its checks strengthened by hand.
import { test, expect } from "@playwright/test";
import { newSkyrampPlaywrightPage } from "@skyramp/skyramp";
import { ItemsPage, LoginPage, loginCredentials } from "../pages/app-pages";

test("Items page heading reads Your items after sign-in", async ({ page }) => {
  page = newSkyrampPlaywrightPage(page);
  const { email, password } = loginCredentials();
  const login = new LoginPage(page);
  const items = new ItemsPage(page);

  await test.step("sign in through /login", async () => {
    await login.goto();
    await expect(login.heading).toBeVisible();
    await login.signIn(email, password);
    await expect(page).toHaveURL(/\/items$/);
  });

  await test.step("read the level-1 heading on /items", async () => {
    await expect.soft(items.levelOneHeadings).toHaveCount(1);
    await expect.soft(items.levelOneHeadings).toHaveText("Your items");
    await expect.soft(items.heading).toBeVisible();
    await expect.soft(items.oldHeading).toHaveCount(0);
  });
});
