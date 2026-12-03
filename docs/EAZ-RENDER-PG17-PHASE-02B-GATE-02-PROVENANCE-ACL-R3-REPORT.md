# EAZ-RENDER-PG17-PHASE-02B-GATE-02 — provenance ACL R3

Status: `EAZ_RENDER_PG17_PHASE_02B_GATE_02_PROVENANCE_ACL_R3_BLOCKED`

## Finding

The repository contains no reviewed native Windows binding for obtaining a
security descriptor from an already opened file handle, resolving owner/ACE
SIDs, checking ancestor descriptors, and reading from that same handle. Node’s
standard filesystem APIs do not expose the required Windows security APIs.

Existing PowerShell `Get-Acl` helpers return structured .NET ACL objects, but
they inspect a path separately from the later Node file read. They therefore do
not establish the required same-object, replacement-resistant guarantee. The
existing `icacls.exe` usage elsewhere is not an acceptable security authority
for this requirement, especially because localized text parsing would be
unsafe.

## Preserved contract

The existing fail-closed adapter boundary remains intact. It requires:

- execution-account owner SID;
- execution-account read access;
- SYSTEM Full Control as an approved policy exception;
- no broad access-granting ACEs;
- disabled inheritance;
- safe parent-directory permissions;
- no reparse points or replacement;
- bounded same-handle read and deterministic close.

No weaker fallback was introduced, and no real key or ACL was accessed.

## Verification

- Focused native provisioning tests: 14 passed, 0 failed.
- Node syntax check: passed.
- `git diff --check`: passed with existing line-ending warnings.
- Controlled Windows fixture tests: not run because the trusted native adapter
  is unavailable and no real key/ACL provisioning is authorized.

## Files modified

Only this report was added. No source or test files were modified in R3.

## Required next step

Provide and independently review a native Windows implementation using a
trusted binding to `CreateFile`/security-descriptor APIs (or an equivalent
reviewed library), with handle-bound descriptor inspection and read. Until
that implementation exists and is tested on disposable nonsecret fixtures,
live key provisioning and `initdb` remain blocked.
