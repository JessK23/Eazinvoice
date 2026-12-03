import test from "node:test";
import assert from "node:assert/strict";
import { createCompanyDataPlane } from "../apps/api/src/company-data-plane.js";

test("company data plane rejects missing accounting permission before connecting", async () => {
  let connections = 0;
  let authorizations = 0;

  const pool = {
    async connect() {
      connections += 1;
      throw new Error("Database connection must not occur");
    },
  };

  const plane = createCompanyDataPlane({
    pool,
    async authorize(context) {
      authorizations += 1;
      return {
        businessId: context.businessId,
        actorUserId: context.userId,
        permission: context.permission,
        authority: "company-owner",
      };
    },
  });

  await assert.rejects(
    () => plane.transaction(
      {
        businessId: "company-a",
        userId: "user-a",
      },
      async () => "unexpected"
    ),
    /explicit permission|required permission|permission is required/i
  );

  assert.equal(authorizations, 0);
  assert.equal(connections, 0);
});
