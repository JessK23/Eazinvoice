# KYC-2F.4 — Compliance Audit Access Proposal

Status: BLOCKED — SEPARATE AUTHORIZATION DECISION REQUIRED

The current repository does not expose an authoritative compliance-role and company-scope model for KYC history. Ordinary administrator status and group membership must not be treated as compliance authorization.

Proposed contract, pending approval:

- explicit compliance grant tied to one or more companies;
- server-side scope resolution before database context setup;
- no global unrestricted audit read;
- cross-company reads denied by default;
- all audit access itself attributed and recorded.

Until this contract is approved and implemented, D09 may cover authorized company-user history reads only. Compliance-admin acceptance remains BLOCKED.
