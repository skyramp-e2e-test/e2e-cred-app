// Started from a Skyramp v1.3.56 contract test draft:
// skyramp generate contract rest http://localhost:3000/api/version --framework playwright --language javascript \
//     --method GET --response-data {"version":"e2e-08-4"} --response-status-code 200

// Import of required libraries
import { test, SkyrampClient, checkSchema, getResponseValue } from '@skyramp/skyramp';
import assert from 'assert';

function requiredEnv(name: string): string {
    const value = process.env[name];
    if (!value) {
        throw new Error(`${name} is not set: it must name what this test needs`);
    }
    return value;
}

// URL for test requests
const URL = requiredEnv('SKYRAMP_TEST_BASE_URL');

const expectedVersionGetResponseBody = `{
    "version": "e2e-08-4"
}`;

async function getVersion(client: SkyrampClient, headers: Record<string, string>) {
    return client.sendRequest({
        url: URL,
        path: '/api/version',
        method: 'GET',
        headers: headers,
    });
}

function assertVersionAnswer(response: any, label: string) {
    assert.strictEqual(response.statusCode, 200, `${label}: status code`);
    const contentType = response.responseHeaders['Content-Type'] ?? response.responseHeaders['content-type'];
    assert.ok(String(contentType).startsWith('application/json'), `${label}: content type was ${contentType}`);
    assert.ok(checkSchema(response, expectedVersionGetResponseBody), `${label}: schema should match`);
    assert.strictEqual(getResponseValue(response, 'version'), 'e2e-08-4', `${label}: version`);
    assert.deepStrictEqual(JSON.parse(response.responseBody), { version: 'e2e-08-4' }, `${label}: body`);
}

// contract test for /api/version GET
test('GET /api/version answers 200 with version e2e-08-4', async () => {
    // Invocation of Skyramp Client
    const client = new SkyrampClient();

    // Execute Request, with no session cookie
    const versionGetResponse = await getVersion(client, {});

    assertVersionAnswer(versionGetResponse, 'no session');
});

test('GET /api/version answers the same without and with a signed-in session', async () => {
    const client = new SkyrampClient();

    // The request without a cookie really has no session: /api/me refuses it.
    const meResponse = await client.sendRequest({ url: URL, path: '/api/me', method: 'GET', headers: {} });
    assert.strictEqual(meResponse.statusCode, 401, '/api/me without a cookie');

    const anonymousResponse = await getVersion(client, {});
    assertVersionAnswer(anonymousResponse, 'no session');

    // Sign in through the login form, without following its redirect.
    const loginResponse = await client.sendRequest({
        url: URL,
        path: '/login',
        method: 'POST',
        headers: {},
        formParams: {
            email: requiredEnv('SKYRAMP_UI_USERNAME'),
            password: requiredEnv('SKYRAMP_UI_PASSWORD'),
        },
    });
    assert.strictEqual(loginResponse.statusCode, 303, 'login status');
    assert.strictEqual(loginResponse.responseHeaders['Location'], '/items', 'login redirect');
    const session = loginResponse.cookies['session'];
    assert.ok(session, 'login sets the session cookie');
    const cookieHeaders = { Cookie: `session=${session}` };

    // The cookie is a working session.
    const signedInMe = await client.sendRequest({ url: URL, path: '/api/me', method: 'GET', headers: cookieHeaders });
    assert.strictEqual(signedInMe.statusCode, 200, '/api/me with the session cookie');

    const signedInResponse = await getVersion(client, cookieHeaders);
    assertVersionAnswer(signedInResponse, 'signed-in session');
    assert.deepStrictEqual(JSON.parse(signedInResponse.responseBody), JSON.parse(anonymousResponse.responseBody),
        'same body with and without a session');
});
