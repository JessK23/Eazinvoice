# KYC-2F.11 — Document Reconciliation Matrix

| Data | Authoritative source | Compatibility/read behavior | Write behavior | Conflict handling |
|---|---|---|---|---|
| Registry document identity | `DocumentService` registry | Read registry reference | Registry service only | Fail closed; do not trust legacy path |
| Document checksum/integrity | Registry metadata | Verify before use | Registry service | Reject mismatch |
| Legacy `kycDocuments`/names/files | Company record | Derived compatibility only | Preserve during transition | Registry wins; discrepancy is reviewable |
| Automated evidence | Isolated KYC PostgreSQL evidence | Current eligibility only if valid and authorized | Persistence service | Expired/invalidated evidence is ineligible |
| Manual approval status | Company KYC fields/manual review | Existing feature-gate input | Existing review route | Do not overwrite automatically |
| Historical decisions | KYC decision history | Authorized audit only | Append-only | Never rewrite |

All rows are company-scoped by canonical `businessId`. No production migration or historical rewrite is authorized by this document.
