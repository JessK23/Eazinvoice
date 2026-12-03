# Batch A2-R3.1 Corrections Report

Status: `EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A2_R3_1_OFFLINE_PARTIAL`

## Unit 01

Previous source: `F550BF412C2779BBC0996A0E47B11B71FEE15DF8D843C988A310E6BBFCA46FA9`.

The previous implementation checked only historical ownership columns and candidate `id`/`company_id`. It now adds executable catalog checks for canonical company/business identifiers, historical primary-key identities and types, and the historical/underlying relationship type matrix. Missing objects or incompatible types raise exceptions. Candidate-only resources have an explicit preparation prerequisite and are not silently treated as complete.

## Unit 02

Previous source: `0D79885897051E6CA6FA2D58623A8E42265FED2BA2ED6F5E6115C1FF197F986C`.

The redundant partial credit-note and vendor-credit number indexes were removed. The unconditional number indexes remain. The missing credit-note `(company_id,id,source_invoice_id)` target was added. The reservation target now fails closed when its candidate-only table has not been separately prepared.

## Frozen scope

Units 03–08 and all Batch A1 SQL files were not modified by this package. The legacy payment/invoice relationship remains explicitly unresolved for A2-R3.2. Historical migrations and operational manifests remain unchanged.

## Verification

Focused A2 tests and the applicable offline suite must be rerun after packaging. No PostgreSQL connection or SQL execution is authorized.
