# 28 — Atomic implementation packages

| Package | Objective | IDs | Dependencies | Acceptance boundary |
|---|---|---|---|---|
| 3C-AUTH-01 | PostgreSQL/runtime authority contract | 001/002 | none | entity matrix, parity, rollback |
| 3C-AUTH-02 | KYC registry transition | 003/004 | AUTH-01 | dual-read/review tests |
| 3C-AUTH-03 | Reporting authority | 005/006 | AUTH-01 | one source/drilldown |
| 3C-BASE-01 | account/business/workspace contract | 007/008/009 | AUTH-01/02 | access tests |
| 3C-BASE-02 | entitlement contract | 027/028 | AUTH-01 | server-gate tests |
| 3C-BASE-03 | shared action/idempotency contracts | 029/035/036 | AUTH-01/03 | lifecycle nonmutation |
| 3D-WEB-01 | Web navigation ownership | 008/010/030 | BASE | route-only review |
| 3D-FLOW-01 | Customer termination | 011/013 | BASE | customer end-state tests |
| 3D-FLOW-02 | Vendor termination | 012/014 | BASE | vendor end-state tests |
| 3D-FLOW-03 | Cross-process handoffs/forms | 038/039 | FLOW-01/02 | no unrelated writes |
| 3D-SALES-01 | Invoice/credit/payment surfaces | 015/020 | BASE | server authority preserved |
| 3D-PUR-01 | PO/WO surfaces | 016 | BASE | lifecycle parity |
| 3D-ACCT-01 | Accounting ownership | 022 | AUTH-03 | read/write separation |
| 3E-PUR-01 | Vendor bills | 017 | AUTH/BASE | dedicated surface |
| 3E-PUR-02 | Expense capability | 018 | PUR-01/ACCT | confirmed minimal build |
| 3E-SALES-01 | Quotations | 019 | SALES-01 | non-posting draft/conversion |
| 3E-BANK-01 | Banking exposure | 021/037 | AUTH-03 | explicit match |
| 3E-DOC-01 | Bill/expense/quote documents | 024/025 | capability packages | registry tests |
| 3F-MOB-01 | Mobile parity | 031/032 | shared contracts | outcome parity |
| 3F-EAZY-01 | Eazy parity | 026 | shared contracts | draft/lifecycle safety |
| 3G-RETIRE-01 | retirement gates | 033/040 | all replacements | caller/data/runtime proof |

Each package is intended to be independently reviewable and committable; no package authorizes implementation now.

