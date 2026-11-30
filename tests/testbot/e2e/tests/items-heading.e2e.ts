// Browser tests of the items page heading ("Your items", public/items.html).
// Recorded with the Skyramp walk helper, then strengthened to each case's expected outcome.
import { test, checkRequestPayload, expect, getBaseUrl, newSkyrampPlaywrightPage } from '@skyramp/skyramp';
import type { Page } from '@playwright/test';

const pageTimeout = 15000;

// URL for test requests
const baseUrl = getBaseUrl("SKYRAMP_TEST_BASE_URL", "http://localhost:3000");

// Items the page adds cannot be deleted through the app (it has no delete route), so every name starts
// with this prefix: .skyramp/cleanup/items-heading.sh removes them afterwards.
const ITEM_PREFIX = "Heading check item";

test.use({
    viewport: { width: 1280, height: 900 },
});

function uniqueItemName(label: string): string {
    return `${ITEM_PREFIX} ${label} ${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
}

function credentials(): { username: string; password: string } {
    const username = process.env.SKYRAMP_UI_USERNAME;
    const password = process.env.SKYRAMP_UI_PASSWORD;
    if (!username || !password) {
        throw new Error("SKYRAMP_UI_USERNAME and SKYRAMP_UI_PASSWORD must be set: these tests sign in through /login");
    }
    return { username, password };
}

// The items page's elements, located by role, label and test id.
function itemsPage(page: Page) {
    return {
        heading: page.getByRole("heading", { name: "Your items", exact: true }),
        level1Headings: page.getByRole("heading", { level: 1 }),
        oldHeading: page.getByRole("heading", { name: "Items", exact: true }),
        userStatus: page.getByTestId("user-status"),
        newItemInput: page.getByLabel("New item"),
        addItemButton: page.getByRole("button", { name: "Add item" }),
        itemError: page.getByTestId("item-error"),
        items: page.getByTestId("item"),
        item: (name: string) => page.getByTestId("item").filter({ hasText: name }),
    };
}

async function signIn(page: Page) {
    const { username, password } = credentials();
    await page.goto(`${baseUrl}/login`);
    await page.getByLabel("Email").fill(username);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(`${baseUrl}/items`);
}

// The page has exactly one h1, it reads exactly "Your items", and no heading reads exactly "Items".
async function expectYourItemsHeading(page: Page, soft = false) {
    const e = soft ? expect.soft : expect;
    const p = itemsPage(page);
    await e(p.level1Headings).toHaveCount(1);
    await e(p.level1Headings).toHaveText("Your items");
    await e(p.heading).toBeVisible();
    await e(p.oldHeading).toHaveCount(0);
}

// Adds an item through the form, checking the request body the page sends.
async function addItem(page: Page, name: string) {
    const p = itemsPage(page);
    await p.newItemInput.fill(name);
    const responsePromise = page.waitForResponse(
        (r) => r.url().endsWith("/api/items") && r.request().method() === "POST",
    );
    await p.addItemButton.click();
    const response = await responsePromise;
    // Validate request payload
    checkRequestPayload(response.request().postDataJSON(), { name });
}

test.describe("items page heading", () => {
    test.beforeEach(async ({ page }) => {
        page.setDefaultTimeout(pageTimeout);
    });

    test("signed-in user sees the heading Your items on /items", async ({ page }) => {
        // Wrap playwright page with Skyramp page
        page = newSkyrampPlaywrightPage(page);
        await signIn(page);
        await expectYourItemsHeading(page);
    });

    test("signed-out user sees the heading Your items on /items", async ({ browser }) => {
        const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        try {
            expect(await context.cookies()).toHaveLength(0);
            let page = await context.newPage();
            page.setDefaultTimeout(pageTimeout);
            // Wrap playwright page with Skyramp page
            page = newSkyrampPlaywrightPage(page);
            await page.goto(`${baseUrl}/items`);
            await expectYourItemsHeading(page);
            await expect(itemsPage(page).userStatus).toHaveText("You are not signed in.");
        } finally {
            await context.close();
        }
    });

    test("heading stays Your items after adding an item and after reload", async ({ page }) => {
        // Wrap playwright page with Skyramp page
        page = newSkyrampPlaywrightPage(page);
        const p = itemsPage(page);
        const name = uniqueItemName("add");
        await signIn(page);
        await expect(p.userStatus).not.toHaveText("");

        await addItem(page, name);
        await expect(p.item(name)).toHaveText(name);
        await expect.poll(async () => (await p.items.allTextContents()).at(-1)).toBe(name);
        await expectYourItemsHeading(page);

        await page.reload();
        await expect(p.item(name)).toHaveText(name);
        await expect.poll(async () => (await p.items.allTextContents()).at(-1)).toBe(name);
        await expectYourItemsHeading(page);
    });

    test("journey: sign in, see my items page, add an item", async ({ page }) => {
        // Wrap playwright page with Skyramp page
        page = newSkyrampPlaywrightPage(page);
        const p = itemsPage(page);
        const { username } = credentials();
        const name = `J1 item ${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
        const signedInText = `Signed in as ${username}`;

        await test.step("1. sign in through /login", async () => {
            await signIn(page);
        });

        await test.step("2. see the items page after the redirect", async () => {
            await expectYourItemsHeading(page, true);
            await expect.soft(p.userStatus).toHaveText(signedInText);
            await expect.soft(page).toHaveTitle("Items - E2E Cred App");
        });

        let before: string[] = [];
        await test.step("3. add an item", async () => {
            before = await (await page.request.get(`${baseUrl}/api/items`)).json().then((rows: { name: string }[]) => rows.map((r) => r.name));
            await addItem(page, name);
            await expect.soft(p.item(name)).toHaveText(name);
            await expect.poll(async () => (await p.items.allTextContents()).at(-1)).toBe(name);
            await expect.soft(p.itemError).toBeHidden();
            await expect.soft(p.newItemInput).toHaveValue("");
            await expectYourItemsHeading(page, true);
        });

        await test.step("4. reload the items page", async () => {
            await page.reload();
            await expectYourItemsHeading(page, true);
            await expect.soft(p.userStatus).toHaveText(signedInText);
            await expect.soft(p.item(name)).toHaveText(name);
            await expect.poll(async () => (await p.items.allTextContents()).at(-1)).toBe(name);
            await expect.soft(p.newItemInput).toHaveValue("");
            await expect.soft(p.addItemButton).toBeVisible();
            await expect.soft(p.itemError).toBeHidden();
            // Every item listed before the add is still listed, above the new one, in creation order.
            const shown = await p.items.allTextContents();
            const indexes = before.map((n) => shown.indexOf(n));
            expect.soft(indexes.every((i) => i >= 0)).toBe(true);
            expect.soft(indexes).toEqual([...indexes].sort((a, b) => a - b));
            expect.soft(shown.indexOf(name)).toBe(shown.length - 1);
        });
    });

    test("journey: open the items page without signing in", async ({ browser }) => {
        const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        try {
            let page = await context.newPage();
            page.setDefaultTimeout(pageTimeout);
            // Wrap playwright page with Skyramp page
            page = newSkyrampPlaywrightPage(page);
            const p = itemsPage(page);
            const itemsLink = page.getByRole("link", { name: "Items", exact: true });

            await test.step("1. open the home page with no session cookie", async () => {
                expect(await context.cookies()).toHaveLength(0);
                await page.goto(`${baseUrl}/`);
                await expect.soft(p.userStatus).toHaveText("You are not signed in.");
                await expect.soft(itemsLink).toBeVisible();
            });

            await test.step("2. click the Items link in the nav", async () => {
                await itemsLink.click();
                await expect(page).toHaveURL(`${baseUrl}/items`);
                await expectYourItemsHeading(page, true);
                await expect.soft(p.userStatus).toHaveText("You are not signed in.");
                await expect.soft(p.newItemInput).toBeVisible();
                await expect.soft(p.addItemButton).toBeVisible();
                await expect.soft(p.itemError).toBeHidden();
                await expect.soft(page.getByTestId("items-list")).toBeAttached();
            });
        } finally {
            await context.close();
        }
    });
});
