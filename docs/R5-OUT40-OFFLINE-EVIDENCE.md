# R5-OUT40 offline implementation evidence

Source implementation and static verification only; no SQL executed. Gate B PARTIAL; Stage 3 NO-GO.

Unit05 78/78; cumulative Unit06 39/39 (older archive plus latest uploaded sources). The outgoing verifier parses rows independently against raw approved JSON and pins the reviewed enforcement skeleton. The fixture is symbolic, not a PostgreSQL emulator.

Known outside-scope defects: equality arrays in existing relationship loop use singleton ARRAY[98::oid] for multi-column FKs; nullability predicate is not contract-bound; incoming and trigger roles remain aggregate-derived. No claim of full candidate correctness.

## Individual register

| ID | Constraint identity | Reference identity | Reference sub-ID | Type | SQL line | Test |
|---|---|---|---|---|---:|---|
| 1 | constraint:public.eazinvoice_journal_lines:eazinvoice_journal_lines_journal_id_fkey | relation:public.eazinvoice_journal_lines | attnum:public.eazinvoice_journal_lines.journal_id | a | 12 | OUT40 declaration 1: count-preserving substitution PASS |
| 2 | constraint:public.eazinvoice_journal_lines:eazinvoice_journal_lines_journal_id_fkey | relation:public.eazinvoice_journal_entries | attnum:public.eazinvoice_journal_entries.id | n | 13 | OUT40 declaration 2: count-preserving substitution PASS |
| 3 | constraint:public.eazinvoice_journal_lines:eazinvoice_journal_lines_journal_id_fkey | index:public.eazinvoice_journal_entries_pkey | 0 | n | 14 | OUT40 declaration 3: count-preserving substitution PASS |
| 4 | constraint:public.eazinvoice_journal_lines:eazinvoice_journal_lines_account_id_fkey | relation:public.eazinvoice_journal_lines | attnum:public.eazinvoice_journal_lines.account_id | a | 15 | OUT40 declaration 4: count-preserving substitution PASS |
| 5 | constraint:public.eazinvoice_journal_lines:eazinvoice_journal_lines_account_id_fkey | relation:public.eazinvoice_ledger_accounts | attnum:public.eazinvoice_ledger_accounts.id | n | 16 | OUT40 declaration 5: count-preserving substitution PASS |
| 6 | constraint:public.eazinvoice_journal_lines:eazinvoice_journal_lines_account_id_fkey | index:public.eazinvoice_ledger_accounts_pkey | 0 | n | 17 | OUT40 declaration 6: count-preserving substitution PASS |
| 7 | constraint:public.eazinvoice_ledger_entries:a3_ledger_entry_transaction_company_fk | relation:public.eazinvoice_ledger_entries | attnum:public.eazinvoice_ledger_entries.company_id | a | 18 | OUT40 declaration 7: count-preserving substitution PASS |
| 8 | constraint:public.eazinvoice_ledger_entries:a3_ledger_entry_transaction_company_fk | relation:public.eazinvoice_ledger_entries | attnum:public.eazinvoice_ledger_entries.transaction_id | a | 19 | OUT40 declaration 8: count-preserving substitution PASS |
| 9 | constraint:public.eazinvoice_ledger_entries:a3_ledger_entry_transaction_company_fk | relation:public.eazinvoice_ledger_transactions | attnum:public.eazinvoice_ledger_transactions.company_id | n | 20 | OUT40 declaration 9: count-preserving substitution PASS |
| 10 | constraint:public.eazinvoice_ledger_entries:a3_ledger_entry_transaction_company_fk | relation:public.eazinvoice_ledger_transactions | attnum:public.eazinvoice_ledger_transactions.id | n | 21 | OUT40 declaration 10: count-preserving substitution PASS |
| 11 | constraint:public.eazinvoice_ledger_entries:a3_ledger_entry_transaction_company_fk | index:public.a3_ledger_transactions_company_id_uq | 0 | n | 22 | OUT40 declaration 11: count-preserving substitution PASS |
| 12 | constraint:public.eazinvoice_ledger_entries:a3_ledger_entry_account_company_fk | relation:public.eazinvoice_ledger_entries | attnum:public.eazinvoice_ledger_entries.company_id | a | 23 | OUT40 declaration 12: count-preserving substitution PASS |
| 13 | constraint:public.eazinvoice_ledger_entries:a3_ledger_entry_account_company_fk | relation:public.eazinvoice_ledger_entries | attnum:public.eazinvoice_ledger_entries.account_id | a | 24 | OUT40 declaration 13: count-preserving substitution PASS |
| 14 | constraint:public.eazinvoice_ledger_entries:a3_ledger_entry_account_company_fk | relation:public.eazinvoice_ledger_accounts | attnum:public.eazinvoice_ledger_accounts.company_id | n | 25 | OUT40 declaration 14: count-preserving substitution PASS |
| 15 | constraint:public.eazinvoice_ledger_entries:a3_ledger_entry_account_company_fk | relation:public.eazinvoice_ledger_accounts | attnum:public.eazinvoice_ledger_accounts.id | n | 26 | OUT40 declaration 15: count-preserving substitution PASS |
| 16 | constraint:public.eazinvoice_ledger_entries:a3_ledger_entry_account_company_fk | index:public.a3_ledger_accounts_company_id_uq | 0 | n | 27 | OUT40 declaration 16: count-preserving substitution PASS |
| 17 | constraint:public.eazinvoice_journal_lines:a3_journal_line_entry_company_fk | relation:public.eazinvoice_journal_lines | attnum:public.eazinvoice_journal_lines.company_id | a | 28 | OUT40 declaration 17: count-preserving substitution PASS |
| 18 | constraint:public.eazinvoice_journal_lines:a3_journal_line_entry_company_fk | relation:public.eazinvoice_journal_lines | attnum:public.eazinvoice_journal_lines.journal_id | a | 29 | OUT40 declaration 18: count-preserving substitution PASS |
| 19 | constraint:public.eazinvoice_journal_lines:a3_journal_line_entry_company_fk | relation:public.eazinvoice_journal_entries | attnum:public.eazinvoice_journal_entries.company_id | n | 30 | OUT40 declaration 19: count-preserving substitution PASS |
| 20 | constraint:public.eazinvoice_journal_lines:a3_journal_line_entry_company_fk | relation:public.eazinvoice_journal_entries | attnum:public.eazinvoice_journal_entries.id | n | 31 | OUT40 declaration 20: count-preserving substitution PASS |
| 21 | constraint:public.eazinvoice_journal_lines:a3_journal_line_entry_company_fk | index:public.a3_journal_entries_company_id_uq | 0 | n | 32 | OUT40 declaration 21: count-preserving substitution PASS |
| 22 | constraint:public.eazinvoice_journal_lines:a3_journal_line_account_company_fk | relation:public.eazinvoice_journal_lines | attnum:public.eazinvoice_journal_lines.company_id | a | 33 | OUT40 declaration 22: count-preserving substitution PASS |
| 23 | constraint:public.eazinvoice_journal_lines:a3_journal_line_account_company_fk | relation:public.eazinvoice_journal_lines | attnum:public.eazinvoice_journal_lines.account_id | a | 34 | OUT40 declaration 23: count-preserving substitution PASS |
| 24 | constraint:public.eazinvoice_journal_lines:a3_journal_line_account_company_fk | relation:public.eazinvoice_ledger_accounts | attnum:public.eazinvoice_ledger_accounts.company_id | n | 35 | OUT40 declaration 24: count-preserving substitution PASS |
| 25 | constraint:public.eazinvoice_journal_lines:a3_journal_line_account_company_fk | relation:public.eazinvoice_ledger_accounts | attnum:public.eazinvoice_ledger_accounts.id | n | 36 | OUT40 declaration 25: count-preserving substitution PASS |
| 26 | constraint:public.eazinvoice_journal_lines:a3_journal_line_account_company_fk | index:public.a3_ledger_accounts_company_id_uq | 0 | n | 37 | OUT40 declaration 26: count-preserving substitution PASS |
| 27 | constraint:public.eazinvoice_financial_events:a3_financial_event_exact_journal_fk | relation:public.eazinvoice_financial_events | attnum:public.eazinvoice_financial_events.company_id | a | 38 | OUT40 declaration 27: count-preserving substitution PASS |
| 28 | constraint:public.eazinvoice_financial_events:a3_financial_event_exact_journal_fk | relation:public.eazinvoice_financial_events | attnum:public.eazinvoice_financial_events.journal_id | a | 39 | OUT40 declaration 28: count-preserving substitution PASS |
| 29 | constraint:public.eazinvoice_financial_events:a3_financial_event_exact_journal_fk | relation:public.eazinvoice_financial_events | attnum:public.eazinvoice_financial_events.id | a | 40 | OUT40 declaration 29: count-preserving substitution PASS |
| 30 | constraint:public.eazinvoice_financial_events:a3_financial_event_exact_journal_fk | relation:public.eazinvoice_journal_entries | attnum:public.eazinvoice_journal_entries.company_id | n | 41 | OUT40 declaration 30: count-preserving substitution PASS |
| 31 | constraint:public.eazinvoice_financial_events:a3_financial_event_exact_journal_fk | relation:public.eazinvoice_journal_entries | attnum:public.eazinvoice_journal_entries.id | n | 42 | OUT40 declaration 31: count-preserving substitution PASS |
| 32 | constraint:public.eazinvoice_financial_events:a3_financial_event_exact_journal_fk | relation:public.eazinvoice_journal_entries | attnum:public.eazinvoice_journal_entries.financial_event_id | n | 43 | OUT40 declaration 32: count-preserving substitution PASS |
| 33 | constraint:public.eazinvoice_financial_events:a3_financial_event_exact_journal_fk | index:public.a3_journal_entries_company_id_event_uq | 0 | n | 44 | OUT40 declaration 33: count-preserving substitution PASS |
| 34 | constraint:public.eazinvoice_journal_entries:a3_journal_exact_financial_event_fk | relation:public.eazinvoice_journal_entries | attnum:public.eazinvoice_journal_entries.company_id | a | 45 | OUT40 declaration 34: count-preserving substitution PASS |
| 35 | constraint:public.eazinvoice_journal_entries:a3_journal_exact_financial_event_fk | relation:public.eazinvoice_journal_entries | attnum:public.eazinvoice_journal_entries.financial_event_id | a | 46 | OUT40 declaration 35: count-preserving substitution PASS |
| 36 | constraint:public.eazinvoice_journal_entries:a3_journal_exact_financial_event_fk | relation:public.eazinvoice_journal_entries | attnum:public.eazinvoice_journal_entries.id | a | 47 | OUT40 declaration 36: count-preserving substitution PASS |
| 37 | constraint:public.eazinvoice_journal_entries:a3_journal_exact_financial_event_fk | relation:public.eazinvoice_financial_events | attnum:public.eazinvoice_financial_events.company_id | n | 48 | OUT40 declaration 37: count-preserving substitution PASS |
| 38 | constraint:public.eazinvoice_journal_entries:a3_journal_exact_financial_event_fk | relation:public.eazinvoice_financial_events | attnum:public.eazinvoice_financial_events.id | n | 49 | OUT40 declaration 38: count-preserving substitution PASS |
| 39 | constraint:public.eazinvoice_journal_entries:a3_journal_exact_financial_event_fk | relation:public.eazinvoice_financial_events | attnum:public.eazinvoice_financial_events.journal_id | n | 50 | OUT40 declaration 39: count-preserving substitution PASS |
| 40 | constraint:public.eazinvoice_journal_entries:a3_journal_exact_financial_event_fk | index:public.a3_financial_events_company_id_journal_uq | 0 | n | 51 | OUT40 declaration 40: count-preserving substitution PASS |

All rows: classid pg_constraint, objsubid 0, refclassid pg_class. Resolution lines 53–74; expected 75–76; observed 77–80; multiset 81–82; rejection 85–87.

## SHA-256

- `database/design/option-b-corrected-track/implementation/group-a3-05-restrictive-dependency-reconciliation-CANDIDATE-NOT-APPROVED.sql`: `888FAA4CF150EB775E1B7DC69BE88F0DABE9C6985AAE00308E23E4D8FB1FC20F`
- `scripts/a3-unit05-contract-compiler.mjs`: `E607DE32722A79572A840C75908D7D2CC46829FE8B0F7525E954409D7A417AA9`
- `scripts/a3-unit05-source-verifier.mjs`: `C35F9078A1B9EFD1D45F44517C724567A2D099FDB89BDF59C3239CDE3D828FB0`
- `scripts/a3-unit05-source-validator.mjs`: `D4B128C390A7770D8B8EAA5AF556D12D6F7091D3CCABDE862936EF371A9AF544`
- `tests/a3-unit05-source.test.js`: `CE7090F36DBB36603F854A7FFD45FE7A8333CEB8109C137C417A4D7CD162B309`
