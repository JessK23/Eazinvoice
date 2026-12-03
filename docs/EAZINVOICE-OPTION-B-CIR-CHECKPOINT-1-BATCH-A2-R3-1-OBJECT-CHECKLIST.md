# Batch A2-R3.1 Required-Object Checklist

This checklist is source evidence only. All objects remain candidate-only and execution is disabled.

## Unit 01

- Canonical `eazinvoice_companies.id` and `business_id` type checks.
- Canonical `eazinvoice_businesses.id` type check.
- Historical primary-key constraint identity and text type checks.
- Historical ownership-column compatibility checks.
- Historical and underlying child/parent type comparisons.
- Explicit candidate-only preparation prerequisite; absent candidate tables are not classified as verified.

## Unit 02

- Seven historical `(company_id,id)` targets.
- Nine business-rule uniqueness requirements represented with preserved predicates and NULL semantics.
- Credit/vendor-credit three-column source targets required by Unit 03.
- Candidate-only reservation target gated on candidate table preparation.
- No duplicate partial number indexes alongside unconditional number indexes.

## Deferred coordination

The legacy payment/invoice composite relationship remains unresolved for A2-R3.2. No Unit 03 change is made in this package. No vendor-payment persistence table is created or inferred.
