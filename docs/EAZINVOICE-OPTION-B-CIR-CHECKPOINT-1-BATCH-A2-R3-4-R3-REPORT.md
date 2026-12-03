# EazInvoice Option B CIR Checkpoint 1 — Batch A2 R3.4 R3

## Status

`EAZINVOICE_OPTION_B_CIR_CHECKPOINT_1_BATCH_A2_R3_4_R3_OFFLINE_READY`

This R3 package closes the remaining offline source-level enforcement gap identified in the R2 review. It remains candidate-only and does not authorize PostgreSQL execution.

## Changes

| Area | Implementation evidence | Result |
|---|---|---|
| Restrictive reconciliation | `database/design/option-b-corrected-track/implementation/group-a2-r3-3-restrictive-reconciliation-CANDIDATE-NOT-APPROVED.sql:46-80` adds an executable `DO $$` gate that uniquely resolves each legacy object, requires a unique ready/valid/immediate replacement, and raises on failure. | Completed offline; catalog behavior remains live-unverified. |
| Pre-uniqueness enforcement | `.../group-a2-r3-3-pre-uniqueness-audit-CANDIDATE-NOT-APPROVED.sql:41-56` raises on each duplicate class, including nullable idempotency and provider-event predicates. | Completed offline; data results remain live-unverified. |
| Authoritative descriptor comparison | `tests/helpers/a2-r3b-validators.mjs:37-46` validates complete canonical definitions for the controlled `group-a2-r3-2r-` stage set across both descriptors, including artifact, hash, dependencies, transaction and gate. | Completed offline. |
| Regression coverage | `tests/option-b-gate-2b-a-batch-a2-r3-4.test.js:34-63` directly invokes the validator and checks executable fail-closed SQL patterns. | Completed offline. |
| Frozen source | `database/design/option-b-corrected-track/implementation/group-a2-r3-2r-financial-structural-prerequisites-CANDIDATE-NOT-APPROVED.sql` remains unchanged at SHA-256 `CFEDDDB50B535A6CA18FF6DEB4309E1F05F1A93E5746C2DF99C4E05E73151D5F`. | Preserved. |

The two dependency descriptors were aligned only in their R3.2 canonical transaction/gate fields; no operational manifest or numbered migration was changed.

## Verification

Focused command:

```powershell
node --test tests/option-b-gate-2b-a-batch-a2-r3-b.test.js tests/option-b-gate-2b-a-batch-a2-r3-4.test.js
```

Result: **26 passed, 0 failed, 0 skipped**.

Applicable offline suite:

```powershell
$files=Get-ChildItem tests -File | Where-Object {$_.Name -like 'option-b-phase-2b*' -or $_.Name -like 'option-b-gate-2b-a*'} | ForEach-Object FullName
node --test $files
git diff --check
```

Result: **281 passed, 0 failed, 0 skipped, 0 todo**; `git diff --check` completed without errors. No database connection or SQL execution was performed.

## Integrity hashes

| File | SHA-256 |
|---|---|
| `group-a2-r3-2r-catalog-verification-CANDIDATE-NOT-APPROVED.sql` | `2AE1621E691F9B1218A58DDC92CD2BB058CD9C4039A5A4E9AD68A15841D0E6A3` |
| `group-a2-r3-2r-stage-b-resource-column-catalog-CANDIDATE-NOT-APPROVED.sql` | `C03F9E95B5634F3DF6C8DEC89DD332EEA4263992FD9AA6FC59ED0E8592B68F74` |
| `group-a2-r3-3-pre-uniqueness-audit-CANDIDATE-NOT-APPROVED.sql` | `8C25BEF4A0D67DB10C3041429E5748CFAE296C8E7FB835A1892CE0B8F7A8F6B9` |
| `group-a2-r3-3-restrictive-reconciliation-CANDIDATE-NOT-APPROVED.sql` | `E8C34799D02635811C9132DD58150BE0A665E8FE1DB7207AB5036EB933EF60BD` |
| `tests/helpers/a2-r3b-validators.mjs` | `A77BFCFF15392390305B421DB31754BD2B63E8802F177FB8583343B36027CF80` |
| `tests/option-b-gate-2b-a-batch-a2-r3-4.test.js` | `AA6284A72F3EA04BDC6F9CB52EB3F091DDBE8B8247988B6B21C63F28C65E427D` |
| `database/design/option-b-corrected-track-a2-dependencies-DRAFT.json` | `13E9AE1BDA765C8A80C1D80E34218378181D163AE596C39D2E7CF725E790A204` |
| `database/design/option-b-corrected-track-dependencies-DRAFT.json` | `761C9ED8A6E04A4F23312F69C15A4D6F3F489F5F5C0952583E19B9B96C0F63D5` |

## Closure matrix

| Requirement | Status | Evidence / limitation |
|---|---|---|
| Restrictive reconciliation is fail-closed | Completed | Executable exception gate; no mutation. |
| Pre-uniqueness duplicate gate | Completed | 13 exception checks. |
| Complete controlled descriptor comparison | Completed | Public validator and mutation test. |
| Frozen architecture/source preservation | Completed | Frozen hash retained. |
| PostgreSQL catalog compilation | Deferred to live verification | No PostgreSQL was connected. |
| Historical duplicate/ownership results | Deferred to live verification | Requires target data. |
| Actual constraint/index/dependency state | Deferred to live verification | Requires PostgreSQL catalog. |
| Migration execution authorization | Blocked / not granted | All candidates remain `CANDIDATE-NOT-APPROVED`; Stage 3 remains NO-GO. |

## Archive

The complete source-review archive and machine-readable verification receipt are delivered alongside this report:

- `docs/EAZINVOICE-OPTION-B-CIR-CHECKPOINT-1-BATCH-A2-R3-4-R3-SOURCE-REVIEW.zip`
- `docs/EAZINVOICE-OPTION-B-CIR-CHECKPOINT-1-BATCH-A2-R3-4-R3-ARCHIVE-VERIFICATION.txt`

The archive excludes credentials, private keys, environment secrets, dumps and customer/KYC records.

## Remaining gates

Before any operational use, independently review the archive and perform separately authorized PostgreSQL 17 verification of SQL compilation, catalog identity, historical data, replacement-index semantics, dependency allowlists, role permissions and recovery behavior. No operational migration or Batch A2 execution is authorized by this report.

Archive receipt: 404 entries, 598192 bytes, SHA-256 92FE0C4792F8D3F9821FDFDDFD6954B3011A98728E8B585BC1F549FA69563004.
