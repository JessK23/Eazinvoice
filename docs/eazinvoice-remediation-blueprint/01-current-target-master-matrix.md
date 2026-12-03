# 01 — Current → target master matrix

Status for every item is `PLANNED`; no remediation was implemented.

| ID | Domain/interface | Current component → target | Primary | Risk | Blocked by | Package | New code | Migration | Runtime |
|---|---|---|---|---|---|---|---|---|---|
| EAZ-3B5-001 | Persistence/all | Runtime store + Postgres → one production authority | CONSOLIDATE | CRITICAL | none | 3C-AUTH-01 | No | No | Yes |
| EAZ-3B5-002 | Persistence/all | Sync/fallback flags → explicit compatibility boundary | CONSOLIDATE | HIGH | 001 | 3C-AUTH-01 | No | No | Yes |
| EAZ-3B5-003 | KYC/Web/Mobile | Legacy fields + registry → registry authority | CONSOLIDATE | HIGH | 001 | 3C-AUTH-02 | No | Unknown | Yes |
| EAZ-3B5-004 | KYC/Admin | Review/status paths → explicit state machine | REWIRE | HIGH | 003 | 3C-AUTH-02 | No | No | Yes |
| EAZ-3B5-005 | Reports/all | Dashboard/report/mobile surfaces → Reports owner | CONSOLIDATE | HIGH | 001 | 3C-AUTH-03 | No | No | Yes |
| EAZ-3B5-006 | Accounting/all | Report mirrors → defined read authority | CONSOLIDATE | CRITICAL | 005 | 3C-AUTH-03 | No | No | Yes |
| EAZ-3B5-007 | Account | Auth/session | KEEP | HIGH | none | 3C-BASE-01 | No | No | Yes |
| EAZ-3B5-008 | Account/Business | Access/onboarding overlap | SPLIT | MEDIUM | 001 | 3D-WEB-01 | No | No | Yes |
| EAZ-3B5-009 | Business | Profile/KYC/subscription overlap | SPLIT | HIGH | 003 | 3D-WEB-02 | No | No | Yes |
| EAZ-3B5-010 | Workspace | Dashboard module ownership | MOVE | MEDIUM | 005 | 3D-WEB-03 | No | No | Yes |
| EAZ-3B5-011 | Sales/Web | Customer master | MOVE | MEDIUM | 005 | 3D-WEB-04 | No | No | Yes |
| EAZ-3B5-012 | Purchases/Web | Vendor master | MOVE | MEDIUM | 005 | 3D-WEB-05 | No | No | Yes |
| EAZ-3B5-013 | Sales/Web/Mobile | Customer create result/end state | REWIRE | HIGH | 011 | 3D-FLOW-01 | No | No | Yes |
| EAZ-3B5-014 | Purchases/Web/Mobile | Vendor create result/end state | REWIRE | HIGH | 012 | 3D-FLOW-02 | No | No | Yes |
| EAZ-3B5-015 | Sales | Invoice lifecycle surface | KEEP | CRITICAL | 001 | 3D-SALES-01 | No | No | Yes |
| EAZ-3B5-016 | Purchases | PO/WO lifecycle | KEEP | CRITICAL | 001 | 3D-PUR-01 | No | No | Yes |
| EAZ-3B5-017 | Purchases | Vendor bill backend/UI | EXPOSE | HIGH | 001 | 3E-PUR-01 | Yes | No | Yes |
| EAZ-3B5-018 | Purchases | Expense capability | BUILD | HIGH | 001,017 | 3E-PUR-02 | Yes | Unknown | Yes |
| EAZ-3B5-019 | Sales | Quotation capability | BUILD | HIGH | 001,015 | 3E-SALES-01 | Yes | Unknown | Yes |
| EAZ-3B5-020 | Sales | Credit/refund flows | KEEP | HIGH | 001 | 3E-SALES-02 | No | No | Yes |
| EAZ-3B5-021 | Banking | Bank/reconciliation surface | EXPOSE | HIGH | 001,006 | 3E-BANK-01 | Yes | No | Yes |
| EAZ-3B5-022 | Accounting | Accounting panels/periods/year-end | MOVE | HIGH | 006 | 3D-ACCT-01 | No | No | Yes |
| EAZ-3B5-023 | Compliance | GST/TDS derived surfaces | KEEP | HIGH | 006 | 3D-COMP-01 | No | No | Yes |
| EAZ-3B5-024 | Documents | DocumentService/registry | KEEP | CRITICAL | none | 3C-DOC-01 | No | No | Yes |
| EAZ-3B5-025 | Documents | Bill/expense/quotation attachments | EXPOSE | MEDIUM | 024,017,018,019 | 3E-DOC-01 | Yes | Unknown | Yes |
| EAZ-3B5-026 | Eazy | AI commands → shared domain contracts | REWIRE | HIGH | 001,015,016 | 3F-EAZY-01 | No | No | Yes |
| EAZ-3B5-027 | Entitlement | Plan catalog/gates | KEEP | CRITICAL | 001 | 3C-BASE-02 | No | No | Yes |
| EAZ-3B5-028 | Roles | Role/permission presentation | EXPOSE | HIGH | 001 | 3D-ACCESS-01 | Yes | No | Yes |
| EAZ-3B5-029 | Web/Mobile | Shared business action contracts | CONSOLIDATE | HIGH | 001,027 | 3C-BASE-03 | Yes | No | Yes |
| EAZ-3B5-030 | Web | Separate/dynamic page authorities | CONSOLIDATE | MEDIUM | 005,008 | 3D-WEB-06 | No | No | Yes |
| EAZ-3B5-031 | Mobile | Mobile route/surface ownership | MOVE | MEDIUM | 029,030 | 3F-MOB-01 | No | No | Yes |
| EAZ-3B5-032 | Mobile | Backend-only/partial screens | EXPOSE | MEDIUM | 017,018,019,021 | 3F-MOB-02 | Yes | No | Yes |
| EAZ-3B5-033 | Reports | Legacy/static report surfaces | RETIRE | LOW | 005,006 and migration gates | 3D-REPORT-01 | No | No | Yes |
| EAZ-3B5-034 | WordPress | Plugin/product boundary | KEEP | MEDIUM | none | 3C-BASE-04 | No | No | Yes |
| EAZ-3B5-035 | Lifecycle | Preview/print/PDF separation | REWIRE | HIGH | 015,016,024 | 3D-LIFE-01 | No | No | Yes |
| EAZ-3B5-036 | Payments | Payment/retry/idempotency contracts | REWIRE | CRITICAL | 001,006 | 3C-FIN-01 | No | No | Yes |
| EAZ-3B5-037 | Banking | Match suggestion mutation behavior | RUNTIME-VERIFY | HIGH | 021 | 3E-BANK-02 | No | No | Yes |
| EAZ-3B5-038 | Forms | One-form/multiple-purpose conflicts | SPLIT | MEDIUM | 008,009,013,014 | 3D-FORM-01 | No | No | Yes |
| EAZ-3B5-039 | Navigation | Wrong cross-process handoffs | REWIRE | HIGH | 013,014,035 | 3D-FLOW-03 | No | No | Yes |
| EAZ-3B5-040 | Retirement | Obsolete surfaces/callers | RUNTIME-VERIFY | LOW | all replacement packages | 3G-RETIRE-01 | No | No | Yes |

**Disposition counts:** KEEP 8; MOVE 5; REWIRE 7; CONSOLIDATE 7; SPLIT 3; EXPOSE 5; BUILD 2; RETIRE 1; RUNTIME-VERIFY 2. Additional preservation classifications are tracked separately in [02](./02-authority-normalization-map.md).

