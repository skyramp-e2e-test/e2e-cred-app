// docker compose and APP_EXTRA_TOKEN: compose refuses to start the app without it, and with it
// (taken from the environment, never written here) the stack starts and the app container receives it.
import { test, expect } from "@playwright/test";
import { spawnSync } from "node:child_process";
import path from "node:path";

const REPO_ROOT = path.resolve(__dirname, "../../../..");
const URL_BASE =
  process.env.SKYRAMP_TEST_SERVICE_URL_UI || process.env.SKYRAMP_TEST_BASE_URL || process.env.BASE_URL || "http://localhost:3000";

function compose(args: string[], env: NodeJS.ProcessEnv = process.env) {
  return spawnSync("docker", ["compose", ...args], { cwd: REPO_ROOT, env, encoding: "utf8" });
}

test("docker compose refuses to start the app when APP_EXTRA_TOKEN is not set", async () => {
  const env = { ...process.env };
  delete env.APP_EXTRA_TOKEN;

  const result = compose(["config", "--quiet"], env);

  expect(result.status).not.toBe(0);
  expect(result.stderr).toContain("APP_EXTRA_TOKEN must be set");
});

test("docker compose up with APP_EXTRA_TOKEN from the environment starts the app, which receives the variable", async () => {
  test.setTimeout(600_000);

  await test.step("docker compose up -d --build succeeds", async () => {
    const up = compose(["up", "-d", "--build"]);
    expect(up.status, up.stderr).toBe(0);
  });

  await test.step("GET /health returns 200 {\"status\":\"ok\"}", async () => {
    await expect
      .poll(
        async () => {
          try {
            const res = await fetch(`${URL_BASE}/health`);
            return { status: res.status, body: await res.json() };
          } catch {
            return null;
          }
        },
        { timeout: 120_000 },
      )
      .toEqual({ status: 200, body: { status: "ok" } });
  });

  await test.step("the app container env contains APP_EXTRA_TOKEN", async () => {
    // Checked by name only: the value is never printed.
    const exec = compose(["exec", "-T", "app", "sh", "-c", 'test -n "$APP_EXTRA_TOKEN"']);
    expect(exec.status).toBe(0);
  });
});
