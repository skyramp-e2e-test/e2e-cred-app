import { test, expect } from "@playwright/test";
import { checkRequestPayload, newSkyrampPlaywrightPage } from "@skyramp/skyramp";
import { signIn, uiLogin } from "../support/sign-in";

test("sign in and add an item on the Items page under the Your items heading", async ({ page }) => {
  page = newSkyrampPlaywrightPage(page);
  const { email, password } = uiLogin();
  const itemName = `heading journey item ${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const heading = page.getByRole("heading", { name: "Your items", exact: true });
  const items = page.getByTestId("item");
  let before: string[] = [];

  await test.step("1. sign in on /login and land on /items", async () => {
    await signIn(page, email, password);
    await expect.soft(page).toHaveURL(/\/items$/);
  });

  await test.step("2. see the Your items heading and the sign-in status", async () => {
    await expect.soft(page.getByRole("heading", { level: 1 })).toHaveText("Your items");
    await expect.soft(heading).toBeVisible();
    await expect.soft(page.getByRole("heading", { name: "Items", exact: true })).toHaveCount(0);
    await expect.soft(page.getByTestId("nav-items")).toHaveText("Items");
    await expect.soft(page.getByTestId("user-status")).toHaveText(`Signed in as ${email}`);
    // Wait until the page shows what the API holds before taking the list.
    const stored = (await (await page.request.get("/api/items")).json()) as { name: string }[];
    await expect(items).toHaveCount(stored.length);
    before = await items.allTextContents();
  });

  await test.step("3. add a uniquely named item", async () => {
    await page.getByLabel("New item").fill(itemName);
    const responsePromise = page.waitForResponse(
      (r) => r.url().endsWith("/api/items") && r.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Add item" }).click();
    const response = await responsePromise;
    checkRequestPayload(response.request().postDataJSON(), { name: itemName });
    expect.soft(response.status()).toBe(201);

    await expect.soft(items).toHaveCount(before.length + 1);
    // Order is what this checks: the new item is the last entry.
    await expect.soft(items).toHaveText([...before, itemName]);
    await expect.soft(items.filter({ hasText: itemName })).toHaveCount(1);
    await expect.soft(page.getByTestId("item-error")).toBeHidden();
    await expect.soft(page.getByLabel("New item")).toHaveValue("");
    await expect.soft(heading).toBeVisible();
  });

  await test.step("outcome: after a reload the list keeps the earlier items in order then the new one", async () => {
    await page.reload();
    await expect(heading).toBeVisible();
    await expect(page.getByTestId("user-status")).toHaveText(`Signed in as ${email}`);
    await expect(items).toHaveCount(before.length + 1);
    await expect(items).toHaveText([...before, itemName]);
    await expect(page.getByLabel("New item")).toHaveValue("");
    await expect(page.getByTestId("item-error")).toBeHidden();
  });
});
