// Browser tests of the Items page heading, recorded with the Skyramp walk helper and fitted to this package.
import { test, expect, newSkyrampPlaywrightPage } from "@skyramp/skyramp";
import type { Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import path from "node:path";

const pageTimeout = 15000;
const baseUrl = process.env.SKYRAMP_TEST_SERVICE_URL_UI || process.env.SKYRAMP_TEST_BASE_URL || "http://localhost:3000";
const repoRoot = path.resolve(__dirname, "../../../..");

function credentials(): { username: string; password: string } {
  const username = process.env.SKYRAMP_UI_USERNAME;
  const password = process.env.SKYRAMP_UI_PASSWORD;
  if (!username || !password) {
    throw new Error("SKYRAMP_UI_USERNAME and SKYRAMP_UI_PASSWORD must be set: these tests sign in through /login");
  }
  return { username, password };
}

async function signIn(page: Page, username: string, password: string) {
  await page.goto(`${baseUrl}/login`);
  await page.getByTestId("email-input").fill(username);
  await page.getByTestId("password-input").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test.use({ viewport: { width: 1280, height: 900 } });

test("the Items page shows the single heading Items list after signing in", async ({ page }) => {
  page.setDefaultTimeout(pageTimeout);
  page = newSkyrampPlaywrightPage(page);
  const { username, password } = credentials();

  await signIn(page, username, password);
  await expect(page).toHaveURL(`${baseUrl}/items`);
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toHaveCount(1);
  await expect(heading).toHaveText("Items list", { useInnerText: true });
  await expect(page.getByRole("heading", { level: 1, name: "Items", exact: true })).toHaveCount(0);
  await expect(page.getByTestId("user-status")).toHaveText(`Signed in as ${username}`);
});

test.describe("journey", () => {
  const itemName = `J1 item ${Date.now()}`;

  test.afterAll(() => {
    // The app has no route that deletes an item: remove the one this test added from the compose database.
    try {
      execFileSync("docker", ["compose", "exec", "-T", "db", "psql", "-U", "app", "-d", "app", "-c",
        `DELETE FROM items WHERE name = '${itemName.replace(/'/g, "''")}'`], { cwd: repoRoot, stdio: "ignore" });
    } catch (e) {
      console.warn(`could not remove item ${itemName}: ${(e as Error).message}`);
    }
  });

  test("sign in, open the items list and add an item", async ({ page }) => {
    test.setTimeout(60000);
    page.setDefaultTimeout(pageTimeout);
    page = newSkyrampPlaywrightPage(page);
    const { username, password } = credentials();
    const heading = page.getByRole("heading", { level: 1 });
    const newItemInput = page.getByLabel("New item");
    const items = page.getByTestId("item");

    await test.step("1. sign in on /login", async () => {
      await signIn(page, username, password);
      await expect.soft(page).toHaveURL(`${baseUrl}/items`);
    });

    await test.step("2. view the Items page", async () => {
      await expect.soft(heading).toHaveCount(1);
      await expect.soft(heading).toHaveText("Items list", { useInnerText: true });
      await expect.soft(page.getByTestId("user-status")).toHaveText(`Signed in as ${username}`);
    });

    await test.step("3. add an item", async () => {
      await newItemInput.fill(itemName);
      const posted = page.waitForResponse((r) => r.url() === `${baseUrl}/api/items` && r.request().method() === "POST");
      await page.getByRole("button", { name: "Add item" }).click();
      const res = await posted;
      expect.soft(res.status()).toBe(201);
      expect.soft(res.request().postDataJSON()).toEqual({ name: itemName });
      await expect.soft(items.filter({ hasText: itemName })).toHaveCount(1);
      await expect.soft(newItemInput).toHaveValue("");
      await expect.soft(page.getByTestId("item-error")).toBeHidden();
    });

    await test.step("4. reload the Items page", async () => {
      const listed = page.waitForResponse((r) => r.url() === `${baseUrl}/api/items` && r.request().method() === "GET");
      await page.reload();
      const apiItems = (await (await listed).json()) as Array<{ id: number; name: string }>;
      await expect.soft(heading).toHaveCount(1);
      await expect.soft(heading).toHaveText("Items list", { useInnerText: true });
      await expect.soft(page.getByTestId("user-status")).toHaveText(`Signed in as ${username}`);
      const ids = apiItems.map((i) => i.id);
      expect.soft(ids).toEqual([...ids].sort((a, b) => a - b));
      await expect.soft(items).toHaveText(apiItems.map((i) => i.name));
      expect.soft(apiItems.map((i) => i.name).at(-1)).toBe(itemName);
      await expect.soft(items.filter({ hasText: itemName })).toHaveCount(1);
      await expect.soft(page.getByTestId("item-error")).toBeHidden();
      await expect.soft(newItemInput).toHaveValue("");
    });
  });
});
