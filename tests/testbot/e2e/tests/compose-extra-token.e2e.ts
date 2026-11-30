import { test, expect } from "@playwright/test";
import { execFileSync, spawnSync } from "node:child_process";
import path from "node:path";

// The repository root, where docker-compose.yml is.
const repoRoot = path.resolve(__dirname, "../../../..");
const appUrl = "http://localhost:3000";

function compose(args: string[], env: NodeJS.ProcessEnv) {
  return spawnSync("docker", ["compose", ...args], { cwd: repoRoot, env, encoding: "utf8" });
}

test("docker compose refuses to start the stack without APP_EXTRA_TOKEN", async () => {
  const env = { ...process.env };
  delete env.APP_EXTRA_TOKEN;
  const result = compose(["config", "--quiet"], env);
  expect(result.status).not.toBe(0);
  expect(result.stderr).toContain("APP_EXTRA_TOKEN must be set");
});

test("with APP_EXTRA_TOKEN set the stack starts, passes it to the app and health answers ok", async ({ request }) => {
  test.setTimeout(300_000);
  const token = process.env.APP_EXTRA_TOKEN;
  expect(token, "APP_EXTRA_TOKEN must be provided by the environment").toBeTruthy();

  const up = compose(["up", "-d", "--build", "--wait"], process.env);
  expect(up.status, up.stderr).toBe(0);

  const passed = execFileSync("docker", ["compose", "exec", "-T", "app", "printenv", "APP_EXTRA_TOKEN"], {
    cwd: repoRoot,
    encoding: "utf8",
  }).trim();
  // Compared without printing the secret on failure.
  expect(passed === token, "app container receives APP_EXTRA_TOKEN unchanged").toBe(true);

  await expect
    .poll(async () => (await request.get(`${appUrl}/health`).catch(() => null))?.status(), { timeout: 60_000 })
    .toBe(200);
  const health = await request.get(`${appUrl}/health`);
  expect(health.status()).toBe(200);
  expect(await health.json()).toEqual({ status: "ok" });
});
