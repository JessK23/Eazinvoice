import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync("scripts/kyc-postgres-security-acceptance.mjs", "utf8");

test("canonical runner requires explicit mode", () => { assert.match(source, /Explicit runner mode required/); assert.match(source, /database-mode=external-isolated/); });
test("external mode validates the isolated target and invokes migrated assertions", () => { assert.match(source, /readIsolatedPostgresTarget/); assert.match(source, /runnerMode === "external-isolated"/); assert.match(source, /createCanonicalD02Executor/); assert.match(source, /runCanonicalD02Assertions/); });
test("canonical assertions and Docker mode remain source-present", () => { for (const id of ["A01", "A02", "A15", "C01", "D05", "D06", "E01", "E03"]) assert.match(source, new RegExp(`caseRun\\(\\"${id}\\"`)); assert.match(source, /database-mode=docker/); });
