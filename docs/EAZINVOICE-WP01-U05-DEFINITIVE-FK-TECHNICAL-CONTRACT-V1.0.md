# EazInvoice WP01-U05 definitive FK technical contract v1.0

Status: offline source contract; no PostgreSQL catalog was queried. Candidate implementation remains not approved.

## Authoritative source basis

PostgreSQL `REL_17_11`: https://raw.githubusercontent.com/postgres/postgres/REL_17_11/

| Source | SHA-256 | Relevant evidence |
|---|---|---|
| `src/include/catalog/pg_operator.dat` | `E23D10EA0F489F2A9E817A68EA74E727E43D42B3538C2E9631C8B0BC00119C61` | text equality OID 98, `texteq`, lines 95–99 |
| `src/include/catalog/pg_opclass.dat` | `3980852FB22FB5F90239E567A906B8506C754D8287ABD45B59F8B2E1F6AA1AC6` | B-tree text class |
| `src/include/catalog/pg_opfamily.dat` | `550592EDCF99E72E7FD07D17320FF2524665AD97138DABFC32A1CA8BA6ED1F5B` | B-tree text family |
| `src/include/catalog/pg_amop.dat` | `32E22EAE7F0D0B3739CA123D894A65D6B71B6087E910D0458B3918B8A984C595` | strategy 3 text equality |
| `src/backend/commands/tablecmds.c` | `9DA6EFA639944F240E40DC4E7DA98BE647A6AB435996533DFC58DC52B07D0AA2` | `transformFkeyCheckAttrs` 11472–11571; trigger constructors 11587–11840 |
| `src/backend/catalog/pg_constraint.c` | `FB2B2460E4C29278855CA91C256636AE4DA284D6EB3A25E73BE0F8232F97F5EA` | `CreateConstraintEntry` 47–78, 116–132, 233–337 |
| `src/backend/catalog/pg_depend.c` | `4747FE5A42E4188A3CECA7579613D172F0AD9AEE6E2216AC56CED2CCC581448F` | dependency recording 46–61, 98–132 |
| `src/backend/commands/trigger.c` | `7862DB14061F2817E7DC9A6C7B1A888F5A53BA1FA74DD259482DBD09ADF86F04` | internal trigger dependency 981–1000 |

## Operator and pinned-object contract

For same-type `text` keys using B-tree `text_ops`, `conpfeqop`, `conppeqop`, and `conffeqop` are ordered arrays of OID 98: `[98]`, `[98,98]`, or `[98,98,98]` by key arity. The array must be checked directly in `pg_constraint`; an absent `pg_operator` dependency is not proof of correctness. `IsPinnedObject`, the `FirstUnpinnedObjectId` boundary, and `recordMultipleDependencies` establish omission of pinned referenced-object rows. Constructor-specific dependency output must be verified by exact tuples and multiplicity, never cardinality alone.

## Eight relationship contract

| ID | Constraint | Child → parent | Ordered keys | Action / deferral | Source status |
|---|---|---|---|---|---|
| A | `eazinvoice_journal_lines_journal_id_fkey` | `public.eazinvoice_journal_lines` → `public.eazinvoice_journal_entries` | `journal_id` → `id` | UPDATE NO ACTION; DELETE CASCADE; immediate, nondeferrable | `database/migrations/009_accounting_journals_and_books.sql` lines 3–4 |
| B | `eazinvoice_journal_lines_account_id_fkey` | `public.eazinvoice_journal_lines` → `public.eazinvoice_ledger_accounts` | `account_id` → `id` | UPDATE NO ACTION; DELETE NO ACTION; immediate, nondeferrable | `database/migrations/009_accounting_journals_and_books.sql` lines 6–7 |
| C | `a3_ledger_entry_transaction_company_fk` | ledger entries → ledger transactions | `company_id,transaction_id` → `company_id,id` | NO ACTION; not deferred | candidate SQL lines 1–120 |
| D | `a3_ledger_entry_account_company_fk` | ledger entries → ledger accounts | `company_id,account_id` → `company_id,id` | NO ACTION; not deferred | candidate SQL lines 1–120 |
| E | `a3_journal_line_entry_company_fk` | journal lines → journal entries | `company_id,journal_id` → `company_id,id` | NO ACTION; not deferred | candidate SQL lines 1–120 |
| F | `a3_journal_line_account_company_fk` | journal lines → ledger accounts | `company_id,account_id` → `company_id,id` | NO ACTION; not deferred | candidate SQL lines 1–120 |
| G | `a3_financial_event_exact_journal_fk` | financial events → journal entries | `company_id,journal_id,id` → `company_id,id,financial_event_id` | UPDATE/DELETE NO ACTION; DEFERRABLE INITIALLY DEFERRED; NOT VALID | `group-a3-03-financial-relationship-constraints-CANDIDATE-NOT-APPROVED.sql` lines 19–20 |
| H | `a3_journal_exact_financial_event_fk` | journal entries → financial events | `company_id,financial_event_id,id` → `company_id,id,journal_id` | UPDATE/DELETE NO ACTION; DEFERRABLE INITIALLY DEFERRED; NOT VALID | `group-a3-03-financial-relationship-constraints-CANDIDATE-NOT-APPROVED.sql` lines 19–20 |

For every relationship, the supporting unique index must be the exact `conindid` target, B-tree, unique, valid, ready, immediate, predicate/expression-free, with ordered operator classes/collations and `indnullsnotdistinct=false`. Expected outgoing tuples are child-column automatic dependencies, parent-column normal dependencies, and the supporting-index normal dependency: `2k+1` for ordinary nonpartitioned FKs. Expected incoming tuples are four internal trigger-to-constraint tuples, each `(pg_trigger, trigger_oid, 0, pg_constraint, constraint_oid, 0, i)` with exactly one role per relationship.

## Trigger contract

Child: `pg_catalog.RI_FKey_check_ins` mask 5 and `RI_FKey_check_upd` mask 17. Parent: `RI_FKey_noaction_upd` mask 17 and either `RI_FKey_noaction_del` mask 9 for replacement NO ACTION or `RI_FKey_cascade_del` mask 9 for historical relationship A. All are AFTER ROW, enabled, constraint-associated, index-associated, and exactly one per role. Historical A is nondeferrable/initially immediate. For G/H the constraint is DEFERRABLE INITIALLY DEFERRED, so the check/action trigger contract must preserve the deferred properties from the originating declaration.

## Expected-absent legacy contracts

The four legacy relationships declared `EXPECTED_ABSENT` in the candidate reconciliation remain separate negative contracts; absence is verified by exact constraint identity, not by an unrestricted relation scan.

## Fail-closed conditions

Reject missing, unexpected, duplicate or multiplicity-mismatched tuples; unresolved operator arrays; unsupported partitioned/inherited relation structures; wrong namespace/function identity; wrong action, deferral, index semantics, validation state, relation orientation, or constraint association. Live catalog and historical-data verification remain deferred.
