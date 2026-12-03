import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const wrapper = fs.readFileSync(
  "docs/dev-startup-25b-r2a-inventory.ps1",
  "utf8",
);
const parserContract = /^psql \(PostgreSQL\) 17\.\d+$/;

test("R4 wrapper contains the exact PostgreSQL 17 parser contract", () => {
  assert.match(wrapper, /function Test-PostgreSql17VersionOutput/);
  assert.ok(wrapper.includes("^psql \\(PostgreSQL\\) 17\\.\\d+$"));
});

test("accepted PostgreSQL 17 client outputs", () => {
  for (const value of [
    "psql (PostgreSQL) 17.0",
    "psql (PostgreSQL) 17.11",
    "psql (PostgreSQL) 17.12",
  ]) {
    assert.match(value, parserContract);
  }
});

test("rejected client outputs", () => {
  for (const value of [
    "psql (PostgreSQL) 16.11",
    "psql (PostgreSQL) 18.0",
    "psql (PostgreSQL) 17",
    "psql (PostgreSQL) 17.11 unexpected",
    "",
    "malformed 17.11",
    "psql (PostgreSQL) 17.11\nextra",
  ]) {
    assert.doesNotMatch(value, parserContract);
  }
});
