// The app's Docker image, as docker compose builds it from the Dockerfile: its OCI description label, and the user
// its running container's process runs as.
import { test, expect } from "@playwright/test";
import { execFileSync } from "child_process";
import path from "path";

const REPO_DIR = path.resolve(__dirname, "../../../..");
const PROJECT = process.env.COMPOSE_PROJECT_NAME || "skyramp-cred-app";
const IMAGE = `${PROJECT}-app:latest`;

function run(cmd: string, args: string[]): string {
  return execFileSync(cmd, args, { cwd: REPO_DIR, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

function compose(...args: string[]): string {
  return run("docker", ["compose", "-p", PROJECT, "-f", path.join(REPO_DIR, "docker-compose.yml"), ...args]);
}

test("image built by docker compose carries the OCI description label", async () => {
  test.setTimeout(300_000);
  await test.step("docker compose build app", async () => {
    compose("build", "app");
  });
  await test.step("docker inspect reads the description label", async () => {
    const label = run("docker", [
      "inspect",
      "--format",
      '{{index .Config.Labels "org.opencontainers.image.description"}}',
      IMAGE,
    ]);
    expect(label).toBe("e2e-cred-app (UC 06.13)");
  });
});

test("app container built from the image runs its process as the node user", async () => {
  await test.step("the image is configured to run as node", async () => {
    expect(run("docker", ["inspect", "--format", "{{.Config.User}}", IMAGE])).toBe("node");
  });
  await test.step("the running app process (PID 1) has the node user's uid", async () => {
    const container = compose("ps", "-q", "app");
    expect(container, "the compose app service has a running container").not.toBe("");
    const nodeUid = run("docker", ["exec", container, "id", "-u", "node"]);
    const status = run("docker", ["exec", container, "cat", "/proc/1/status"]);
    const uidLine = status.split("\n").find((l) => l.startsWith("Uid:")) ?? "";
    // Uid: real effective saved filesystem
    expect(uidLine.split(/\s+/).slice(1)).toEqual([nodeUid, nodeUid, nodeUid, nodeUid]);
    expect(run("docker", ["exec", container, "cat", "/proc/1/cmdline"]).replace(/\0/g, " ").trim()).toBe(
      "node src/server.js",
    );
  });
});
