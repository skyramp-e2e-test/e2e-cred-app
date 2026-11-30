// Contract checks of the app built from the changed Dockerfile: its health routes, its items API and the
// HTML of the Items page.
import { test, expect } from "@playwright/test";

const baseUrl = process.env.SKYRAMP_TEST_BASE_URL || "http://localhost:3000";

test("health routes answer ok and the items API answers a JSON array", async ({ request }) => {
  await test.step("GET /health", async () => {
    const res = await request.get(`${baseUrl}/health`);
    expect.soft(res.status()).toBe(200);
    expect.soft(res.headers()["content-type"]).toContain("application/json");
    expect.soft(await res.json()).toEqual({ status: "ok" });
  });
  await test.step("GET /healthz", async () => {
    const res = await request.get(`${baseUrl}/healthz`);
    expect.soft(res.status()).toBe(200);
    expect.soft(res.headers()["content-type"]).toContain("application/json");
    expect.soft(await res.json()).toEqual({ status: "ok" });
  });
  await test.step("GET /api/items", async () => {
    const res = await request.get(`${baseUrl}/api/items`);
    expect.soft(res.status()).toBe(200);
    expect.soft(res.headers()["content-type"]).toContain("application/json");
    expect.soft(Array.isArray(await res.json())).toBe(true);
  });
});

test("GET /items serves the page with the heading Items list", async ({ request }) => {
  const res = await request.get(`${baseUrl}/items`);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("text/html");
  const body = await res.text();
  expect.soft(body).toContain("<h1>Items list</h1>");
  expect.soft(body).not.toContain("<h1>Items</h1>");
  expect.soft(body.match(/<h1[\s>]/g) ?? []).toHaveLength(1);
  expect.soft(body).toContain("<title>Items - E2E Cred App</title>");
});
