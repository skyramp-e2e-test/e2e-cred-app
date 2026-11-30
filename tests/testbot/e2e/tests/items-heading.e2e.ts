// The Items page (/items) shows its level-1 heading as "All items", and the sign-in -> add item flow still works
// against the app started with the new compose command.
import { test, checkRequestPayload, expect, getBaseUrl, getValue, newSkyrampPlaywrightPage } from '@skyramp/skyramp';
import type { Page } from '@playwright/test';

const pageTimeout = 15000;
const baseUrl = getBaseUrl('SKYRAMP_TEST_SERVICE_URL_UI', process.env.SKYRAMP_TEST_BASE_URL || 'http://localhost:3000');

test.use({
  viewport: { width: 1280, height: 900 },
});

function credentials() {
  const username = process.env.SKYRAMP_UI_USERNAME;
  const password = process.env.SKYRAMP_UI_PASSWORD;
  if (!username || !password) {
    throw new Error('SKYRAMP_UI_USERNAME and SKYRAMP_UI_PASSWORD must be set: these tests sign in as the seeded test user');
  }
  return { username, password };
}

async function expectAllItemsHeading(page: Page) {
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('All items', { useInnerText: true });
  await expect(page.getByRole('heading', { name: 'All items', exact: true })).toBeVisible();
  // The old heading text is gone.
  await expect(page.getByRole('heading', { name: 'Items', exact: true })).toHaveCount(0);
}

test('items page heading reads "All items" for a signed-in user', async ({ page }) => {
  page.setDefaultTimeout(pageTimeout);
  page = newSkyrampPlaywrightPage(page);
  const { username, password } = credentials();

  await page.goto(`${baseUrl}/login`);
  await page.getByLabel('Email').fill(username);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(`${baseUrl}/items`);
  await expect(page.getByTestId('user-status')).toHaveText(`Signed in as ${username}`);
  await expectAllItemsHeading(page);
});

test('items page heading reads "All items" when signed out', async ({ page }) => {
  page.setDefaultTimeout(pageTimeout);
  page = newSkyrampPlaywrightPage(page);

  await page.goto(`${baseUrl}/items`);
  await expect(page.getByTestId('user-status')).toHaveText('You are not signed in.');
  await expectAllItemsHeading(page);
});

test('journey: sign in, open the items list and add an item', async ({ page }) => {
  test.setTimeout(60000);
  page.setDefaultTimeout(pageTimeout);
  page = newSkyrampPlaywrightPage(page);
  const { username, password } = credentials();
  const itemName = `Walk item ${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const playwrightRequest0: Record<string, any> = { name: itemName };
  const expectedPayload1 = { name: itemName };
  let itemsBefore: string[] = [];

  await test.step('1. / - open the Login link', async () => {
    await page.goto(`${baseUrl}/`);
    await page.getByTestId('nav-login').click();
    await expect.soft(page).toHaveURL(`${baseUrl}/login`);
    await expect.soft(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  });

  await test.step('2. /login - sign in as the seeded test user', async () => {
    await page.getByLabel('Email').fill(username);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(`${baseUrl}/items`);
  });

  await test.step('3. /items - heading and status line', async () => {
    await expect.soft(page.getByRole('heading', { name: 'All items', exact: true })).toBeVisible();
    await expect.soft(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect.soft(page.getByRole('heading', { level: 1 })).toHaveText('All items');
    await expect.soft(page.getByTestId('user-status')).toHaveText(`Signed in as ${username}`);
    // Wait for the list the page loads before reading what it held.
    const listResponse = await page.request.get(`${baseUrl}/api/items`);
    const listed = ((await listResponse.json()) as Array<{ name: string }>).map((i) => i.name);
    await expect(page.getByTestId('item')).toHaveCount(listed.length);
    itemsBefore = await page.getByTestId('item').allTextContents();
  });

  await test.step('4. /items - add an item', async () => {
    await page.getByLabel('New item').fill(getValue(playwrightRequest0, 'name'));
    const responsePromise0 = page.waitForResponse((r) => r.url().endsWith('/api/items') && r.request().method() === 'POST');
    await page.getByRole('button', { name: 'Add item' }).click();
    const response0 = await responsePromise0;
    checkRequestPayload(response0.request().postDataJSON(), expectedPayload1);
    expect.soft(response0.status()).toBe(201);
    await expect.soft(page.getByLabel('New item')).toHaveValue('');
    await expect.soft(page.getByTestId('item-error')).toBeHidden();
    await expect.soft(page.getByTestId('items-list').getByTestId('item').filter({ hasText: itemName })).toHaveText([itemName]);
    // The list is in id order: the new item is its last entry.
    await expect.soft.poll(async () => (await page.getByTestId('items-list').getByTestId('item').allTextContents()).at(-1)).toBe(itemName);
  });

  await test.step('5. /items - reload: heading and new item persist', async () => {
    await page.reload();
    await expect(page).toHaveURL(`${baseUrl}/items`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('All items');
    await expect(page.getByTestId('user-status')).toHaveText(`Signed in as ${username}`);
    await expect(page.getByTestId('item-error')).toBeHidden();
    await expect(page.getByLabel('New item')).toHaveValue('');
    // Items are listed in id order: the new one is last, under exactly the name typed.
    await expect(page.getByTestId('items-list').getByTestId('item').filter({ hasText: itemName })).toHaveText([itemName]);
    await expect.poll(async () => (await page.getByTestId('items-list').getByTestId('item').allTextContents()).at(-1)).toBe(itemName);
    const itemsAfter = await page.getByTestId('items-list').getByTestId('item').allTextContents();
    for (const name of itemsBefore) {
      expect(itemsAfter.slice(0, -1)).toContain(name);
    }
  });
});
