import { test, expect } from "@playwright/test";
import { newSkyrampPlaywrightPage } from "@skyramp/skyramp";
import { LoginPage, uiLogin } from "../pages/login-page";
import { ItemsPage } from "../pages/items-page";

test('Items page shows the level-1 heading "Saved items" after sign-in', async ({ page: rawPage }) => {
  const page = newSkyrampPlaywrightPage(rawPage);
  const { email, password } = uiLogin();
  const login = new LoginPage(page);
  const items = new ItemsPage(page);

  await test.step("sign in on /login and land on /items", async () => {
    await login.goto();
    await login.signIn(email, password);
  });

  await test.step("the level-1 heading reads exactly \"Saved items\"", async () => {
    await expect(items.heading).toHaveCount(1);
    await expect(items.heading).toHaveText("Saved items");
    await expect(items.headingNamed("Saved items")).toBeVisible();
  });

  await test.step("no level-1 heading reads \"Items\"", async () => {
    await expect(items.headingNamed("Items")).toHaveCount(0);
  });
});
