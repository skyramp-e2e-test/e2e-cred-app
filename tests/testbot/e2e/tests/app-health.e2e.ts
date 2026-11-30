// The app, started with APP_EXTRA_TOKEN (and its other credentials) from the environment,
// answers its health check as before.
import { test, expect } from "@playwright/test";
import { SkyrampClient, checkStatusCode } from "@skyramp/skyramp";

const URL_BASE =
  process.env.SKYRAMP_TEST_SERVICE_URL_UI || process.env.SKYRAMP_TEST_BASE_URL || process.env.BASE_URL || "http://localhost:3000";

test("app started with APP_EXTRA_TOKEN answers GET /health with 200 status ok", async () => {
  const client = new SkyrampClient();

  const response = await client.sendRequest({
    url: URL_BASE,
    path: "/health",
    method: "GET",
    headers: {},
  });

  const { statusCode, responseBody } = response as unknown as { statusCode: number; responseBody: string };
  expect(checkStatusCode(response, 200)).toBe(true);
  expect(statusCode).toBe(200);
  expect(JSON.parse(responseBody)).toEqual({ status: "ok" });
});
