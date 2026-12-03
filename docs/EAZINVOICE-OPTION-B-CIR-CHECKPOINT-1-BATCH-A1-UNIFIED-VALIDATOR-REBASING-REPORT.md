# EazInvoice Batch A1 Unified Validator Rebase

## Result

The independent positive SQL corpus is now the fixture baseline for all 30 mutation tests. The authoritative repository SQL remains separately rejected where its known deficiencies are detected. This is offline structural evidence only; it is not PostgreSQL catalog or deployment evidence.

## Verification

- Positive corpus acceptance: PASS.
- Authoritative repository rejection: PASS.
- Mutation cases: 30 defined, 30 passed.
- Focused mutation command: `node --test tests/option-b-gate-2b-a-sql-mutation.test.js`.
- Focused result: 32 tests passed (positive corpus, repository rejection, and 30 mutations).
- Existing focused Batch A1 suite: 203 tests passed.
- Syntax and `git diff --check`: run after the source changes; no PostgreSQL command was used.

## Mutation mapping

| # | Scenario | Expected validator ID |
|---:|---|---|
| 1 | Missing invoice/customer FK | `A1-FK-MISSING:invoices:customers` |
| 2 | Wrong child table | `A1-FK-RELATIONSHIP-MISMATCH` |
| 3 | Comment-only FK | `A1-FK-MISSING` |
| 4 | Missing ownership type checks | `A1-OWNERSHIP-TYPE-CHECK-MISSING` |
| 5 | Missing audit query | `A1-AUDIT-COVERAGE-MISSING` |
| 6 | Missing uniqueness replacement | `A1-UNIQUE-REPLACEMENT-MISSING` |
| 7 | Ineffective dependency guard | `A1-DEPENDENCY-GUARD-INEFFECTIVE` |
| 8 | Missing exact predicates | `A1-INDEX-PREDICATE-MISSING` |
| 9 | Missing validation | `A1-VALIDATION-MISSING` |
| 10 | Missing not-null | `A1-NOT-NULL-MISSING` |
| 11 | Missing trigger | `A1-TRIGGER-MISSING` |
| 12 | Missing allocation/payment FK | `A1-FK-MISSING:payment_allocations:payments` |
| 13 | Missing allocation/invoice FK | `A1-FK-MISSING:payment_allocations:invoices` |
| 14 | Missing invoice-item FK | `A1-FK-MISSING:invoice_items:invoices` |
| 15 | Missing purchase-order/vendor FK | `A1-FK-MISSING:purchase_orders:vendors` |
| 16 | Missing purchase-item FK | `A1-FK-MISSING:purchase_items:purchase_orders` |
| 17 | Company-only financial FK | `A1-FK-COMPOSITE-REQUIRED` |
| 18 | `line_id` replaced by `id` | `A1-PK-MISMATCH:line_id` |
| 19 | Missing canonical audit | `A1-AUDIT-CANONICAL-MISSING` |
| 20 | Payment orphan inner join | `A1-AUDIT-ORPHAN-JOIN` |
| 21 | Allocation reversal inner join | `A1-AUDIT-ORPHAN-JOIN` |
| 22 | Invoice duplicate predicate mismatch | `A1-AUDIT-DUPLICATE-PREDICATE` |
| 23 | Purchase duplicate predicate mismatch | `A1-AUDIT-DUPLICATE-PREDICATE` |
| 24 | Missing dependency constraint OID | `A1-DEPENDENCY-CONSTRAINT-OID-MISSING` |
| 25 | Missing dependency class identity | `A1-DEPENDENCY-CLASS-IDENTITY-MISSING` |
| 26 | Missing referenced uniqueness | `A1-REFERENCED-UNIQUENESS-MISSING` |
| 27 | Missing application prerequisite | `A1-APPLICATION-COMPATIBILITY-MISSING` |
| 28 | Superseded candidate activated | `A1-SUPERSEDED-CANDIDATE-ACTIVATED` |
| 29 | Descriptor metadata mutation | `A1-DESCRIPTOR-HASH-MISSING` |
| 30 | Historical replacement documentation only | `A1-UNIQUE-REPLACEMENT-MISSING` |

## Scope and limitations

The positive corpus is synthetic SQL used to test validator behavior. Passing it does not prove that the current database schema, historical data, ownership mappings, or PostgreSQL privileges satisfy Batch A1. No object-level validator execution against PostgreSQL occurred, and no authoritative migration or manifest was changed.

