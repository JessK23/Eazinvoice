# Batch A1 validator correction report

Status: `EAZINVOICE_OPTION_B_GATE_2B_A_CIR_CHECKPOINT_1_PARTIAL`

The validator now emits stable defect identifiers and rejects the current Batch A1 candidate. It checks exact expected FK name/definition pairs, resource-specific trigger attachments, descriptor hash pinning, superseded-candidate exclusion, and the known ownership, uniqueness, dependency-guard, catalog-attribute and audit deficiencies.

Current candidate result: rejected. Offline structural acceptance is not granted.

Focused command:

```powershell
node --test tests/option-b-gate-2b-a-object-validator.test.js tests/option-b-gate-2b-a-batch-a1.test.js tests/option-b-gate-2b-a-remediation-r2-2.test.js
```

Result: 15 passed, 0 failed, 0 skipped, 0 TODO. Syntax and `git diff --check` passed.

The current candidate is rejected for missing executable ownership type checks, missing historical uniqueness replacement, ineffective dependency-count guard, incomplete exact index catalog guard, and incomplete historical audit coverage. The eight SQL units were not modified.

This is still an offline source validator; it does not establish deployed PostgreSQL catalog state, historical data compatibility, or application runtime compatibility. The requested 30 individually named negative fixtures and a complete synthetic positive fixture remain additional test coverage, not silently reported as complete.

No PostgreSQL, SQL, migration, role, grant, RLS, service, VM, or production operation was performed.
