# KYC-2F.4 — Audit Actor Contract

Status: PROPOSED — APPROVAL REQUIRED

## Trusted actor types

| Type | Authority | Required identity |
|---|---|---|
| HUMAN | Authenticated server request plus authorized company context | Authenticated user ID |
| AUTOMATED_SERVICE | Trusted server-side service principal only | Stable service identity |

Client-supplied actor IDs are never authoritative.

Authoritative decision history must retain actor type, actor identity, business ID, reason code and database timestamp. Existing `kyc_decisions` is append-only through its trigger and restricted privileges, but currently lacks explicit actor-type/service-identity columns. A disposable-fixture schema extension and service change are required before D09 acceptance.

## Read authorization

Company-scoped users may read only authorized company history. A global compliance administrator is not defined by the current repository and must not be invented or granted implicitly.
