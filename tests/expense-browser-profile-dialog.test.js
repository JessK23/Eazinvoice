import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const spec = fs.readFileSync(new URL("./web/expense-postgres-acceptance.spec.js", import.meta.url), "utf8");

test("Expense browser acceptance dismisses profile setup through the normal dialog action", () => {
  assert.match(spec, /page\.locator\("#profileSetupDialog"\)/);
  assert.match(spec, /getByRole\("button", \{ name: "Remind me later" \}\)\.click\(\)/);
  assert.match(spec, /not\.toBeVisible\(\)/);
  assert.doesNotMatch(spec, /force:\s*true/);
  assert.doesNotMatch(spec, /evaluate\([^)]*(remove|display\s*:\s*['"]none)/i);
});
