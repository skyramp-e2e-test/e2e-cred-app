// docker compose and the APP_EXTRA_TOKEN secret: the app service needs it to start.
import { test, expect } from "@playwright/test";
import { spawnSync } from "child_process";
import path from "path";

const REPO_ROOT = path.resolve(__dirname, "../../../..");
const APP_URL = process.env.SKYRAMP_TEST_BASE_URL || "http://localhost:3000";

function compose(args: string[], env: NodeJS.ProcessEnv, timeout = 600_000) {
    return spawnSync("docker", ["compose", ...args], { cwd: REPO_ROOT, env, encoding: "utf8", timeout });
}

// The environment with the two existing secrets passed through and APP_EXTRA_TOKEN as given.
function envWithExtraToken(extra: string | undefined): NodeJS.ProcessEnv {
    const env = { ...process.env };
    delete env.APP_EXTRA_TOKEN;
    if (extra !== undefined) env.APP_EXTRA_TOKEN = extra;
    return env;
}

test.describe("docker compose without APP_EXTRA_TOKEN", () => {
    for (const [label, value] of [["unset", undefined], ["empty", ""]] as const) {
        test(`refuses to start the app when APP_EXTRA_TOKEN is ${label}`, async () => {
            const project = `cred-app-no-extra-${label}-${Date.now()}`;
            const env = envWithExtraToken(value);
            try {
                await test.step("docker compose config names the missing variable", async () => {
                    const config = compose(["-p", project, "config"], env);
                    expect.soft(config.status).not.toBe(0);
                    expect.soft(config.stderr).toContain("APP_EXTRA_TOKEN must be set");
                });
                await test.step("docker compose up exits non-zero naming APP_EXTRA_TOKEN", async () => {
                    const up = compose(["-p", project, "up", "-d", "db", "app"], env);
                    expect.soft(up.status).not.toBe(0);
                    expect.soft(up.stderr).toContain("APP_EXTRA_TOKEN must be set");
                });
                await test.step("no container of this project was created", async () => {
                    const ps = spawnSync("docker", ["ps", "-aq", "--filter", `label=com.docker.compose.project=${project}`], {
                        encoding: "utf8",
                    });
                    expect.soft(ps.status).toBe(0);
                    expect.soft(ps.stdout.trim()).toBe("");
                });
            } finally {
                // Nothing should exist; remove it if something did get created.
                const left = spawnSync("docker", ["ps", "-aq", "--filter", `label=com.docker.compose.project=${project}`], {
                    encoding: "utf8",
                }).stdout.trim();
                if (left) spawnSync("docker", ["rm", "-f", ...left.split(/\s+/)]);
            }
        });
    }
});

test.describe("docker compose with APP_EXTRA_TOKEN", () => {
    test("starts db and app, and the app serves real data", async ({ request }) => {
        test.setTimeout(900_000);
        // All three secrets come from the environment; none is generated.
        const env = { ...process.env };
        expect(env.APP_EXTRA_TOKEN, "APP_EXTRA_TOKEN must be set in the environment").toBeTruthy();
        expect(env.APP_SIGNING_SECRET, "APP_SIGNING_SECRET must be set in the environment").toBeTruthy();
        expect(env.CRED_APP_API_TOKEN, "CRED_APP_API_TOKEN must be set in the environment").toBeTruthy();

        await test.step("build and start db and app", async () => {
            const build = compose(["build", "app"], env);
            expect(build.status, build.stderr).toBe(0);
            const up = compose(["up", "-d", "db", "app"], env);
            expect(up.status, up.stderr).toBe(0);
        });

        await test.step("GET /health answers 200 {status: ok}", async () => {
            await expect
                .poll(async () => (await request.get(`${APP_URL}/health`).catch(() => null))?.status(), { timeout: 120_000 })
                .toBe(200);
            const health = await request.get(`${APP_URL}/health`);
            expect(await health.json()).toEqual({ status: "ok" });
        });

        await test.step("GET /api/items answers 200 with a JSON array", async () => {
            const items = await request.get(`${APP_URL}/api/items`);
            expect(items.status()).toBe(200);
            expect(Array.isArray(await items.json())).toBe(true);
        });

        await test.step("signed in as the seeded user, GET /api/me answers with its email", async () => {
            const login = await request.post(`${APP_URL}/login`, {
                form: { email: process.env.SKYRAMP_UI_USERNAME!, password: process.env.SKYRAMP_UI_PASSWORD! },
                maxRedirects: 0,
            });
            expect(login.status()).toBe(303);
            expect(login.headers()["location"]).toBe("/items");
            const me = await request.get(`${APP_URL}/api/me`);
            expect(me.status()).toBe(200);
            expect(await me.json()).toEqual({ email: "test@example.com" });
        });
    });
});
