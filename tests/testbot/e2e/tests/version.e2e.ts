// Contract tests for GET /api/version and the JSON 404 for paths that only resemble it.
import { test, expect } from "@playwright/test";
import { SkyrampClient } from "@skyramp/skyramp";

const URL_base = process.env.SKYRAMP_TEST_BASE_URL || "http://localhost:3000";

function headerValue(headers: { [name: string]: string | string[] }, name: string): string {
  const key = Object.keys(headers).find((k) => k.toLowerCase() === name.toLowerCase());
  const value = key === undefined ? "" : headers[key];
  return Array.isArray(value) ? value.join(", ") : String(value);
}

test.describe("GET /api/version", () => {
  test("answers 200 with JSON body exactly {version: e2e-08-4}", async () => {
    const client = new SkyrampClient();
    const response = await client.sendRequest({
      url: URL_base,
      path: "/api/version",
      method: "GET",
    });

    expect(response.statusCode).toBe(200);
    expect(headerValue(response.responseHeaders, "content-type")).toMatch(/^application\/json/);
    const body = JSON.parse(response.responseBody);
    expect(Object.keys(body)).toEqual(["version"]);
    expect(body).toStrictEqual({ version: "e2e-08-4" });
  });

  test("needs no sign-in: answers 200 without a session cookie and with a tampered one", async () => {
    const client = new SkyrampClient();

    // Control: the same unauthenticated request shape is refused by /api/me.
    const me = await client.sendRequest({ url: URL_base, path: "/api/me", method: "GET" });
    expect(me.statusCode).toBe(401);
    expect(JSON.parse(me.responseBody)).toStrictEqual({ error: "Not signed in" });

    const noCookie = await client.sendRequest({ url: URL_base, path: "/api/version", method: "GET" });
    expect(noCookie.statusCode).toBe(200);
    expect(JSON.parse(noCookie.responseBody)).toStrictEqual({ version: "e2e-08-4" });

    const tampered = await client.sendRequest({
      url: URL_base,
      path: "/api/version",
      method: "GET",
      headers: { Cookie: "session=s%3Afake.invalidsig" },
    });
    expect(tampered.statusCode).toBe(200);
    expect(JSON.parse(tampered.responseBody)).toStrictEqual({ version: "e2e-08-4" });
  });
});

test.describe("paths resembling /api/version", () => {
  for (const path of ["/api/versions", "/api/version/extra"]) {
    test(`GET ${path} falls through to the JSON 404`, async () => {
      const client = new SkyrampClient();
      const response = await client.sendRequest({ url: URL_base, path, method: "GET" });

      expect(response.statusCode).toBe(404);
      expect(JSON.parse(response.responseBody)).toStrictEqual({ error: "Not found" });
    });
  }
});
