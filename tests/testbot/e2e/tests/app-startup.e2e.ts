// The app as docker compose starts it (command: sh -c "node src/server.js") must migrate, seed and serve as before.
import { test, expect, request as playwrightRequest } from '@playwright/test';

const baseUrl = process.env.SKYRAMP_TEST_SERVICE_URL_APP || process.env.SKYRAMP_TEST_BASE_URL || "http://localhost:3000";

test.describe('App started by docker compose', () => {
    test('answers its health checks and serves the items API from migrated tables', async ({ request }) => {
        for (const path of ["/health", "/healthz"]) {
            const health = await request.get(`${baseUrl}${path}`);
            expect.soft(health.status(), `GET ${path}`).toBe(200);
            expect.soft(await health.json(), `GET ${path}`).toEqual({ status: "ok" });
        }

        const name = `start-cmd-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
        const created = await request.post(`${baseUrl}/api/items`, { data: { name } });
        expect(created.status()).toBe(201);
        const body = await created.json();
        expect(body.name).toBe(name);
        expect(typeof body.id).toBe("number");

        const list = await request.get(`${baseUrl}/api/items`);
        expect(list.status()).toBe(200);
        const items: Array<{ id: number; name: string }> = await list.json();
        expect(items.filter((item) => item.name === name)).toEqual([
            expect.objectContaining({ id: body.id, name }),
        ]);
    });

    test('seeds the test user, who can sign in; a wrong password is refused', async () => {
        const email = process.env.SKYRAMP_UI_USERNAME;
        const password = process.env.SKYRAMP_UI_PASSWORD;
        if (!email || !password) {
            throw new Error("SKYRAMP_UI_USERNAME and SKYRAMP_UI_PASSWORD must be set: this test signs in as the seeded test user");
        }
        const api = await playwrightRequest.newContext();
        try {
            const login = await api.post(`${baseUrl}/login`, { form: { email, password }, maxRedirects: 0 });
            expect(login.status()).toBe(303);
            expect(login.headers()["location"]).toBe("/items");
            expect(login.headers()["set-cookie"]).toMatch(/^session=/);

            const me = await api.get(`${baseUrl}/api/me`);
            expect(me.status()).toBe(200);
            expect(await me.json()).toEqual({ email });

            const wrong = await api.post(`${baseUrl}/login`, { form: { email, password: "nope" }, maxRedirects: 0 });
            expect(wrong.status()).toBe(303);
            expect(wrong.headers()["location"]).toBe("/login?error=1");
        } finally {
            await api.dispose();
        }
    });
});
