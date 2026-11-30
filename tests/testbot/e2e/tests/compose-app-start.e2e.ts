// The app service in docker-compose.yml is started with `sh -c "node src/server.js"`.
// These tests run against that compose-started app and check that the process the new
// command starts does the normal start-up: it serves its health checks, migrates and
// seeds the test user, and serves the item API from the database.
import { test, expect } from "@playwright/test";

const baseUrl =
  process.env.SKYRAMP_TEST_SERVICE_URL_APP || process.env.SKYRAMP_TEST_BASE_URL || "http://localhost:3000";

test.describe("compose app started by sh -c \"node src/server.js\"", () => {
  test("answers GET /health and GET /healthz with 200 {status: ok}", async ({ request }) => {
    const health = await request.get(`${baseUrl}/health`);
    expect(health.status()).toBe(200);
    expect(await health.json()).toEqual({ status: "ok" });

    const healthz = await request.get(`${baseUrl}/healthz`);
    expect(healthz.status()).toBe(200);
    expect(await healthz.json()).toEqual({ status: "ok" });
  });

  test("seeded test user signs in and the item API serves the database", async ({ request, playwright }) => {
    const email = process.env.SKYRAMP_UI_USERNAME;
    const password = process.env.SKYRAMP_UI_PASSWORD;
    if (!email || !password) {
      throw new Error("SKYRAMP_UI_USERNAME and SKYRAMP_UI_PASSWORD must be set to the seeded test user");
    }

    const login = await request.post(`${baseUrl}/login`, {
      form: { email, password },
      maxRedirects: 0,
    });
    expect(login.status()).toBe(303);
    expect(login.headers()["location"]).toBe("/items");
    const setCookie = login.headersArray().find((h) => h.name.toLowerCase() === "set-cookie")?.value ?? "";
    expect(setCookie).toMatch(/^session=[^;]+;/);
    const sessionCookie = setCookie.split(";")[0];

    // A fresh client with only the returned cookie, so /api/me reads that session and nothing else.
    const client = await playwright.request.newContext();
    try {
      const me = await client.get(`${baseUrl}/api/me`, { headers: { Cookie: sessionCookie } });
      expect(me.status()).toBe(200);
      expect(await me.json()).toEqual({ email: "test@example.com" });

      const items = await client.get(`${baseUrl}/api/items`);
      expect(items.status()).toBe(200);
      expect(items.headers()["content-type"]).toContain("application/json");
      expect(Array.isArray(await items.json())).toBe(true);
    } finally {
      await client.dispose();
    }
  });
});
