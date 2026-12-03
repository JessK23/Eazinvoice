# 12 — Quotation capability reuse plan

## Decision

**BUILD a dedicated Quotation workflow/domain slice, reusing Invoice primitives where safe.** Phase 3A found no clearly dedicated quotation route/model/persistence/lifecycle/UI. This is not permission to clone Invoice authority.

## Reuse and separation

Reuse customer relationship, line-item/tax/amount validation, document rendering and DocumentService, numbering utilities only if quotation numbering is independently defined, entitlement/access, reports and explicit conversion plumbing. Quotation must remain non-posting and draft/accepted/converted semantics must be defined before implementation. Conversion to Invoice is an explicit handoff creating an Invoice draft; it is not implicit finalization.

3E-SALES-01 must first prove no generic/legacy quotation capability exists and then define the minimal missing slice.

