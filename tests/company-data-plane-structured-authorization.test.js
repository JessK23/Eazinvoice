import test from "node:test";
import assert from "node:assert/strict";
import { createCompanyDataPlane } from "../apps/api/src/company-data-plane.js";

function createMockPool() {
  const state = { connections: 0, queries: [] };

  const pool = {
    async connect() {
      state.connections += 1;
      return {
        async query(sql, params = []) {
          state.queries.push({ sql, params });
          return { rows: [] };
        },
        release() {},
      };
    },
  };

  return { pool, state };
}

const context = {
  businessId: "company-a",
  userId: "user-a",
  permission: "accounting:read",
};

function authorization(overrides = {}) {
  return {
    businessId: "company-a",
    actorUserId: "user-a",
    permission: "accounting:read",
    authority: "company-owner",
    ...overrides,
  };
}

test("matching structured authorization permits a scoped transaction", async () => {
  const { pool, state } = createMockPool();

  const plane = createCompanyDataPlane({
    pool,
    authorize: async () => authorization(),
  });

  const result = await plane.transaction(context, async (_client, scoped) => {
    assert.equal(scoped.businessId, "company-a");
    assert.equal(scoped.userId, "user-a");
    assert.equal(scoped.authorization.businessId, "company-a");
    return "authorized";
  });

  assert.equal(result, "authorized");
  assert.equal(state.connections, 1);
  assert.ok(state.queries.some(({ sql }) => sql === "BEGIN"));
  assert.ok(state.queries.some(({ sql }) => sql === "COMMIT"));
  assert.ok(
    state.queries.some(
      ({ sql, params }) =>
        sql.includes("app.business_id") &&
        params[0] === "company-a"
    )
  );
});

for (const [name, invalid] of [
  ["different company", { businessId: "company-b" }],
  ["different actor", { actorUserId: "user-b" }],
  ["different permission", { permission: "accounting:write" }],
  ["missing authority", { authority: "" }],
]) {
  test(`rejects ${name} before connecting`, async () => {
    const { pool, state } = createMockPool();

    const plane = createCompanyDataPlane({
      pool,
      authorize: async () => authorization(invalid),
    });

    await assert.rejects(
      () => plane.transaction(context, async () => "unexpected"),
      /Malformed company authorization context/
    );

    assert.equal(state.connections, 0);
  });
}

test("boolean authorization cannot bypass company checks", async () => {
  const { pool, state } = createMockPool();

  const plane = createCompanyDataPlane({
    pool,
    authorize: async () => true,
  });

  await assert.rejects(
    () => plane.transaction(context, async () => "unexpected"),
    /Structured company authorization is required/
  );

  assert.equal(state.connections, 0);
});
