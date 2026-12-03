# U05-R3 six-row relationship contract

| Child | Legacy contract | Replacement | Replacement actions | Legacy action distinction |
|---|---|---|---|---|
| `eazinvoice_ledger_entries` | `EXPECTED_ABSENT` | `a3_ledger_entry_transaction_company_fk` | NO ACTION | none |
| `eazinvoice_ledger_entries` | `EXPECTED_ABSENT` | `a3_ledger_entry_account_company_fk` | NO ACTION | none |
| `eazinvoice_journal_lines` | `EXPECTED_PRESENT` | `a3_journal_line_entry_company_fk` | NO ACTION | historical DELETE CASCADE |
| `eazinvoice_journal_lines` | `EXPECTED_PRESENT` | `a3_journal_line_account_company_fk` | NO ACTION | historical DELETE NO ACTION |
| `eazinvoice_financial_events` | `EXPECTED_ABSENT` | `a3_financial_event_exact_journal_fk` | NO ACTION, deferred | none |
| `eazinvoice_journal_entries` | `EXPECTED_ABSENT` | `a3_journal_exact_financial_event_fk` | NO ACTION, deferred | none |

The historical CASCADE distinction is retained as a separate contract and is not inferred from replacement semantics.
