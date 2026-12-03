# WP01-R3S Relationship Source Matrix

Offline source evidence only; PostgreSQL catalog verification remains outstanding. Source: `database/design/option-b-corrected-track/implementation/group-a3-06-constraint-validation-CANDIDATE-NOT-APPROVED.sql`, relationship contract rows 15–35 (current file).

| # | Child / constraint | Parent / keys | Target | Candidate assertion |
|---:|---|---|---|---|
| 1 | ledger_entries / a3_ledger_entry_transaction_company_fk | ledger_transactions / company_id,transaction_id → company_id,id | a3_ledger_transactions_company_id_uq | exact columns/types/index and FK catalog state |
| 2 | ledger_entries / a3_ledger_entry_account_company_fk | ledger_accounts / company_id,account_id → company_id,id | a3_ledger_accounts_company_id_uq | same |
| 3 | journal_lines / a3_journal_line_entry_company_fk | journal_entries / company_id,journal_id → company_id,id | a3_journal_entries_company_id_uq | same |
| 4 | journal_lines / a3_journal_line_account_company_fk | ledger_accounts / company_id,account_id → company_id,id | a3_ledger_accounts_company_id_uq | same |
| 5 | journal_entries / a3_journal_event_company_fk | financial_events / company_id,financial_event_id → company_id,id | a3_financial_events_company_id_uq | same |
| 6 | financial_events / a3_financial_event_journal_company_fk | journal_entries / company_id,journal_id → company_id,id | a3_journal_entries_company_id_uq | same |
| 7 | financial_events / a3_financial_event_exact_journal_fk | journal_entries / company_id,journal_id,id → company_id,id,financial_event_id | a3_journal_entries_company_id_event_uq | deferrable, initially deferred |
| 8 | journal_entries / a3_journal_exact_financial_event_fk | financial_events / company_id,financial_event_id,id → company_id,id,journal_id | a3_financial_events_company_id_journal_uq | deferrable, initially deferred |
| 9 | ledger_accounts / a3_ledger_accounts_company_fk | companies / company_id → id | eazinvoice_companies_pkey | exact company FK |
| 10 | ledger_transactions / a3_ledger_transactions_company_fk | companies / company_id → id | eazinvoice_companies_pkey | exact company FK |
| 11 | ledger_entries / a3_ledger_entries_company_fk | companies / company_id → id | eazinvoice_companies_pkey | exact company FK |
| 12 | journal_entries / a3_journal_entries_company_fk | companies / company_id → id | eazinvoice_companies_pkey | exact company FK |
| 13 | journal_lines / a3_journal_lines_company_fk | companies / company_id → id | eazinvoice_companies_pkey | exact company FK |
| 14 | financial_events / a3_financial_events_company_fk | companies / company_id → id | eazinvoice_companies_pkey | exact company FK |
| 15 | ledger_accounts / a3_ledger_accounts_company_business_fk | companies / company_id,business_id → id,business_id | company_parent_pair_uq | parent consistency |
| 16 | ledger_transactions / a3_ledger_transactions_company_business_fk | companies / company_id,business_id → id,business_id | company_parent_pair_uq | parent consistency |
| 17 | ledger_entries / a3_ledger_entries_company_business_fk | companies / company_id,business_id → id,business_id | company_parent_pair_uq | parent consistency |
| 18 | journal_entries / a3_journal_entries_company_business_fk | companies / company_id,business_id → id,business_id | company_parent_pair_uq | parent consistency |
| 19 | journal_lines / a3_journal_lines_company_business_fk | companies / company_id,business_id → id,business_id | company_parent_pair_uq | parent consistency |
| 20 | financial_events / a3_financial_events_company_business_fk | companies / company_id,business_id → id,business_id | company_parent_pair_uq | parent consistency |

All rows are candidate assertions, not deployed-catalog evidence.
