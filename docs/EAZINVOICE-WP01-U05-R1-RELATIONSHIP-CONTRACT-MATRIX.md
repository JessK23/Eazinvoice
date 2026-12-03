# Unit05 Six-Row Source-to-Source Contract Matrix

Offline source contract; legacy catalog presence/absence and all OID/dependency values require live verification.

| # | Historical source | Child → parent | Legacy name/status | Replacement | Target |
|---:|---|---|---|---|---|
| 1 | migrations 008/009; Unit03/Unit05 | ledger_entries(company_id,transaction_id) → ledger_transactions(company_id,id) | `eazinvoice_ledger_entries_transaction_id_fkey`; expected absent unless catalog proves present | `a3_ledger_entry_transaction_company_fk` | `a3_ledger_transactions_company_id_uq` |
| 2 | migrations 008/009; Unit03/Unit05 | ledger_entries(company_id,account_id) → ledger_accounts(company_id,id) | `eazinvoice_ledger_entries_account_id_fkey`; expected absent unless catalog proves present | `a3_ledger_entry_account_company_fk` | `a3_ledger_accounts_company_id_uq` |
| 3 | migrations 009/023; Unit03/Unit05 | journal_lines(company_id,journal_id) → journal_entries(company_id,id) | `eazinvoice_journal_lines_journal_id_fkey`; expected absent unless catalog proves present | `a3_journal_line_entry_company_fk` | `a3_journal_entries_company_id_uq` |
| 4 | migrations 009/023; Unit03/Unit05 | journal_lines(company_id,account_id) → ledger_accounts(company_id,id) | `eazinvoice_journal_lines_account_id_fkey`; expected absent unless catalog proves present | `a3_journal_line_account_company_fk` | `a3_ledger_accounts_company_id_uq` |
| 5 | migrations 013/023/044; Unit03/Unit05 | financial_events(company_id,journal_id,id) → journal_entries(company_id,id,financial_event_id) | `eazinvoice_financial_events_journal_id_fkey`; expected absent unless catalog proves present | `a3_financial_event_exact_journal_fk` | `a3_journal_entries_company_id_event_uq` |
| 6 | migrations 013/023/044; Unit03/Unit05 | journal_entries(company_id,financial_event_id,id) → financial_events(company_id,id,journal_id) | `eazinvoice_journal_entries_financial_event_id_fkey`; expected absent unless catalog proves present | `a3_journal_exact_financial_event_fk` | `a3_financial_events_company_id_journal_uq` |

All six replacement rows are independently enumerated in the candidate source. Historical names are not treated as present merely because they are named; the read-only lookup must establish exact catalog presence or absence.
