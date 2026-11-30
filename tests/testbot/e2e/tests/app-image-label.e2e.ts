// Builds the app image from the repository's Dockerfile with docker compose and reads its labels.
import { execFileSync } from "child_process";
import * as path from "path";
import { test, expect } from "@skyramp/skyramp";

// The repository root, where docker-compose.yml and the Dockerfile live.
const repoRoot = path.resolve(__dirname, "..", "..", "..", "..");

function compose(...args: string[]): string {
  return execFileSync("docker", ["compose", ...args], { cwd: repoRoot, encoding: "utf-8", stdio: ["ignore", "pipe", "pipe"] });
}

test("app image built from the Dockerfile carries the OCI description label", async () => {
  test.setTimeout(300000);

  compose("build", "app");
  // docker compose names the image it builds for a service without an image: key "<project>-<service>".
  const config = JSON.parse(compose("config", "--format", "json")) as { name: string; services: { app: { image?: string } } };
  const image = config.services.app.image || `${config.name}-app`;

  const labels = JSON.parse(
    execFileSync("docker", ["image", "inspect", image, "--format", "{{json .Config.Labels}}"], { encoding: "utf-8" })
  ) as Record<string, string>;
  expect(labels["org.opencontainers.image.description"]).toBe("e2e-cred-app (UC 06.13)");
});
