# EazInvoice Phase 3B.5 — Remediation Blueprint

This package bridges the Phase 3A current-state audit and Phase 3B target architecture. It is implementation planning only. No production code, tests, migrations, configuration or dependencies were changed.

The master source is [01-current-target-master-matrix.md](./01-current-target-master-matrix.md). Every actionable finding has an `EAZ-3B5-*` ID, one primary disposition, risk, dependencies, package assignment, test needs, migration impact and runtime-verification status.

Special decisions: target production persistence is PostgreSQL with temporary runtime-store compatibility; registry-backed KYC is authoritative while legacy fields remain compatibility-only; Reports becomes the authoritative reporting owner; Expense and Quotation require new dedicated domain/workflow capability after deep repository search, but should reuse existing financial, document, tax and lifecycle primitives rather than create parallel engines.

Verdicts: **PHASE 3B.5 REMEDIATION BLUEPRINT — COMPLETE WITH UNRESOLVED ITEMS**; **READY FOR PHASE 3C WITH PRECONDITIONS**.

