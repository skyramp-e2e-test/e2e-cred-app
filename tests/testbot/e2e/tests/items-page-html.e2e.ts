// Contract test of the HTML GET /items serves: the page's heading reads "Your items".
import { test, expect, getBaseUrl } from '@skyramp/skyramp';

// URL for test requests
const baseUrl = getBaseUrl("SKYRAMP_TEST_BASE_URL", "http://localhost:3000");

test.describe("GET /items", () => {
    test("serves the items page with the heading Your items", async ({ request }) => {
        const response = await request.get(`${baseUrl}/items`);
        expect(response.status()).toBe(200);
        expect(response.headers()["content-type"]).toMatch(/^text\/html\b/);
        const body = await response.text();
        expect(body).toContain("<h1>Your items</h1>");
        expect(body).not.toContain("<h1>Items</h1>");
        expect(body.match(/<h1[\s>]/g) ?? []).toHaveLength(1);
    });
});
