# Phase 3B.8 — Target 2 Preparation

This is configuration-only documentation. It does not authorize Docker or PostgreSQL execution.

Target 2 is explicitly allowlisted as:

- ID: `phase3a-upgrade-rehearsal-2`
- Host: `127.0.0.1`
- Port: `55493`
- Database: `eazinvoice_phase3a_upgrade_rehearsal_2`
- Container: `eazinvoice-phase3a-upgrade-rehearsal-2`
- Volume: `eazinvoice-upgrade-data-2`
- Network: `eazinvoice-phase3a-upgrade-net-2`
- Secret file: `.env.phase3a-a1-2`
- Evidence directory: `evidence/phase3a-upgrade-rehearsal-2`

Target 1 (`55492`) remains preserved and is never reused. Target 2 must be selected explicitly with `PHASE3A_TARGET_ID=phase3a-upgrade-rehearsal-2`; arbitrary target values and mixed identity fields are rejected. The same approved immutable PostgreSQL image digest is required.

Before any future authorization, run the non-mutating preflight with the Target 2 connection string and secret file. Do not set `PHASE3A_EXECUTION_APPROVED` during preparation. Target 2 has no provisioned Docker resources as a result of this phase.
