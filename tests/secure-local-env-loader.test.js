import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { loadSecureApiLocalEnv, SECURE_API_ENV_ALLOWLIST } from "../apps/api/src/local-env-loader.js";

test("secure API loader excludes legacy DATABASE_URL", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "eazinvoice-env-"));
  try {
    await fs.writeFile(path.join(root, ".env"), "DATABASE_URL=postgres://legacy\nEAZINVOICE_STORAGE=json\nADMIN_EMAIL=test@example.com\n");
    const env = { EAZINVOICE_ENVIRONMENT: "local-development" };
    loadSecureApiLocalEnv({ cwd: root, env });
    assert.equal(env.DATABASE_URL, undefined);
    assert.equal(env.EAZINVOICE_STORAGE, "json");
    assert.equal(env.ADMIN_EMAIL, "test@example.com");
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});

test("pre-existing ambient DATABASE_URL is never overwritten or cleared", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "eazinvoice-env-"));
  try {
    await fs.writeFile(path.join(root, ".env"), "DATABASE_URL=legacy-file\n");
    const env = { EAZINVOICE_ENVIRONMENT: "local-development", DATABASE_URL: "ambient-value" };
    loadSecureApiLocalEnv({ cwd: root, env });
    assert.equal(env.DATABASE_URL, "ambient-value");
    assert.equal(SECURE_API_ENV_ALLOWLIST.has("DATABASE_URL"), false);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});

test("restricted global-state configuration is an explicit approved variable", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "eazinvoice-env-"));
  try {
    await fs.writeFile(path.join(root, ".env"), "EAZINVOICE_GLOBAL_STATE_DATABASE_URL=synthetic\n");
    const env = { EAZINVOICE_ENVIRONMENT: "local-development" };
    loadSecureApiLocalEnv({ cwd: root, env });
    assert.equal(env.EAZINVOICE_GLOBAL_STATE_DATABASE_URL, "synthetic");
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});

test("Render environments refuse repository-local environment loading", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "eazinvoice-env-"));
  try {
    await fs.writeFile(path.join(root, ".env"), "EAZINVOICE_E2E_AUTH_SECRET=should-not-load\n");
    const result = loadSecureApiLocalEnv({ cwd: root, env: { EAZINVOICE_ENVIRONMENT: "render-production" } });
    assert.equal(result.loaded, false);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
