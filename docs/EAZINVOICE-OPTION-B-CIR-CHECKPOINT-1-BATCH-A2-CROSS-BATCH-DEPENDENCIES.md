# Batch A2 Cross-Batch Dependencies

| Dependency | Owner batch | A2 treatment | Activation blocker |
|---|---|---|---|
| financial_event_id / reverses_financial_event_id | A3 | deferred | A3 canonical financial-event keys and type compatibility |
| journal_id / reverses_journal_id | A3 | deferred | A3 journal identity and posted immutability |
| vendor payment persistence | A3/application | not invented | actual target table/repository must be identified |
| candidate reservation/refund workflow | Checkpoint 2 | retained as candidate dependency | trusted mutator and idempotency acceptance |
