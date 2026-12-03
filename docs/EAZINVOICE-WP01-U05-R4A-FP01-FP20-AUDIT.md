# U05-R4A FP01–FP20 current audit

The candidate implementation is frozen. Each row is an individual stage assessment; no row claims implementation acceptance.

| FP | FIN/source basis | Inputs/outputs | Authority/ownership | Historical | Candidate | Target | Verification | Gap/checkpoint/blocker |
|---:|---|---|---|---|---|---|---|---|
| 01 | financial event source | event → posting | posting authority | existing | unchanged | required | partial | lineage; R4B/live |
| 02 | invoice recognition | invoice → event | source authority | existing | unchanged | required | partial | source contract; R2-C |
| 03 | customer/vendor provenance | source ref → event | company scope | existing | unchanged | required | partial | ownership; R4B |
| 04 | payment allocation | payment → allocation | company authority | existing | unchanged | required | partial | same-company FK; A2 |
| 05 | journal linkage | journal → event | posting authority | existing | U05 affected | required | partial | exact FK dependency; R4B |
| 06 | ledger linkage | ledger entry → account/transaction | company authority | existing | U05 affected | required | partial | exact composite FK; R4B |
| 07 | accounting period | posting → open period | period authority | existing | unchanged | required | partial | live role/RLS |
| 08 | balance integrity | debit/credit → balance | financial authority | existing | unchanged | required | partial | historical audit |
| 09 | reversal | original → reversal | posting authority | existing | unchanged | required | partial | reciprocal integrity |
| 10 | refund | refund → source | source authority | existing | unchanged | required | partial | provenance |
| 11 | KYC authority | decision → subject | KYC authority | existing | unchanged | required | partial | live policy |
| 12 | company ownership | record → company | company authority | existing | unchanged | required | partial | company scope |
| 13 | final status | event → final state | posting authority | existing | unchanged | required | partial | trigger/live |
| 14 | audit trail | action → audit | security authority | existing | unchanged | required | partial | role boundary |
| 15 | immutability | posted row → guard | database authority | existing | unchanged | required | partial | Unit06/live |
| 16 | capability | request → capability | authorization authority | existing | unchanged | required | partial | expiry/revocation |
| 17 | transaction context | session → scope | connection authority | existing | unchanged | required | partial | pool cleanup |
| 18 | migration safety | plan → execution | migration authority | existing | unchanged | required | partial | operational lockout |
| 19 | reconciliation | catalog → decision | inspection authority | historical | U05 affected | required | partial | exact sets; R4B |
| 20 | acceptance evidence | evidence → approval | independent authority | historical | R4A evidence | required | partial | archive/live gates |

Pre-assessment and post-assessment conclusion for every stage: implementation remains frozen; R4A adds contract/evidence only. Exact line-level source mapping and complete 44-artifact inventory remain unresolved where not present in the approved baseline inventory.
