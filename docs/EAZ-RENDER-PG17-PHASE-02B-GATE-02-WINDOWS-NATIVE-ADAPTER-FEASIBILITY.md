# EAZ-RENDER-PG17-PHASE-02B-GATE-02 — Windows native adapter feasibility

Status: `EAZ_RENDER_PG17_PHASE_02B_GATE_02_NATIVE_ADAPTER_PARTIAL`

This is a read-only feasibility assessment. No helper was implemented or
executed; no key, ACL, database, or PostgreSQL utility was accessed.

## Environment findings

- `dotnet.exe` is installed at `C:\Program Files\dotnet\dotnet.exe`.
- Installed runtimes include .NET 6.0.35, 8.0.34, and 10.0.15, including
  WindowsDesktop runtimes.
- No .NET SDK was reported by `dotnet --list-sdks`; a C# helper cannot be
  built locally without an SDK or another separately approved compiler.
- `csc.exe` and `msbuild.exe` were not available through the inspected command
  lookup.
- Windows OS version/architecture could not be read because the CIM query was
  denied. This is an environment-inspection limitation, not evidence of an
  unsupported OS.
- Node.js is `v24.19.0`.
- No existing native Windows security binding is present in the repository.

## Feasible native design

A minimal signed/pinned .NET Windows helper could use P/Invoke without third-
party packages:

1. `CreateFileW` with read access, share flags, and no-follow/reparse-aware
   flags where supported.
2. `GetFileInformationByHandleEx` for file identity and reparse attributes.
3. `GetFinalPathNameByHandleW` to compare the opened object with the approved
   canonical path without trusting a second path lookup.
4. `GetSecurityInfo`/`GetNamedSecurityInfo`-equivalent handle-based APIs and
   `advapi32` security-descriptor functions to obtain owner SID and DACL.
5. SID-based ACE validation: execution-account owner/read, SYSTEM Full Control,
   no broad Allow ACEs, no inherited entries, no unsafe parent permissions.
6. Bounded handle reads, strict 32-byte/64-hex key validation, deterministic
   handle closure, and redacted structured status output.

The helper should compute the HMAC inside the helper and return only a
nonsecret status/signature, avoiding raw key material crossing into Node.

## Wrapper integration

The existing `runBoundedProcess()` can invoke a pinned absolute helper path
with `shell: false`, an argument array, timeout, cancellation, and redacted
stderr. The wrapper would need a reviewed helper invocation contract and a
SHA-256 pin for the helper executable. It must continue to bind the operation
to `init`, cluster ID, canonical data directory, executable identity, and
provenance payload. No additional lifecycle operation should be exposed.

The helper response must be bounded, machine-readable, and authenticated or
otherwise tied to the same request. Node must reject unexpected fields,
nonzero exit, malformed output, or helper identity/hash mismatch.

## Threat model and limitations

Handle-based descriptor inspection reduces path replacement and reparse races,
but cannot protect against a local administrator or SYSTEM replacing the helper,
key, or parent directory. The helper executable must therefore be pinned and
stored in a protected location. Process termination on Windows still requires
explicit testing; `child.kill()` is not proof of process-tree termination.

ACL ownership does not prevent the owner or an administrator from changing the
DACL. That limitation must remain explicit in acceptance evidence.

## Build and test requirements

The helper can likely be built with the WindowsDesktop/.NET runtime APIs and
framework references, but the current machine lacks an SDK/compiler. A future
implementation requires a separately approved build environment or approved
SDK installation, followed by hash pinning.

Offline tests should use a disposable nonsecret fixture and cover owner/ACE
variants, inheritance, broad principals, parent replacement rights, reparse
points, handle identity changes, malformed descriptors, bounded reads, helper
timeouts, malformed output, executable hash mismatch, and deterministic close.
Actual Windows tests must never use the real provenance-key path.

## Decision

The API approach is technically feasible, but implementation cannot proceed
safely in the current repository environment because no compiler/SDK or trusted
native binding is available and the Windows version/architecture could not be
verified. Keep key provisioning and `initdb` blocked until the helper is built,
hash-pinned, independently reviewed, and tested on disposable nonsecret
fixtures.
