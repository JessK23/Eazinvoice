# U05-R4A historical relationship contract

| Relationship | Source evidence | Expected legacy state | Child → parent | Types | Match/update/delete | Deferrability/validation |
|---|---|---|---|---|---|---|
| ledger entry → transaction | `database/migrations/008_accounting_foundation.sql:53` | EXPECTED_ABSENT | `ledger_entries(transaction_id)` → `ledger_transactions(id)` | text → text | n/a | n/a |
| ledger entry → account | `database/migrations/008_accounting_foundation.sql:56` | EXPECTED_ABSENT | `ledger_entries(account_id)` → `ledger_accounts(id)` | text → text | n/a | n/a |
| journal line → journal | `database/migrations/009_accounting_journals_and_books.sql:3` | EXPECTED_PRESENT | `journal_lines(journal_id)` → `journal_entries(id)` | text → text | SIMPLE / NO ACTION / CASCADE | not deferrable, validated at creation by declaration |
| journal line → account | `database/migrations/009_accounting_journals_and_books.sql:6` | EXPECTED_PRESENT | `journal_lines(account_id)` → `ledger_accounts(id)` | text → text | SIMPLE / NO ACTION / NO ACTION | not deferrable, validated at creation by declaration |
| financial event → journal | `database/migrations/013_financial_events_accounting_posting.sql:13` | EXPECTED_ABSENT | `financial_events(journal_id)` → `journal_entries(id)` | text → text | n/a | n/a |
| journal → financial event | `database/migrations/013_financial_events_accounting_posting.sql:31` | EXPECTED_ABSENT | `journal_entries(financial_event_id)` → `financial_events(id)` | text → text | n/a | n/a |

The expected-present legacy contracts must remain distinct from the replacement NO ACTION contracts. Complete catalog semantics, trigger identities and dependency tuples remain unverified until a separately authorized PostgreSQL catalog inspection.
