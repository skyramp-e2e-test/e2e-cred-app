// Contract test for GET /items: the Items page HTML carries the heading "Saved items".
// Started from a Skyramp contract draft (skyramp generate contract rest http://localhost:3000/items --method GET).
import { test, SkyrampClient, getBaseUrl } from "@skyramp/skyramp";
import assert from "assert";

// URL for test requests
const URL = getBaseUrl("SKYRAMP_TEST_BASE_URL", "http://localhost:3000");

// contract test for /items GET, without a session
test("Items page HTML has the single h1 Saved items", async () => {
    // Invocation of Skyramp Client
    const client = new SkyrampClient();
    // GET /items needs no session or token
    const headers: Record<string, string> = {};

    // Execute Request
    const itemsGetResponse: any = await client.sendRequest({
        url: URL,
        path: "/items",
        method: "GET",
        headers: headers,
    });

    assert.strictEqual(itemsGetResponse.statusCode, 200, "status code");
    const responseHeaders: Record<string, string> = itemsGetResponse.responseHeaders || {};
    const contentType = Object.entries(responseHeaders).find(([name]) => name.toLowerCase() === "content-type")?.[1];
    assert.match(String(contentType), /^text\/html/, "content type");

    const html: string = itemsGetResponse.responseBody;
    const headings = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => m[1].trim());
    assert.deepStrictEqual(headings, ["Saved items"], "the page has exactly one h1, reading Saved items");
    // The page title and the nav link keep their wording.
    assert.match(html, /<title>Items - E2E Cred App<\/title>/, "page title");
    assert.match(html, /<a href="\/items" data-testid="nav-items">Items<\/a>/, "nav link");
});
