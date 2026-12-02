// GET /api/version: answers the build's version as JSON, open like /health (no sign-in).
import { test, expect, APIRequestContext, APIResponse } from "@playwright/test";

const BASE_URL = process.env.SKYRAMP_TEST_BASE_URL || process.env.SKYRAMP_TEST_SERVICE_URL_APP || "http://localhost:3000";
const EXPECTED_BODY = { version: "e2e-08-4" };

async function expectVersionResponse(response: APIResponse) {
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toMatch(/^application\/json/);
  const body = await response.json();
  expect(body).toStrictEqual(EXPECTED_BODY);
  expect(Object.keys(body)).toEqual(["version"]);
}

// Signs in on a context of its own, so its cookie jar never adds the session to the other requests.
async function signIn(login: APIRequestContext): Promise<string> {
  const email = process.env.SKYRAMP_UI_USERNAME;
  const password = process.env.SKYRAMP_UI_PASSWORD;
  if (!email || !password) throw new Error("SKYRAMP_UI_USERNAME and SKYRAMP_UI_PASSWORD must be set to sign in");
  const response = await login.post(`${BASE_URL}/login`, {
    form: { email, password },
    maxRedirects: 0,
  });
  expect(response.status()).toBe(303);
  expect(response.headers()["location"]).toBe("/items");
  const setCookie = response.headersArray().find((h) => h.name.toLowerCase() === "set-cookie")?.value ?? "";
  const session = setCookie.match(/(?:^|;\s*)session=([^;]+)/)?.[1];
  expect(session, "POST /login sets a session cookie").toBeTruthy();
  return `session=${session}`;
}

test.describe("GET /api/version", () => {
  test("answers 200 with exactly {version: e2e-08-4} as JSON", async ({ playwright }) => {
    const request = await playwright.request.newContext();
    try {
      const response = await request.get(`${BASE_URL}/api/version`);
      await expectVersionResponse(response);
    } finally {
      await request.dispose();
    }
  });

  test("needs no sign-in and answers the same with a valid or a tampered session cookie", async ({ playwright }) => {
    const request = await playwright.request.newContext();
    try {
      // 1) No cookie at all.
      await expectVersionResponse(await request.get(`${BASE_URL}/api/version`));

      // 2) A valid signed session from POST /login; /api/me confirms the cookie signs the user in.
      const login = await playwright.request.newContext();
      const cookie = await signIn(login).finally(() => login.dispose());
      const me = await request.get(`${BASE_URL}/api/me`, { headers: { Cookie: cookie } });
      expect(me.status()).toBe(200);
      expect(await me.json()).toEqual({ email: process.env.SKYRAMP_UI_USERNAME?.trim().toLowerCase() });
      await expectVersionResponse(await request.get(`${BASE_URL}/api/version`, { headers: { Cookie: cookie } }));

      // 3) A tampered session cookie: still 200, not 401.
      await expectVersionResponse(
        await request.get(`${BASE_URL}/api/version`, { headers: { Cookie: "session=s%3Aforged.bad" } }),
      );
    } finally {
      await request.dispose();
    }
  });
});
