// The Items page (/items) shows the main heading "Saved items".
import { test, expect, type Page } from "@playwright/test";
import { newSkyrampPlaywrightPage } from "@skyramp/skyramp";

const USERNAME = process.env.SKYRAMP_UI_USERNAME as string;
const PASSWORD = process.env.SKYRAMP_UI_PASSWORD as string;

class ItemsPage {
  constructor(private readonly page: Page) {}
  heading() {
    return this.page.getByRole("heading", { level: 1 });
  }
  oldHeading() {
    return this.page.getByRole("heading", { level: 1, name: "Items", exact: true });
  }
  navItems() {
    return this.page.getByTestId("nav-items");
  }
  userStatus() {
    return this.page.getByTestId("user-status");
  }
  nameInput() {
    return this.page.getByTestId("item-name-input");
  }
  addButton() {
    return this.page.getByTestId("add-item-submit");
  }
  items() {
    return this.page.getByTestId("items-list").getByTestId("item");
  }
  error() {
    return this.page.getByTestId("item-error");
  }
}

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByTestId("email-input").fill(USERNAME);
  await page.getByTestId("password-input").fill(PASSWORD);
  await page.getByTestId("login-submit").click();
  await expect(page).toHaveURL(/\/items$/);
}

test("Items page shows the single level-1 heading Saved items after sign-in", async ({ page: rawPage }) => {
  const page = newSkyrampPlaywrightPage(rawPage);
  const items = new ItemsPage(page);
  await signIn(page);

  await expect(items.heading()).toHaveCount(1);
  await expect(items.heading()).toHaveText("Saved items", { useInnerText: true });
  await expect(items.oldHeading()).toHaveCount(0);
  await expect(items.navItems()).toHaveText("Items");
  await expect(items.navItems()).toHaveAttribute("href", "/items");
});

test("opening /items directly shows exactly one h1 reading Saved items", async ({ page: rawPage }) => {
  const page = newSkyrampPlaywrightPage(rawPage);
  const items = new ItemsPage(page);
  await page.goto("/items");

  await expect(items.heading()).toHaveCount(1);
  await expect(items.heading()).toHaveText("Saved items", { useInnerText: true });
});

test("sign in and add an item on the Saved items page", async ({ page: rawPage, request }) => {
  const page = newSkyrampPlaywrightPage(rawPage);
  const items = new ItemsPage(page);
  const newName = `journey item ${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  let before: string[] = [];

  await test.step("1. / - open Login from the nav", async () => {
    await page.goto("/");
    await page.getByRole("link", { name: "Login" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect.soft(page.getByRole("heading", { level: 1 })).toHaveText("Sign in");
  });

  await test.step("2. /login - sign in, land on Saved items", async () => {
    await page.getByLabel("Email").fill(USERNAME);
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/items$/);
    await expect.soft(items.heading()).toHaveCount(1);
    await expect.soft(items.heading()).toHaveText("Saved items", { useInnerText: true });
    await expect.soft(items.userStatus()).toHaveText(`Signed in as ${USERNAME}`);
  });

  await test.step("3. /items - add an item", async () => {
    before = ((await (await request.get("/api/items")).json()) as { name: string }[]).map((i) => i.name);
    await items.nameInput().fill(newName);
    await items.addButton().click();
    await expect(items.items().filter({ hasText: newName })).toHaveCount(1);
    // The order is what is checked here: the new item is the last entry.
    await expect.poll(async () => (await items.items().allInnerTexts()).at(-1)).toBe(newName);
    await expect.soft(items.nameInput()).toHaveValue("");
    await expect.soft(items.error()).toBeHidden();
  });

  await test.step("4. /items - reload; heading and the added item stay", async () => {
    await page.reload();
    await expect.soft(items.heading()).toHaveCount(1);
    await expect.soft(items.heading()).toHaveText("Saved items", { useInnerText: true });
    await expect.soft(items.userStatus()).toHaveText(`Signed in as ${USERNAME}`);
    // Items are listed in id order; ones other tests add meanwhile land after `before`.
    const shown = items.items();
    await expect(shown.filter({ hasText: newName })).toHaveCount(1);
    await expect.poll(async () => (await shown.allInnerTexts()).at(-1)).toBe(newName);
    const names = await shown.allInnerTexts();
    expect.soft(names.slice(0, before.length)).toEqual(before);
    expect.soft(names.filter((n) => n === newName)).toHaveLength(1);
    await expect.soft(items.error()).toBeHidden();
    await expect.soft(items.nameInput()).toHaveValue("");
  });
});
