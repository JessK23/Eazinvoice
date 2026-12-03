# EAZ-RENDER-PG17-PHASE-02B-GATE-02 — restricted init entrypoint

R1 was superseded by the R2 reconciliation report. R1 added the
`runAuthorizedInit()` programmatic operation and offline coverage for exact
target binding, operation-specific authorization, non-elevated execution,
wrong executable rejection, and manual-review handling after initialization
failure. It did not expose a direct CLI dispatch path; R2 corrects that
limitation while preserving R1 controls.
