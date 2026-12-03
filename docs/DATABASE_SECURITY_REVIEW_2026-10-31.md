# EazInvoice PostgreSQL Security Review

Date: 2026-10-31
Branch: `eazinvoice/database-integration`
Scope: fresh disposable PostgreSQL 17 database only

## Evidence

- The committed 35-entry migration manifest applied successfully.
- Synthetic Company A and Company B users, businesses and customers were inserted.
- 54 EazInvoice tables reported `FORCE ROW LEVEL SECURITY` enabled.
- The tenant runtime, tenant broker, provisioner, session lifecycle and session registry owner roles were all non-superuser, non-BYPASSRLS, non-CREATEDB and non-CREATEROLE.
- Sensitive `SECURITY DEFINER` functions were owned by dedicated restricted roles.
- Public execution was denied for the bootstrap and tenant-capability issuer functions.
- A Company A capability exposed one Company A customer and zero Company B customers.
- The disposable container was removed after the review.

## Result

Synthetic PostgreSQL security review: PASS.

## Limitations

This does not prove compatibility with a real historical database or production role configuration. Migration 032 still grants the tenant runtime role broad table write/delete privileges; this requires operation-by-operation least-privilege review before production. Historical accounting preservation, rollback/restore testing, and application-level OAuth acceptance remain pending.

Production migration remains NO-GO until a sanitized historical fixture, accounting reconciliation, reviewed role grants, backup/restore evidence and separate deployment approval are complete.
