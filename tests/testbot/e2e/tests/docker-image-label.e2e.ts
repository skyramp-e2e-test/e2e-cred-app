// Integration checks of the image docker compose builds for the app service from ./Dockerfile.
// They need the docker CLI and the compose project of this repository brought up (docker compose up --build).
import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import path from "node:path";

const repoRoot = path.resolve(__dirname, "../../../..");
const LABEL = "org.opencontainers.image.description";

function docker(...args: string[]): string {
  return execFileSync("docker", args, { cwd: repoRoot, encoding: "utf8" }).trim();
}

function descriptionLabel(image: string): string {
  return docker("image", "inspect", "--format", `{{ index .Config.Labels "${LABEL}" }}`, image);
}

test("the image docker compose built for the app carries the OCI description label", async () => {
  const image = docker("compose", "images", "-q", "app");
  expect(image).not.toBe("");
  expect(descriptionLabel(image)).toBe("e2e-cred-app (UC 06.13)");
});

test("the image of the running app container carries the OCI description label", async () => {
  const container = docker("compose", "ps", "-q", "app");
  expect(container).not.toBe("");
  const image = docker("inspect", "--format", "{{.Image}}", container);
  expect(descriptionLabel(image)).toBe("e2e-cred-app (UC 06.13)");
});
