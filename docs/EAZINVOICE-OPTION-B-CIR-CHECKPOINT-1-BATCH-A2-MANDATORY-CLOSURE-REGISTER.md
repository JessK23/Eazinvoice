# Batch A2 Mandatory Closure Register

Status: **PARTIAL**. Integrated acceptance, migration preparation, schema activation and operational activation remain blocked.

The machine-readable register at `database/design/option-b-corrected-track/batch-a2-mandatory-closure-register.json` is authoritative for offline gating. It preserves unresolved R3.2R–R3.4 requirements and does not allow Batch A3 work to close them implicitly.

Every entry is intentionally open. Offline tests cannot establish PostgreSQL compilation, catalog state, historical ownership, dependency allowlists, or behavioral enforcement. Any future closure must add independently reviewable evidence and may not remove an entry without an approved register change.

## Required gate

The reusable validator rejects missing registers, duplicate IDs, unsupported classifications, missing evidence, unresolved blocking entries, and attempts to assert integrated acceptance while the register is PARTIAL. Batch A3 offline preparation is permitted, but integrated acceptance and Stage 3 remain blocked.
