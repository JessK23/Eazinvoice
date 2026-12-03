# Phase 6B RLS Authorization Remediation Candidate

Status: CANDIDATE — NOT EXECUTED — NOT IN AUTHORITATIVE MANIFEST

## Root cause

Migration 022 defines `eazinvoice_rls_bypass()` as a direct read of the client-controlled `app.rls_bypass` setting. Its permissive tenant policies combine that result with `business_id = eazinvoice_current_business_id()`. Because both settings are session-controlled, an ordinary runtime role can bypass tenant filtering or select another company without a valid capability.

## Affected policy families

The affected 022 policy loop covers business profiles, customers, vendors, invoices, purchase orders, payments, subscriptions, reports, team members, approval requests, API keys, business settings, compliance records, business audit events, ledger/accounting tables, financial events, reversals, refunds, banking/reconciliation tables, tax/compliance tables, accounting periods/year-end tables, records and audit events. The businesses policy has the same bypass pattern. State documents have a bypass-only service policy.

## Candidate design

`050_capability_bound_rls_remediation_candidate.sql`:

- Makes `eazinvoice_rls_bypass()` return false.
- Replaces generic tenant policies with signed capability validation plus a narrowly authenticated bootstrap context.
- Removes the separately named permissive policies from migration 027 so PostgreSQL's permissive-policy OR combination cannot preserve a legacy bypass.
- Requires `session_user = eazinvoice_provisioner`, `current_user = eazinvoice_bootstrap_owner`, the exact bootstrap marker and matching company context for provisioning access.
- Preserves FORCE RLS and does not grant new privileges.
- Restricts state documents to the authenticated bootstrap identity.
- Records its own ledger entry without changing the authoritative manifest.

## Compatibility and risks

Application code currently sets `app.rls_bypass` in entitlement and write-footprint paths. Those paths must be reviewed and either migrated to an explicit service-role contract or expected to fail closed. The candidate intentionally does not preserve arbitrary bypass behavior.

The candidate assumes `eazinvoice_tenant_capability_valid_for_business(text)` and the broker/runtime roles from migration 032 exist. It must be tested against the exact selected 032 variant. The bootstrap policy must be verified against the actual SECURITY DEFINER role transition.

Rollback requires restoring the prior policy definitions only in a disposable database after evidence capture; historical migration 022 must not be edited. A production rollback must not be attempted from this candidate without an approved replacement migration and review.

## Acceptance criteria

No capability, forged `app.rls_bypass`, forged `app.business_id`, invalid/expired/cross-company capability: denied. Valid Company A capability: Company A only. Authenticated provisioning operation: permitted only through the designated roles and marker. Connection reuse: transaction-local authorization state is cleared. FORCE RLS remains enabled. No alternative permissive policy grants access.
