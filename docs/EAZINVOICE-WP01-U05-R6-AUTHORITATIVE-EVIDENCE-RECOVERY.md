# WP01 Unit05 R6 authoritative evidence recovery

Repository-only recovery. No PostgreSQL or remote source access was performed.

## Architecture and policy sources

All eight requested files were found at the authoritative inventory paths and their actual SHA-256 values match the inventory:

| Path | SHA-256 | Result |
|---|---|---|
| `docs/architecture.md` | `F5F9D6AB64E209EA93D6170E2255F403EB1AB33AF36A6B4CE8D47D7D5295D4BE` | RECOVERED — EXACT AUTHORITATIVE MATCH |
| `docs/technical-architecture.md` | `8FDA3C7A139D77E49C0B84179D3EC529D27B3BD134B98C7C3DD5A99FDCFBFAFB` | RECOVERED — EXACT AUTHORITATIVE MATCH |
| `docs/EAZINVOICE-END-TO-END-PROCESS-AUDIT-AND-MASTER-ARCHITECTURE-ALIGNMENT-PROTOCOL-V1.0.md` | `07C4A82D7A6695FF1E711504C4EC6F47C9F03B88AA3814D477C426A8EE6EB1C6` | RECOVERED — EXACT AUTHORITATIVE MATCH |
| `docs/EAZINVOICE-ACCOUNTING-AND-FINANCIAL-INTEGRITY-POLICY-V1.0.md` | `52702E214D9F9B49A241B81C591A7D0BE36EF3D53DE74BE4F300119B3D8199FB` | RECOVERED — EXACT AUTHORITATIVE MATCH |
| `docs/EAZINVOICE-FINANCIAL-POSTING-AUTHORITY-AND-RECOGNITION-ADDENDUM-V1.0.md` | `E17DA647C88B3BCBC888EDA54C90B823FF0F8BDEA3C0BB3863803B96EBA0C2C9` | RECOVERED — EXACT AUTHORITATIVE MATCH |
| `docs/EAZINVOICE-FINANCIAL-POSTING-END-TO-END-ARCHITECTURE-AUDIT.md` | `92BD445622863C386E4FBCB8FCBA271DAA61C8BBEECA77D9EA228371CE4F0571` | RECOVERED — EXACT AUTHORITATIVE MATCH |
| `docs/STAGE-1C-ACCOUNTING-INTEGRITY.md` | `63C7F9D0EDA2BEC11E071B5488C4A6C21126EBF1B0B9C1EE619CF624AF9AB18C` | RECOVERED — EXACT AUTHORITATIVE MATCH |
| `docs/STAGE-1D-FINANCIAL-INTEGRITY.md` | `59320C8A9BD2EEA3B577E0049E88BAD16D2A04ACB0B484B3A5C5B323B1F11504` | RECOVERED — EXACT AUTHORITATIVE MATCH |

The inventory still records independent approval provenance as unresolved; exact file recovery does not establish approval.

## PostgreSQL source evidence

The locally retained `docs/research/postgresql-rel-17-11` snapshot contains the requested files. Their release/commit provenance is recorded as `REL_17_11` / `083ac033419f690758508e08c1736089384bbee8` in the existing evidence. Hashes:

- `src/backend/catalog/pg_constraint.c`: `FB2B2460E4C29278855CA91C256636AE4DA284D6EB3A25E73BE0F8232F97F5EA`
- `src/backend/commands/tablecmds.c`: `9DA6EFA639944F240E40DC4E7DA98BE647A6AB435996533DFC58DC52B07D0AA2`
- `src/backend/commands/trigger.c`: `7862DB14061F2817E7DC9A6C7B1A888F5A53BA1FA74DD259482DBD09ADF86F04`
- `src/include/catalog/pg_operator.dat`: `E23D10EA0F489F2A9E817A68EA74E727E43D42B3538C2E9631C8B0BC00119C61`

The snapshot is local evidence; no external provenance was fetched or independently re-established.

## Historical migration evidence

Migrations 008, 009, 013, 023 and 044 are present and included in the R6 package. The complete historical chain and deployed catalog state remain unresolved and require later authorized verification.

## Unresolved evidence

- Independent architecture approval record: not found in the authoritative inventory.
- Separate FIN-01–FIN-32 source files: not found; identifiers are consolidated in policy documents.
- Complete historical migration chain: not conclusively established.
- Live PostgreSQL catalog, role, trigger, dependency and data verification: not executed.
