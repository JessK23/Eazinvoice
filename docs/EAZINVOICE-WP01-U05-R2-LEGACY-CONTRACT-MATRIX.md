# U05-R2 Legacy Contract Matrix

| Child relation | Legacy constraint | Historical contract | Legacy validation |
|---|---|---|---|
| `eazinvoice_ledger_entries` | `eazinvoice_ledger_entries_transaction_id_fkey` | `EXPECTED_ABSENT` | false |
| `eazinvoice_ledger_entries` | `eazinvoice_ledger_entries_account_id_fkey` | `EXPECTED_ABSENT` | false |
| `eazinvoice_journal_lines` | `eazinvoice_journal_lines_journal_id_fkey` | `EXPECTED_PRESENT` | true |
| `eazinvoice_journal_lines` | `eazinvoice_journal_lines_account_id_fkey` | `EXPECTED_PRESENT` | true |
| `eazinvoice_financial_events` | `eazinvoice_financial_events_journal_id_fkey` | `EXPECTED_ABSENT` | false |
| `eazinvoice_journal_entries` | `eazinvoice_journal_entries_financial_event_id_fkey` | `EXPECTED_ABSENT` | false |

The matrix is derived from migrations 008, 009 and 013 inspected offline. It is a candidate contract, not deployed catalog evidence.
