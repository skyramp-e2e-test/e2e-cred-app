// Started from a Skyramp integration draft (skyramp generate integration rest, javascript/playwright).
// The app built from the Dockerfile still starts and serves its health check, API, sign-in and static files.
import { test, SkyrampClient, getBaseUrl } from "@skyramp/skyramp";
import assert from "assert";

// URL for test requests
const URL_localhost = getBaseUrl("SKYRAMP_TEST_BASE_URL", "http://localhost:3000");

test("app built from the image serves health, items, sign-in and static files", async () => {
    test.setTimeout(60000);

    // Invocation of Skyramp Client
    const client = new SkyrampClient();

    await test.step("GET /health answers 200 {\"status\":\"ok\"}", async () => {
        const healthGetResponse = await client.sendRequest({
            url: URL_localhost,
            path: "/health",
            method: "GET",
        });
        assert.strictEqual(healthGetResponse.statusCode, 200, "status code");
        assert.deepStrictEqual(JSON.parse(healthGetResponse.responseBody ?? ""), { status: "ok" });
    });

    await test.step("GET /api/items answers 200 with a JSON array", async () => {
        const itemsGetResponse = await client.sendRequest({
            url: URL_localhost,
            path: "/api/items",
            method: "GET",
        });
        assert.strictEqual(itemsGetResponse.statusCode, 200, "status code");
        assert.ok(Array.isArray(JSON.parse(itemsGetResponse.responseBody ?? "")), "body is a JSON array");
    });

    await test.step("POST /login then GET /api/me answers the signed-in email", async () => {
        const email = process.env.SKYRAMP_UI_USERNAME;
        const password = process.env.SKYRAMP_UI_PASSWORD;
        assert.ok(email && password, "SKYRAMP_UI_USERNAME and SKYRAMP_UI_PASSWORD must be set");
        const loginPostResponse = await client.sendRequest({
            url: URL_localhost,
            path: "/login",
            method: "POST",
            formParams: { email, password },
        });
        assert.strictEqual(loginPostResponse.statusCode, 303, "status code");
        assert.strictEqual(loginPostResponse.responseHeaders?.Location, "/items", "redirects to /items");
        const session = loginPostResponse.cookies?.session;
        assert.ok(session, "session cookie set");

        const meGetResponse = await client.sendRequest({
            url: URL_localhost,
            path: "/api/me",
            method: "GET",
            cookies: { session },
        });
        assert.strictEqual(meGetResponse.statusCode, 200, "status code");
        assert.deepStrictEqual(JSON.parse(meGetResponse.responseBody ?? ""), { email: "test@example.com" });
    });

    await test.step("GET /static/styles.css answers 200 with CSS", async () => {
        const stylesCssGetResponse = await client.sendRequest({
            url: URL_localhost,
            path: "/static/styles.css",
            method: "GET",
        });
        assert.strictEqual(stylesCssGetResponse.statusCode, 200, "status code");
        assert.match(stylesCssGetResponse.responseHeaders?.["Content-Type"] ?? "", /^text\/css/);
    });
});
