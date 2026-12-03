# WP01-R3S Application Trigger Matrix

Offline source comparison only; deployed catalog verification remains outstanding.

| Trigger | Unit03 source | Relation | Function | Contract | PG17 catalog basis |
|---|---:|---|---|---|
| a3_posted_automatic_event_event_ct | 64–66 | eazinvoice_financial_events | a3_check_posted_automatic_event | AFTER INSERT OR UPDATE, deferrable, initially deferred | `pg_trigger` docs lines 26–44; mask 21 |
| a3_posted_automatic_event_journal_ct | 67–69 | eazinvoice_journal_entries | a3_check_posted_automatic_event | AFTER INSERT OR UPDATE, deferrable, initially deferred | same |
| a3_financial_source_authority_ct | 93–95 | eazinvoice_financial_events | a3_validate_financial_source_authority | AFTER INSERT OR UPDATE OF source_type,source_id,business_id,company_id, deferrable, initially deferred | same; associated `contype='t'` per `pg_constraint` docs lines 20–38 |

Unit06 contains associated constraint name/type, owning relation, function identity, `tgtype=21`, enabled/internal/deferral checks and attribute checks for these rows.
