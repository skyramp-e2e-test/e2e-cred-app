// App started by docker compose with `command: ["sh", "-c", "node src/server.js"]`:
// it must still answer its health checks and run its start-up (migrate, seed the test user).
import { test, expect, getBaseUrl } from '@skyramp/skyramp';

const baseUrl = getBaseUrl('SKYRAMP_TEST_BASE_URL', 'http://localhost:3000');

test.describe('app started through the compose start command', () => {
  test('answers GET /health and GET /healthz with 200 {"status":"ok"}', async ({ request }) => {
    for (const route of ['/health', '/healthz']) {
      await test.step(`GET ${route}`, async () => {
        const response = await request.get(`${baseUrl}${route}`);
        expect.soft(response.status(), `${route} status`).toBe(200);
        expect.soft(await response.json(), `${route} body`).toEqual({ status: 'ok' });
      });
    }
  });

  test('seeded test user signs in and the migrated tables answer', async ({ request }) => {
    const email = process.env.SKYRAMP_UI_USERNAME as string;
    const password = process.env.SKYRAMP_UI_PASSWORD as string;
    let cookie = '';

    await test.step('POST /login with the seeded credentials answers 303 to /items with a signed session cookie', async () => {
      const response = await request.post(`${baseUrl}/login`, {
        form: { email, password },
        maxRedirects: 0,
      });
      expect(response.status()).toBe(303);
      expect(response.headers()['location']).toBe('/items');
      const setCookie = response.headers()['set-cookie'] ?? '';
      expect(setCookie).toMatch(/^session=s%3A[^;]+/);
      cookie = setCookie.split(';')[0];
    });

    await test.step('GET /api/me with that cookie returns the seeded user', async () => {
      const response = await request.get(`${baseUrl}/api/me`, { headers: { cookie } });
      expect.soft(response.status()).toBe(200);
      expect.soft(await response.json()).toEqual({ email: 'test@example.com' });
    });

    await test.step('GET /api/items returns 200 with a JSON array', async () => {
      const response = await request.get(`${baseUrl}/api/items`);
      expect.soft(response.status()).toBe(200);
      expect.soft(response.headers()['content-type']).toContain('application/json');
      expect.soft(Array.isArray(await response.json())).toBe(true);
    });
  });
});
