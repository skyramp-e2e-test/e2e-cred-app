// Started with the compose command ["sh", "-c", "node src/server.js"], the app still refuses to start when a
// required credential is missing or malformed. Each run is a one-off container (`docker compose run --rm --no-deps`),
// so the running app is left as it was.
import { spawnSync } from 'child_process';
import * as path from 'path';
import { test, expect } from '@skyramp/skyramp';

const repoRoot = path.resolve(__dirname, '..', '..', '..', '..');
const baseUrl = process.env.SKYRAMP_TEST_SERVICE_URL_APP || process.env.SKYRAMP_TEST_BASE_URL || 'http://localhost:3000';

function composeRunApp(overrides: Record<string, string>) {
  const result = spawnSync('docker', ['compose', 'run', '--rm', '--no-deps', '-T', 'app'], {
    cwd: repoRoot,
    env: { ...process.env, ...overrides },
    encoding: 'utf-8',
    timeout: 90_000,
  });
  return { status: result.status, output: `${result.stdout ?? ''}${result.stderr ?? ''}`, error: result.error };
}

test.describe('app start-up under the new compose command', () => {
  test.describe.configure({ timeout: 120_000 });

  test('refuses to start when APP_SIGNING_SECRET is empty', async ({ request }) => {
    const run = composeRunApp({ APP_SIGNING_SECRET: '' });
    expect(run.error).toBeUndefined();
    expect(run.status).not.toBe(0);
    expect(run.status).not.toBeNull();
    expect(run.output).toContain('Startup error: Missing required environment variable APP_SIGNING_SECRET');
    expect(run.output).not.toContain('Server listening');

    const health = await request.get(`${baseUrl}/health`);
    expect(health.status()).toBe(200);
  });

  test('refuses to start when CRED_APP_API_TOKEN has the wrong format', async ({ request }) => {
    const run = composeRunApp({ CRED_APP_API_TOKEN: 'bad' });
    expect(run.error).toBeUndefined();
    expect(run.status).not.toBe(0);
    expect(run.status).not.toBeNull();
    expect(run.output).toContain('Startup error: CRED_APP_API_TOKEN has the wrong format');
    expect(run.output).not.toContain('Server listening');

    const health = await request.get(`${baseUrl}/health`);
    expect(health.status()).toBe(200);
  });
});
