// Items page heading ("Your items") and the sign-in -> add item journey on /items.
// Drafted from a Skyramp walk of the running app, then strengthened by hand.
import { test, checkRequestPayload, expect, getBaseUrl, newSkyrampPlaywrightPage } from '@skyramp/skyramp';
import type { Page } from '@playwright/test';

const baseUrl = getBaseUrl('SKYRAMP_TEST_BASE_URL', 'http://localhost:3000');

function credentials(): { username: string; password: string } {
  const username = process.env.SKYRAMP_UI_USERNAME;
  const password = process.env.SKYRAMP_UI_PASSWORD;
  if (!username || !password) {
    throw new Error('SKYRAMP_UI_USERNAME and SKYRAMP_UI_PASSWORD must be set to sign in');
  }
  return { username, password };
}

async function signIn(page: Page, username: string, password: string): Promise<void> {
  await page.goto(`${baseUrl}/login`);
  await page.getByLabel('Email').fill(username);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(`${baseUrl}/items`);
}

test.use({ viewport: { width: 1280, height: 900 } });

test('signed-in user sees the Items page heading reworded to "Your items"', async ({ page }) => {
  page = newSkyrampPlaywrightPage(page);
  const { username, password } = credentials();

  await signIn(page, username, password);

  expect(new URL(page.url()).pathname).toBe('/items');
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your items');
  await expect(page.getByRole('heading', { name: 'Items', exact: true })).toHaveCount(0);
});

test('user signs in, lands on "Your items" and adds an item that survives a reload', async ({ page }) => {
  page = newSkyrampPlaywrightPage(page);
  const { username, password } = credentials();
  const itemName = `item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const heading = page.getByRole('heading', { name: 'Your items', exact: true });
  const items = page.getByTestId('item');
  const itemError = page.getByTestId('item-error');
  const itemInput = page.getByLabel('New item');

  await test.step('1. sign in at /login and land on /items', async () => {
    await page.goto(`${baseUrl}/login`);
    await page.getByLabel('Email').fill(username);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(`${baseUrl}/items`);
  });

  await test.step('2. the page heading reads "Your items" and the status names the user', async () => {
    await expect.soft(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect.soft(page.getByRole('heading', { level: 1 })).toHaveText('Your items');
    await expect.soft(page.getByRole('heading', { name: 'Items', exact: true })).toHaveCount(0);
    await expect.soft(page.getByTestId('user-status')).toHaveText(`Signed in as ${username}`);
  });

  await test.step('3. add a uniquely named item', async () => {
    await itemInput.fill(itemName);
    const responsePromise = page.waitForResponse(
      (r) => r.url().endsWith('/api/items') && r.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Add item' }).click();
    const response = await responsePromise;
    checkRequestPayload(response.request().postDataJSON(), { name: itemName });
    expect.soft(response.status()).toBe(201);
    // The new item is the last entry of the list: the order is what this step checks.
    await expect.soft.poll(async () => (await items.allTextContents()).at(-1)).toBe(itemName);
    await expect.soft(itemError).toBeHidden();
    await expect.soft(itemInput).toHaveValue('');
  });

  await test.step('4. reload /items: heading and the added item are still there', async () => {
    await page.reload();
    await expect.soft(heading).toHaveCount(1);
    await expect.soft(page.getByRole('heading', { level: 1 })).toHaveText('Your items');
    await expect.soft(page.getByTestId('user-status')).toHaveText(`Signed in as ${username}`);
    await expect.soft.poll(async () => (await items.allTextContents()).at(-1)).toBe(itemName);
    await expect.soft(items.filter({ hasText: itemName })).toHaveCount(1);
    await expect.soft(itemError).toBeHidden();
    await expect.soft(itemInput).toHaveValue('');
  });
});
