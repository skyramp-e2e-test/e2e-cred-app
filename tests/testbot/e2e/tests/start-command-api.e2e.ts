// The app started by `docker compose up` with command ["sh", "-c", "node src/server.js"] still serves its
// health checks, has run its migrations and seeded the test user, and reaches the database.
import { test, expect } from '@skyramp/skyramp';

const baseUrl = process.env.SKYRAMP_TEST_SERVICE_URL_APP || process.env.SKYRAMP_TEST_BASE_URL || 'http://localhost:3000';

test.describe('app started with the new compose command', () => {
  test('GET /health answers 200 with {"status":"ok"}', async ({ request }) => {
    const response = await request.get(`${baseUrl}/health`);
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok' });
  });

  test('GET /healthz answers 200 with {"status":"ok"}', async ({ request }) => {
    const response = await request.get(`${baseUrl}/healthz`);
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok' });
  });

  test('the seeded test user signs in and /api/me returns its email', async ({ request }) => {
    const email = process.env.SKYRAMP_UI_USERNAME;
    const password = process.env.SKYRAMP_UI_PASSWORD;
    if (!email || !password) {
      throw new Error('SKYRAMP_UI_USERNAME and SKYRAMP_UI_PASSWORD must be set to sign in as the seeded test user');
    }
    const login = await request.post(`${baseUrl}/login`, {
      form: { email, password },
      maxRedirects: 0,
    });
    expect(login.status()).toBe(303);
    expect(login.headers()['location']).toBe('/items');
    const setCookie = login.headersArray().filter((h) => h.name.toLowerCase() === 'set-cookie').map((h) => h.value);
    const session = setCookie.find((c) => c.startsWith('session='));
    expect(session, 'POST /login sets the session cookie').toBeDefined();
    // A signed cookie-parser value: s:<value>.<signature>, URL-encoded.
    expect(decodeURIComponent(session!.split(';')[0].slice('session='.length))).toMatch(
      new RegExp(`^s:${email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\.[A-Za-z0-9+/=_-]+$`),
    );

    const me = await request.get(`${baseUrl}/api/me`, { headers: { cookie: session!.split(';')[0] } });
    expect(me.status()).toBe(200);
    expect(await me.json()).toEqual({ email: 'test@example.com' });
  });

  test('items are created in the database and listed; a blank name is refused and stores nothing', async ({ request }) => {
    const name = `start-cmd-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const before = await request.get(`${baseUrl}/api/items`);
    expect(before.status()).toBe(200);
    expect(Array.isArray(await before.json())).toBe(true);

    const created = await request.post(`${baseUrl}/api/items`, { data: { name } });
    expect(created.status()).toBe(201);
    const item = await created.json();
    expect(typeof item.id).toBe('number');
    expect(item.name).toBe(name);
    expect(typeof item.created_at).toBe('string');
    expect(Number.isNaN(Date.parse(item.created_at))).toBe(false);

    const afterCreate = await request.get(`${baseUrl}/api/items`);
    expect(afterCreate.status()).toBe(200);
    const listed = (await afterCreate.json()) as Array<{ id: number; name: string; created_at: string }>;
    expect(listed.filter((i) => i.id === item.id)).toEqual([{ id: item.id, name, created_at: item.created_at }]);

    const blank = await request.post(`${baseUrl}/api/items`, { data: { name: '  ' } });
    expect(blank.status()).toBe(400);
    expect(await blank.json()).toEqual({ error: 'name is required' });

    // Other tests may add items at the same time, so look for what a stored blank name would be rather than the count.
    const afterBlank = await request.get(`${baseUrl}/api/items`);
    expect(afterBlank.status()).toBe(200);
    const all = (await afterBlank.json()) as Array<{ id: number; name: string }>;
    expect(all.filter((i) => i.name.trim() === '')).toEqual([]);
    expect(all.filter((i) => i.id === item.id)).toHaveLength(1);
  });
});
