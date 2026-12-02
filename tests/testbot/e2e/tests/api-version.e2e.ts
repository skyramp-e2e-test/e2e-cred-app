// Contract tests for GET /api/version: a public route that reports the app's version.
import { test, expect, type APIRequestContext } from "@playwright/test";

const BASE_URL = process.env.SKYRAMP_TEST_BASE_URL || process.env.SKYRAMP_TEST_SERVICE_URL_APP || "http://localhost:3000";
const EXPECTED_BODY = { version: "e2e-08-4" };

async function expectVersionAnswer(request: APIRequestContext, headers: Record<string, string>) {
  const response = await request.get(`${BASE_URL}/api/version`, { headers });
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("application/json");
  expect(await response.json()).toEqual(EXPECTED_BODY);
}

test("GET /api/version answers 200 with the version to an anonymous caller", async ({ request }) => {
  await expectVersionAnswer(request, {});
});

test("GET /api/version gives a signed-in caller the same answer as an anonymous one", async ({ request }) => {
  const email = process.env.SKYRAMP_UI_USERNAME;
  const password = process.env.SKYRAMP_UI_PASSWORD;
  if (!email || !password) throw new Error("SKYRAMP_UI_USERNAME and SKYRAMP_UI_PASSWORD must be set");

  const login = await request.post(`${BASE_URL}/login`, { form: { email, password }, maxRedirects: 0 });
  expect(login.status()).toBe(303);
  expect(login.headers()["location"]).toBe("/items");
  const setCookie = login.headers()["set-cookie"] || "";
  const sessionCookie = setCookie.split(";")[0];
  expect(sessionCookie).toMatch(/^session=/);

  // The cookie is a real session: the gated route accepts it.
  const me = await request.get(`${BASE_URL}/api/me`, { headers: { cookie: sessionCookie } });
  expect(me.status()).toBe(200);

  await expectVersionAnswer(request, { cookie: sessionCookie });
});

test("GET /api/version answers 200 to a caller with a tampered session cookie", async ({ request }) => {
  const tamperedCookie = "session=s%3Aattacker%40x.com.bad";

  // The tampered cookie is refused where sign-in is required.
  const me = await request.get(`${BASE_URL}/api/me`, { headers: { cookie: tamperedCookie } });
  expect(me.status()).toBe(401);

  await expectVersionAnswer(request, { cookie: tamperedCookie });
});
