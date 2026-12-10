// Contract test for GET /api/version, started from a Skyramp v1.3.56 draft
// (skyramp generate contract rest http://localhost:3000/api/version --framework playwright --language javascript --method GET).

// Import of required libraries
const { test, SkyrampClient, checkSchema, getResponseValue } = require('@skyramp/skyramp');
const assert = require('assert');

// URL for test requests: only from the environment, so the test never quietly calls another app.
const URL = process.env.SKYRAMP_TEST_SERVICE_URL_APP || process.env.SKYRAMP_TEST_BASE_URL;
if (!URL) {
    throw new Error('SKYRAMP_TEST_BASE_URL (or SKYRAMP_TEST_SERVICE_URL_APP) is not set: set it to the app address');
}

// contract test for /api/version GET
test('GET /api/version without a session answers 200 with version e2e-08-4', async () => {
    // Invocation of Skyramp Client
    const client = new SkyrampClient();
    // No cookie and no auth header: the route is public.
    const headers = {};

    // Expected Response Body
    const expectedVersionGetResponseBody = `{
        "version": "e2e-08-4"
    }`;

    // Execute Request
    const versionGetResponse = await client.sendRequest({
        url: URL,
        path: "/api/version",
        method: "GET",
        headers: headers
    });

    // Generated Assertions
    assert.strictEqual(versionGetResponse.statusCode, 200, 'status code');
    assert.ok(checkSchema(versionGetResponse, expectedVersionGetResponseBody), 'schema should match');

    // The response is JSON
    const responseHeaders = versionGetResponse.responseHeaders || {};
    const contentTypeKey = Object.keys(responseHeaders).find((name) => name.toLowerCase() === 'content-type');
    const contentType = contentTypeKey ? String(responseHeaders[contentTypeKey]) : '';
    assert.ok(contentType.startsWith('application/json'), `content-type should be application/json, got "${contentType}"`);

    // The body is exactly {"version": "e2e-08-4"}
    assert.strictEqual(getResponseValue(versionGetResponse, "version"), 'e2e-08-4', 'version');
    assert.deepStrictEqual(JSON.parse(versionGetResponse.responseBody), { version: 'e2e-08-4' }, 'response body');
});
