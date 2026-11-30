// Items page heading: /items shows "Your items" (public/items.html), signed in, signed out,
// and after the page script re-renders the list (add item, reload).
import {
    test,
    checkRequestPayload,
    expect,
    getBaseUrl,
    newSkyrampPlaywrightPage,
} from '@skyramp/skyramp';
import type { Page, Response } from '@playwright/test';

const pageTimeout = 15000;

const baseUrl = getBaseUrl('SKYRAMP_TEST_BASE_URL', 'http://localhost:3000');

test.use({
    viewport: { width: 1280, height: 900 },
});

function credentials(): { email: string; password: string } {
    const email = process.env.SKYRAMP_UI_USERNAME;
    const password = process.env.SKYRAMP_UI_PASSWORD;
    if (email === undefined || password === undefined) {
        throw new Error('SKYRAMP_UI_USERNAME and SKYRAMP_UI_PASSWORD must be set: these tests sign in through /login');
    }
    return { email, password };
}

function uniqueItemName(): string {
    return `Heading item ${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// Page object for /items.
class ItemsPage {
    constructor(readonly page: Page) {}

    get pageHeadings() {
        return this.page.getByRole('heading', { level: 1 });
    }

    get oldHeading() {
        return this.page.getByRole('heading', { name: 'Items', exact: true });
    }

    get userStatus() {
        return this.page.getByTestId('user-status');
    }

    get newItemInput() {
        return this.page.getByLabel('New item');
    }

    get addItemButton() {
        return this.page.getByRole('button', { name: 'Add item' });
    }

    get items() {
        return this.page.getByTestId('item');
    }

    get itemError() {
        return this.page.getByTestId('item-error');
    }

    itemNamed(name: string) {
        return this.page.getByTestId('items-list').getByText(name, { exact: true });
    }

    // Name of the last list entry: the list's order is what the add-item checks read.
    async lastItemName(): Promise<string | undefined> {
        return (await this.items.allTextContents()).at(-1);
    }

    async expectHeadingIsYourItems() {
        await expect(this.pageHeadings).toHaveCount(1);
        await expect(this.pageHeadings).toHaveText('Your items', { useInnerText: true });
        await expect(this.oldHeading).toHaveCount(0);
    }

    // Fills and submits the add-item form; returns the POST /api/items response.
    async addItem(name: string): Promise<Response> {
        await this.newItemInput.fill(name);
        const responsePromise = this.page.waitForResponse(
            (r) => r.url().endsWith('/api/items') && r.request().method() === 'POST',
        );
        await this.addItemButton.click();
        return responsePromise;
    }
}

// Signs in through the login form and lands on /items; returns the item names the list loaded with.
async function signIn(page: Page): Promise<string[]> {
    const { email, password } = credentials();
    await page.goto(`${baseUrl}/login`);
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(password);
    const itemsLoaded = page.waitForResponse(
        (r) => r.url().endsWith('/api/items') && r.request().method() === 'GET',
    );
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL(`${baseUrl}/items`);
    const loaded = (await (await itemsLoaded).json()) as { name: string }[];
    return loaded.map((i) => i.name);
}

test.describe('Items page heading', () => {
    test.beforeEach(async ({ page }) => {
        test.setTimeout(60000);
        page.setDefaultTimeout(pageTimeout);
    });

    test('sign in, open my items and add an item: heading reads Your items throughout', async ({ page }) => {
        page = newSkyrampPlaywrightPage(page);
        const { email, password } = credentials();
        const itemsPage = new ItemsPage(page);
        const name = uniqueItemName();
        let namesBefore: string[] = [];

        await test.step('1. / - open the Login page from the nav', async () => {
            await page.goto(`${baseUrl}/`);
            await page.getByTestId('nav-login').click();
            await expect.soft(page).toHaveURL(`${baseUrl}/login`);
            await expect.soft(page.getByRole('heading', { level: 1 })).toHaveText('Sign in');
        });

        await test.step('2. /login - sign in and land on /items', async () => {
            await page.getByLabel('Email').fill(email);
            await page.getByLabel('Password').fill(password);
            const itemsLoaded = page.waitForResponse(
                (r) => r.url().endsWith('/api/items') && r.request().method() === 'GET',
            );
            await page.getByRole('button', { name: 'Sign in', exact: true }).click();
            await page.waitForURL(`${baseUrl}/items`);
            namesBefore = ((await (await itemsLoaded).json()) as { name: string }[]).map((i) => i.name);
            await expect.soft(page.getByRole('heading', { name: 'Your items', exact: true })).toBeVisible();
            await expect.soft(itemsPage.pageHeadings).toHaveCount(1);
            await expect.soft(itemsPage.pageHeadings).toHaveText('Your items', { useInnerText: true });
            await expect.soft(itemsPage.oldHeading).toHaveCount(0);
            await expect.soft(itemsPage.userStatus).toHaveText(`Signed in as ${email}`);
        });

        await test.step('3. /items - add an item', async () => {
            const response = await itemsPage.addItem(name);
            checkRequestPayload(response.request().postDataJSON(), { name });
            expect.soft(response.status()).toBe(201);
            await expect.soft(itemsPage.newItemInput).toHaveValue('');
            await expect.soft.poll(() => itemsPage.lastItemName()).toBe(name);
            await expect.soft(itemsPage.itemNamed(name)).toHaveCount(1);
            await expect.soft(itemsPage.itemError).toBeHidden();
            await expect.soft(itemsPage.pageHeadings).toHaveCount(1);
            await expect.soft(itemsPage.pageHeadings).toHaveText('Your items', { useInnerText: true });
        });

        await test.step('4. /items - reload and see the heading, status and list', async () => {
            await page.reload();
            await expect.soft(itemsPage.pageHeadings).toHaveCount(1);
            await expect.soft(itemsPage.pageHeadings).toHaveText('Your items', { useInnerText: true });
            await expect.soft(itemsPage.oldHeading).toHaveCount(0);
            await expect.soft(itemsPage.userStatus).toHaveText(`Signed in as ${email}`);
            await expect.soft.poll(() => itemsPage.lastItemName()).toBe(name);
            await expect.soft(itemsPage.itemNamed(name)).toHaveCount(1);
            // Every item listed before the add is still listed, in its place.
            await expect
                .soft
                .poll(async () => (await itemsPage.items.allTextContents()).slice(0, namesBefore.length))
                .toEqual(namesBefore);
            await expect.soft(itemsPage.newItemInput).toHaveValue('');
            await expect.soft(itemsPage.itemError).toBeHidden();
        });
    });

    test('signed in, /items has exactly one level-1 heading reading Your items and none named Items', async ({ page }) => {
        page = newSkyrampPlaywrightPage(page);
        await signIn(page);
        await new ItemsPage(page).expectHeadingIsYourItems();
    });

    test('heading stays Your items after adding an item and after reloading /items', async ({ page }) => {
        page = newSkyrampPlaywrightPage(page);
        const itemsPage = new ItemsPage(page);
        const name = uniqueItemName();
        await signIn(page);

        const response = await itemsPage.addItem(name);
        checkRequestPayload(response.request().postDataJSON(), { name });
        expect(response.status()).toBe(201);
        await expect.poll(() => itemsPage.lastItemName()).toBe(name);
        await itemsPage.expectHeadingIsYourItems();

        await page.goto(`${baseUrl}/items`);
        await expect(itemsPage.itemNamed(name)).toHaveCount(1);
        await expect.poll(() => itemsPage.lastItemName()).toBe(name);
        await itemsPage.expectHeadingIsYourItems();
    });

    test('signed out, the Items nav link opens a page headed Your items', async ({ page }) => {
        page = newSkyrampPlaywrightPage(page);
        const itemsPage = new ItemsPage(page);
        await page.goto(`${baseUrl}/`);
        await page.getByTestId('nav-items').click();
        await expect(page).toHaveURL(`${baseUrl}/items`);
        await itemsPage.expectHeadingIsYourItems();
        await expect(itemsPage.userStatus).toHaveText('You are not signed in.');
    });
});
