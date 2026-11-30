// Contract checks against the app started from the image the changed Dockerfile builds.
import { test, expect } from "@skyramp/skyramp";

const baseUrl = process.env.SKYRAMP_TEST_SERVICE_URL_APP || process.env.SKYRAMP_TEST_BASE_URL || "http://localhost:3000";

test("app container answers its health checks and serves the items page", async ({ request }) => {
  for (const route of ["/health", "/healthz"]) {
    const response = await request.get(`${baseUrl}${route}`);
    expect(response.status(), `GET ${route}`).toBe(200);
    expect(await response.json(), `GET ${route}`).toEqual({ status: "ok" });
  }

  const items = await request.get(`${baseUrl}/items`);
  expect(items.status()).toBe(200);
  expect(items.headers()["content-type"]).toMatch(/^text\/html/);
});

test("items page HTML has the heading Items list", async ({ request }) => {
  const response = await request.get(`${baseUrl}/items`);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toMatch(/^text\/html/);
  const body = await response.text();
  expect(body).toContain("<h1>Items list</h1>");
  expect(body).not.toContain("<h1>Items</h1>");
});
