// Items page (/items) main heading reads "All items" (was "Items").
// Items cannot be deleted through the app (no delete route): tests that add one use a unique name and leave it behind.
import { test, checkRequestPayload, expect, getBaseUrl, newSkyrampPlaywrightPage } from '@skyramp/skyramp';
import type { Page } from '@playwright/test';

const baseUrl = getBaseUrl('SKYRAMP_TEST_BASE_URL', 'http://localhost:3000');

test.use({ viewport: { width: 1280, height: 900 } });

function credentials() {
  const email = process.env.SKYRAMP_UI_USERNAME;
  const password = process.env.SKYRAMP_UI_PASSWORD;
  if (!email || !password) {
    throw new Error('SKYRAMP_UI_USERNAME and SKYRAMP_UI_PASSWORD must be set: these tests sign in through /login');
  }
  return { email, password };
}

const mainHeading = (page: Page) => page.getByRole('heading', { level: 1 });
const oldHeading = (page: Page) => page.getByRole('heading', { name: 'Items', exact: true });
const userStatus = (page: Page) => page.getByTestId('user-status');
const itemsList = (page: Page) => page.getByTestId('items-list');
const newItemInput = (page: Page) => page.getByLabel('New item');
const itemError = (page: Page) => page.getByTestId('item-error');

async function signIn(page: Page) {
  const { email, password } = credentials();
  await page.goto(`${baseUrl}/login`);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(`${baseUrl}/items`);
}

async function addItem(page: Page, name: string) {
  await newItemInput(page).fill(name);
  const responsePromise = page.waitForResponse(
    (r) => r.url() === `${baseUrl}/api/items` && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Add item' }).click();
  const response = await responsePromise;
  checkRequestPayload(response.request().postDataJSON(), { name });
  return response;
}

test.describe('Items page heading', () => {
  test.beforeEach(async ({ page }) => {
    page.setDefaultTimeout(15000);
  });

  test('sign in, open the items list and add an item', async ({ page: rawPage }) => {
    const page = newSkyrampPlaywrightPage(rawPage);
    const name = `journey-item-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;

    await test.step('1. sign in through /login and land on /items', async () => {
      await signIn(page);
    });

    await test.step('2. items page shows the "All items" heading for the signed-in user', async () => {
      await expect.soft(page.getByRole('heading', { name: 'All items', exact: true })).toBeVisible();
      await expect.soft(mainHeading(page)).toHaveText('All items');
      await expect.soft(userStatus(page)).toHaveText('Signed in as test@example.com');
    });

    await test.step('3. add an item through the New item form', async () => {
      const response = await addItem(page, name);
      expect.soft(response.status()).toBe(201);
      await expect.soft(itemsList(page).getByText(name, { exact: true })).toBeVisible();
      await expect.soft(newItemInput(page)).toHaveValue('');
      await expect.soft(itemError(page)).toBeHidden();
    });

    await test.step('4. reload /items: heading, status and the added item hold', async () => {
      await page.reload();
      await expect.soft(page.getByRole('heading', { name: 'All items', exact: true })).toBeVisible();
      await expect.soft(mainHeading(page)).toHaveText('All items');
      await expect.soft(oldHeading(page)).toHaveCount(0);
      await expect.soft(userStatus(page)).toHaveText('Signed in as test@example.com');
      await expect.soft(itemsList(page).getByText(name, { exact: true })).toHaveCount(1);
      // The list is ordered by id; this test's item is the newest one it made (the order is what is checked).
      await expect
        .configure({ soft: true })
        .poll(async () => (await itemsList(page).getByTestId('item').allTextContents()).at(-1))
        .toBe(name);
      await expect.soft(newItemInput(page)).toHaveValue('');
      await expect.soft(itemError(page)).toBeHidden();
    });
  });

  test('signed-in user sees the level-1 heading "All items", not "Items"', async ({ page: rawPage }) => {
    const page = newSkyrampPlaywrightPage(rawPage);
    await signIn(page);
    await expect(userStatus(page)).toHaveText('Signed in as test@example.com');
    await expect(mainHeading(page)).toHaveText('All items');
    await expect(oldHeading(page)).toHaveCount(0);
  });

  test('heading still reads "All items" after adding an item and reloading', async ({ page: rawPage }) => {
    const page = newSkyrampPlaywrightPage(rawPage);
    const name = `heading-reload-item-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
    await signIn(page);
    await addItem(page, name);
    await expect(itemsList(page).getByText(name, { exact: true })).toBeVisible();
    await page.reload();
    await expect(itemsList(page).getByText(name, { exact: true })).toHaveCount(1);
    await expect(mainHeading(page)).toHaveText('All items');
    await expect(oldHeading(page)).toHaveCount(0);
  });

  test('signed-out visitor sees the "All items" heading, the not-signed-in status and the Items nav link', async ({
    page: rawPage,
  }) => {
    const page = newSkyrampPlaywrightPage(rawPage);
    await page.goto(`${baseUrl}/items`);
    await expect.soft(page.getByRole('heading', { name: 'All items', exact: true })).toBeVisible();
    await expect.soft(mainHeading(page)).toHaveText('All items');
    await expect.soft(oldHeading(page)).toHaveCount(0);
    await expect.soft(userStatus(page)).toHaveText('You are not signed in.');
    await expect.soft(page.getByTestId('nav-items')).toHaveText('Items');
  });
});
