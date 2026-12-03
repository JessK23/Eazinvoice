# EAZ-RENDER-PG17-PHASE-02B-GATE-02 — provenance ACL validation

Status: `EAZ_RENDER_PG17_PHASE_02B_GATE_02_PROVENANCE_ACL_R1_PARTIAL`

## Root cause

The CLI previously read any readable path supplied as
`--provenance-key-file`. It did not canonicalize against the repository,
inspect reparse points, validate owner or ACL entries, reject inheritance, or
bind consumption to a safely held handle.

## Remediation

Added `validateAndReadProvenanceKey()`. It fail-closes unless injected trusted
security evidence proves an absolute path outside the repository, ordinary
file/parent objects, expected owner, non-inherited Allow rules limited to the
approved owner and SYSTEM read access, and a strict 64-hex-character key. Key
contents are never included in errors or evidence.

The key is consumed through a required `readThroughHandle` callback, providing
an explicit boundary for a Windows handle-bound implementation. The default
CLI path now fails closed because Node alone does not provide the required
trusted Windows ACL and handle inspector in this wrapper.

## Offline coverage

Focused tests cover valid evidence, reparse points, unauthorized principals,
write access, inherited entries, malformed key material, and missing trusted
inspection. Existing native provisioning tests remain intact. No real key or
filesystem ACL was read or changed.

## Residual limitation

The production Windows ACL reader and handle-bound no-replacement read are not
implemented in this source-only correction. Therefore live key provisioning
cannot yet be considered safe; the default behavior is fail closed. A future
Windows-specific implementation must obtain the file/parent security
descriptors and consume the key through the same verified handle before live
authorization.
