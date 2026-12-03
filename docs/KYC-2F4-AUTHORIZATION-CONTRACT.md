# KYC-2F.4 — Authoritative KYC Authorization Contract

Status: PROPOSED — APPROVAL REQUIRED

## Existing authority

The reusable PostgreSQL authority is `apps/api/src/postgres-identity-repository.js`:

- `listAuthorizedBusinesses(userId)` lists active database-backed memberships.
- `resolveAuthorizedBusiness(userId, businessId)` resolves one explicit authorized company.
- `withAuthorizedBusiness(userId, businessId, callback)` refuses an unauthorized company before the callback runs.

The API also uses `requireBusinessWorkspaceAccess` in `apps/api/src/index.js` for canonical `businessId` selection. These are the existing authorities to reconcile; KYC must not create a parallel membership store.

## Contract

```js
resolveKycAuthorization({ actorUserId, requestedBusinessId, operation })
  -> { actorUserId, businessId, membershipRole, authorizationSource }
```

Rules:

1. `requestedBusinessId` is mandatory; no silent default or switching.
2. The server derives identity from the authenticated request, never from the payload.
3. `resolveAuthorizedBusiness` must succeed before transaction-local PostgreSQL context is established.
4. Group relationships do not imply access to another company.
5. Failure returns a generic authorization error and establishes no RLS context.

## Trust boundary

Authenticated user → existing identity/company authorization → explicit `businessId` → KYC service → transaction-local RLS context.

RLS protects database rows; it does not prove that a caller was authorized to choose the context. Application authorization must therefore precede RLS context setup.

## Missing dependency

The repository does not currently expose a KYC-specific adapter or a documented group-company authorization contract. Implementing the adapter is the next approved integration step; compliance scope remains separate.
