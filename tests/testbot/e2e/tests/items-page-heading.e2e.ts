import { test, expect } from "@playwright/test";
import { newSkyrampPlaywrightPage } from "@skyramp/skyramp";
import { signIn, uiLogin } from "../support/sign-in";

test("the Items page shows its heading as Your items, not Items", async ({ page }) => {
  page = newSkyrampPlaywrightPage(page);
  const { email, password } = uiLogin();

  await signIn(page, email, password);

  // The page's one level-1 heading reads exactly "Your items".
  const h1 = page.getByRole("heading", { level: 1 });
  await expect(h1).toHaveCount(1);
  await expect(h1).toHaveText("Your items");
  await expect(page.getByRole("heading", { name: "Your items", exact: true })).toBeVisible();

  // The old heading text is gone; "Items" survives only as the nav link.
  await expect(page.getByRole("heading", { name: "Items", exact: true })).toHaveCount(0);
  await expect(page.getByTestId("nav-items")).toHaveText("Items");
  await expect(page.getByRole("link", { name: "Items", exact: true })).toBeVisible();
});
