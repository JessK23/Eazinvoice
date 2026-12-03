# EAZ-RENDER-PG17-PHASE-02B-GATE-02 — provenance ACL R2

Status: `EAZ_RENDER_PG17_PHASE_02B_GATE_02_PROVENANCE_ACL_R2_PARTIAL`

## Implementation

Added `readProvenanceKeyWithHandle()` as the production boundary for a trusted
Windows security adapter. It requires a verified handle, rejects replacement,
reparse points, unverified security, malformed key content, and oversized
reads, and closes the handle in a `finally` block. The existing structured ACL
validator remains fail-closed and requires owner/SYSTEM-only non-inherited
Allow-read evidence for the file and parent.

The permitted policy is SID-based: the approved execution-account SID owns the
file and may read it; SYSTEM may read it; no other principals, inherited ACEs,
write/delete/permission-modification rights, or unsafe parent-directory access
are accepted. Administrators are not treated as safely restricted by this
policy; local administrators and SYSTEM can bypass ordinary ACL assurances.

## Important limitation

The repository has no trusted native Windows security-descriptor and
same-handle inspection implementation or dependency. The default production
path therefore fails closed with an adapter-unavailable error. No localized
`icacls` parsing or path-based read fallback was introduced. A future adapter
must obtain SIDs/ACEs for the opened object and ancestors, detect reparse and
replacement, and read from that same handle.

## Offline validation

The added mocked tests cover verified owner/ACL evidence, unsafe descriptors,
reparse/replacement signals, malformed keys, adapter unavailability, bounded
same-handle reads, deterministic close, and failure paths. No real key or
Windows ACL was accessed.

Live key provisioning remains blocked until a trusted Windows adapter is
implemented and independently reviewed.
