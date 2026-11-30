// Started from a Skyramp walk recording (skyramp generate ui rest, v1.3.52) of the sign-in journey on /items.
import { test, checkRequestPayload, expect, getBaseUrl, newSkyrampPlaywrightPage } from '@skyramp/skyramp';

const pageTimeout = 15000;

// URL for test requests
const baseUrl = getBaseUrl("SKYRAMP_TEST_BASE_URL", "http://localhost:3000");

test.use({
    viewport: { width: 1280, height: 900 },
});

// The test user the app seeds at start-up; supplied to the run as its login variables.
function loginCredentials(): { email: string; password: string } {
    const email = process.env.SKYRAMP_UI_USERNAME;
    const password = process.env.SKYRAMP_UI_PASSWORD;
    if (!email || !password) {
        throw new Error("SKYRAMP_UI_USERNAME and SKYRAMP_UI_PASSWORD must be set: this test signs in as the seeded test user");
    }
    return { email, password };
}

test.describe('Items page heading', () => {
    test('signed-in user sees All items, adds an item and it stays after a reload', async ({ page }) => {
        test.setTimeout(60000);
        page.setDefaultTimeout(pageTimeout);
        // Wrap playwright page with Skyramp page
        page = newSkyrampPlaywrightPage(page);

        const { email, password } = loginCredentials();
        const itemName = `Walk item ${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
        const expectedPayload = { name: itemName };
        const items = page.getByTestId("items-list").getByTestId("item");

        await test.step('1. open the home page and follow the Login link', async () => {
            await page.goto(`${baseUrl}/`);
            await page.getByTestId("nav-login").click();
            await expect(page).toHaveURL(`${baseUrl}/login`);
            await expect.soft(page.getByRole("heading", { exact: true, name: "Sign in" })).toHaveText("Sign in");
        });

        await test.step('2. sign in as the seeded test user', async () => {
            await page.getByLabel("Email").fill(email);
            await page.getByLabel("Password").fill(password);
            await page.getByRole("button", { name: "Sign in" }).click();
            await expect(page).toHaveURL(`${baseUrl}/items`);
        });

        await test.step('3. the items page shows the All items heading', async () => {
            await expect.soft(page.getByRole("heading", { level: 1 })).toHaveText("All items");
            await expect.soft(page.getByRole("heading", { exact: true, name: "All items" })).toBeVisible();
            await expect.soft(page.getByRole("heading", { exact: true, name: "Items" })).toHaveCount(0);
            // The nav link keeps its "Items" label; it is a link, not a heading.
            await expect.soft(page.getByTestId("nav-items")).toHaveText("Items");
            await expect.soft(page.getByTestId("user-status")).toHaveText(`Signed in as ${email}`);
        });

        await test.step('4. add a new item', async () => {
            await page.getByLabel("New item").fill(itemName);
            const responsePromise = page.waitForResponse((r) => r.url().endsWith("/api/items") && r.request().method() === "POST");
            await page.getByRole("button", { name: "Add item" }).click();
            const response = await responsePromise;
            // Validate request payload
            checkRequestPayload(response.request().postDataJSON(), expectedPayload);
            expect.soft(response.status()).toBe(201);
            await expect.soft(items.filter({ hasText: itemName })).toHaveText([itemName]);
            await expect.soft(page.getByLabel("New item")).toHaveValue("");
            await expect.soft(page.getByTestId("item-error")).toBeHidden();
        });

        await test.step('5. reload: heading, item and sign-in persist', async () => {
            await page.reload();
            await expect(page.getByRole("heading", { level: 1 })).toHaveText("All items");
            await expect(page.getByRole("heading", { exact: true, name: "Items" })).toHaveCount(0);
            await expect(page.getByTestId("user-status")).toHaveText(`Signed in as ${email}`);
            await expect(items.filter({ hasText: itemName })).toHaveText([itemName]);
            // The list is ordered by id, so the item just added is its last entry.
            await expect.poll(async () => (await items.allTextContents()).slice(-1)).toEqual([itemName]);
            await expect(page.getByLabel("New item")).toHaveValue("");
            await expect(page.getByTestId("item-error")).toBeHidden();
        });
    });

    test('signed-out visitor sees All items on the items page', async ({ browser }) => {
        const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        try {
            let page = await context.newPage();
            page.setDefaultTimeout(pageTimeout);
            // Wrap playwright page with Skyramp page
            page = newSkyrampPlaywrightPage(page);

            await page.goto(`${baseUrl}/items`);
            await expect(page.getByRole("heading", { level: 1 })).toHaveText("All items");
            await expect(page.getByRole("heading", { exact: true, name: "All items" })).toBeVisible();
            await expect(page.getByRole("heading", { exact: true, name: "Items" })).toHaveCount(0);
            await expect(page.getByTestId("user-status")).toHaveText("You are not signed in.");
        } finally {
            await context.close();
        }
    });
});
