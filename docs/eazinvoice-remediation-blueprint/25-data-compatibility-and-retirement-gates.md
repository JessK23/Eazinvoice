# 25 — Data compatibility and retirement gates

Default for UI restructuring: no migration, no backfill. KYC requires dual-read and temporary compatibility derivation. Persistence normalization requires parity evidence, controlled cutover, rollback and lazy/explicit migration decision. Expense/Quotation require checking for latent generic records before schema design. Reports require source parity before retirement.

RETIRE is permitted only after replacement exists, all callers (Web/Mobile/Eazy) migrate, historical data is compatible, tests pass, runtime verification passes, and rollback is understood. EAZ-033/040.

