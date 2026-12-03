# WP01 Unit05 R5 116-declaration register

The authoritative declaration inventory is preserved byte-for-byte in `docs/EAZINVOICE-WP01-U05-FK-CONTRACT-HISTORICAL-VERIFIED-V1.0.json` and is independently enumerated in `docs/R5-TRG32-IN32-OFFLINE-EVIDENCE.md`:

- Present relationships: 8
- Expected-absent relationships: 4
- Outgoing dependency declarations: 40
- Trigger-role declarations: 32
- Incoming dependency declarations: 32
- Total declarations: 116

The evidence document enumerates each trigger and incoming declaration individually and the 40 outgoing rows individually. The package tests provide count-preserving mutation coverage for every indexed declaration. This register intentionally does not duplicate or alter the approved contract bytes.

Offline status: all 116 have source/fixture evidence. Live PostgreSQL catalog verification remains outstanding.
