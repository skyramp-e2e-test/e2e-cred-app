// The Items page heading reads "Saved items": the page on its own, and the sign-in-and-add-an-item journey.
import { test, expect, type Page } from "@playwright/test";
import { newSkyrampPlaywrightPage } from "@skyramp/skyramp";

// Signs in through the login form with the run's UI login.
async function signIn(page: Page) {
    await page.goto("/login");
    await page.getByLabel("Email").fill(process.env.SKYRAMP_UI_USERNAME!);
    await page.getByLabel("Password").fill(process.env.SKYRAMP_UI_PASSWORD!);
    await page.getByRole("button", { name: "Sign in" }).click();
}

test("Items page shows Saved items as its only level-1 heading", async ({ page: basePage }) => {
    const page = newSkyrampPlaywrightPage(basePage);
    await signIn(page);
    await expect(page).toHaveURL(/\/items$/);

    await expect(page.getByRole("heading", { level: 1 })).toHaveText(["Saved items"]);
    await expect(page.getByRole("heading", { level: 1, name: "Items", exact: true })).toHaveCount(0);
    await expect(page.getByTestId("nav-items")).toHaveText("Items");
    await expect(page).toHaveTitle("Items - E2E Cred App");
});

test("sign in, see the Saved items page, and add an item", async ({ page: basePage, request }) => {
    const page = newSkyrampPlaywrightPage(basePage);
    const itemName = `j1-item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const heading = page.getByRole("heading", { level: 1 });
    const status = page.getByTestId("user-status");
    const items = page.getByTestId("items-list").getByTestId("item");
    const error = page.getByTestId("item-error");
    let before: string[] = [];

    // The app has no route to delete an item: the item this test adds stays (named j1-item-<timestamp>).
    await test.step("1. sign in through the login form", async () => {
        await signIn(page);
        await expect.soft(page).toHaveURL(/\/items$/);
    });

    await test.step("2. the Items page shows Saved items and who is signed in", async () => {
        await expect.soft(heading).toHaveText(["Saved items"]);
        await expect.soft(status).toHaveText("Signed in as test@example.com");
        const res = await request.get("/api/items");
        before = (await res.json()).map((item: { name: string }) => item.name);
        await expect.soft(items).toHaveText(before);
    });

    await test.step("3. add an item", async () => {
        await page.getByLabel("New item").fill(itemName);
        const posted = page.waitForRequest((r) => r.url().endsWith("/api/items") && r.method() === "POST");
        await page.getByTestId("add-item-submit").click();
        expect.soft((await posted).postDataJSON()).toEqual({ name: itemName });
        // The new item is the last entry of the list: the order is what this checks.
        await expect.soft.poll(async () => (await items.allTextContents()).at(-1)).toBe(itemName);
        await expect.soft(items.filter({ hasText: itemName })).toHaveCount(1);
        await expect.soft(page.getByTestId("item-name-input")).toHaveValue("");
        await expect.soft(error).toBeHidden();
    });

    await test.step("4. after a reload the heading and the list are the same", async () => {
        await page.reload();
        await expect.soft(heading).toHaveText(["Saved items"]);
        await expect.soft(status).toHaveText("Signed in as test@example.com");
        // The new item is the last entry of the list: the order is what this checks.
        await expect.soft.poll(async () => (await items.allTextContents()).at(-1)).toBe(itemName);
        const after = await items.allTextContents();
        // Every previously saved item, in id order, comes before the new one.
        expect.soft(after.slice(0, before.length)).toEqual(before);
        await expect.soft(error).toBeHidden();
    });
});
