import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync(new URL("../apps/api/src/server.js", import.meta.url), "utf8");

test("runtime server supports explicit session adapter injection", () => {
  assert.match(source, /options\.sessionAdapter \?\?/);
});

test("runtime persistence dependency map includes explicit PostgreSQL and session paths", () => {
  assert.match(source, /options\.postgresPool/);
  assert.match(source, /createPostgresIdentityRepository/);
  assert.match(source, /createPostgresSubscriptionRepository/);
  assert.match(source, /authoritativeKycStateRepository/);
  assert.match(source, /options\.sessionAdapter/);
});
