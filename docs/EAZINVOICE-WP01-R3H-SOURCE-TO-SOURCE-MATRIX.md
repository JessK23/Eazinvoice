# WP01-R3H Unit06 Source-to-Source Matrix

Offline comparison of the Unit06 contract against the originating candidates. No catalog or SQL execution was performed.

| Contract field | Unit01 source | Unit02 source | Unit03 source | Unit06 enforcement |
|---|---|---|---|---|
| Child relation and company columns | `group-a3-01-resource-ownership-preparation...sql:5-16` | target declarations | relationship declarations | public child OID and ordered `conkey` names |
| Parent relation | FK references in Unit01:5-16 | target declarations | relationship declarations | independent public parent OID equals `confrelid` |
| Expected child/parent types | Unit01:19-20 | source columns | relationship columns | separate expected child/parent arrays |
| Target index | Unit01 FK targets:5-16 | `group-a3-02...sql:11-21` | relationship targets | `pg_index.indexrelid` and `indrelid` compared to expected parent |
| Referential semantics | Unit03 relationship definitions | target definitions | `group-a3-03...sql:15-20` | match, update/delete, deferrability and initial deferral |
| Application triggers | Unit03:64-95 | not applicable | trigger definitions | exact public relation, function, type, state, association and attributes |
| Canonical company pair | `canonical-company-schema...sql:16` | not applicable | not applicable | `company_parent_pair_uq` |
| Validation operations | Unit03 FK declarations | target list | relationship list | 20 schema-qualified `VALIDATE CONSTRAINT` statements |

## Twenty-row relationship register

The rows below are the exact Unit06 contract entries, reconciled to Unit01/02/03 source families. `types` are declared independently as `text` from the source contract; exact deployed catalog types remain live-unverified.

| # | Child | Constraint | Parent | Child key | Parent key | Target |
|---:|---|---|---|---|---|---|
| 1 | ledger_entries | a3_ledger_entry_transaction_company_fk | ledger_transactions | company_id,transaction_id | company_id,id | a3_ledger_transactions_company_id_uq |
| 2 | ledger_entries | a3_ledger_entry_account_company_fk | ledger_accounts | company_id,account_id | company_id,id | a3_ledger_accounts_company_id_uq |
| 3 | journal_lines | a3_journal_line_entry_company_fk | journal_entries | company_id,journal_id | company_id,id | a3_journal_entries_company_id_uq |
| 4 | journal_lines | a3_journal_line_account_company_fk | ledger_accounts | company_id,account_id | company_id,id | a3_ledger_accounts_company_id_uq |
| 5 | journal_entries | a3_journal_event_company_fk | financial_events | company_id,financial_event_id | company_id,id | a3_financial_events_company_id_uq |
| 6 | financial_events | a3_financial_event_journal_company_fk | journal_entries | company_id,journal_id | company_id,id | a3_journal_entries_company_id_uq |
| 7 | financial_events | a3_financial_event_exact_journal_fk | journal_entries | company_id,journal_id,id | company_id,id,financial_event_id | a3_journal_entries_company_id_event_uq |
| 8 | journal_entries | a3_journal_exact_financial_event_fk | financial_events | company_id,financial_event_id,id | company_id,id,journal_id | a3_financial_events_company_id_journal_uq |
| 9 | ledger_accounts | a3_ledger_accounts_company_fk | companies | company_id | id | eazinvoice_companies_pkey |
| 10 | ledger_transactions | a3_ledger_transactions_company_fk | companies | company_id | id | eazinvoice_companies_pkey |
| 11 | ledger_entries | a3_ledger_entries_company_fk | companies | company_id | id | eazinvoice_companies_pkey |
| 12 | journal_entries | a3_journal_entries_company_fk | companies | company_id | id | eazinvoice_companies_pkey |
| 13 | journal_lines | a3_journal_lines_company_fk | companies | company_id | id | eazinvoice_companies_pkey |
| 14 | financial_events | a3_financial_events_company_fk | companies | company_id | id | eazinvoice_companies_pkey |
| 15 | ledger_accounts | a3_ledger_accounts_company_business_fk | companies | company_id,business_id | id,business_id | company_parent_pair_uq |
| 16 | ledger_transactions | a3_ledger_transactions_company_business_fk | companies | company_id,business_id | id,business_id | company_parent_pair_uq |
| 17 | ledger_entries | a3_ledger_entries_company_business_fk | companies | company_id,business_id | id,business_id | company_parent_pair_uq |
| 18 | journal_entries | a3_journal_entries_company_business_fk | companies | company_id,business_id | id,business_id | company_parent_pair_uq |
| 19 | journal_lines | a3_journal_lines_company_business_fk | companies | company_id,business_id | id,business_id | company_parent_pair_uq |
| 20 | financial_events | a3_financial_events_company_business_fk | companies | company_id,business_id | id,business_id | company_parent_pair_uq |

The matrix is source evidence, not live catalog proof. The candidate remains execution-locked until trusted historical-audit and Unit05 dependency-reconciliation evidence is separately authorized and verified.
