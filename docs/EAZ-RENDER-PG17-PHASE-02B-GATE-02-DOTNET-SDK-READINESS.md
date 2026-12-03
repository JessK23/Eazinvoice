# EAZ-RENDER-PG17-PHASE-02B-GATE-02 — .NET SDK readiness

Status: `EAZ_RENDER_PG17_PHASE_02B_GATE_02_DOTNET_SDK_PARTIAL`

This is a read-only assessment. No SDK, package, helper, key, ACL, or system
setting was changed.

## Environment

- Windows version observed through `ver`: `10.0.26300.9974`.
- Operating system architecture: 64-bit; process architecture: AMD64.
- CIM-based OS metadata was unavailable to the current client, so the exact
  product edition remains unverified.
- .NET is installed at `C:\Program Files\dotnet\dotnet.exe`.
- Installed runtimes: .NET 6.0.35, 8.0.34, and 10.0.15, including
  WindowsDesktop runtimes.
- `dotnet --list-sdks` returned no SDKs. `csc.exe` and `msbuild.exe` were not
  available through command lookup.
- The account is not currently elevated; Administrators is present as a
  deny-only group. Machine-wide installation permissions are therefore not
  established.
- A per-user SDK installation or extracted SDK under a dedicated user-owned
  directory is the safer planned scope, subject to separate approval.

## Selected SDK

The recommended pinned SDK is **.NET SDK 10.0.404, Windows x64**. The official
Microsoft .NET 10 download page lists this exact SDK release and Windows x64
asset: [Microsoft .NET 10 downloads](https://dotnet.microsoft.com/en-us/download/dotnet/10.0).

The SDK is appropriate for a small C# helper using Windows P/Invoke and no
third-party packages. The exact installer/archive filename and SHA-256 must be
taken from the Microsoft download metadata at the time of the separately
approved installation; no checksum is invented here.

## Trust and installation plan

1. Obtain the Windows x64 SDK 10.0.404 only from the official Microsoft
   download page.
2. Record the exact downloaded filename and URL before installation.
3. Verify the Microsoft Authenticode publisher/signature where an installer is
   used.
4. Verify the SHA-256 against Microsoft-published release metadata; stop if
   metadata is unavailable or mismatched.
5. Prefer a per-user or isolated extraction directory, such as a dedicated
   path under the user profile, rather than a machine-wide installation.
6. Invoke the SDK by absolute path or an explicit `DOTNET_ROOT` supplied only
   to the build process; do not modify system PATH.
7. Record the SDK executable hash, `dotnet --info`, source hash, and resulting
   helper hash.

An installer may require elevation and may change machine-wide state. An
isolated archive/per-user installation avoids that, but its archive signature,
hash, and extraction provenance still require review. No restart should be
assumed; the selected installation method must document whether one is needed.

## Build isolation

The helper project should target a pinned Windows-compatible framework, use no
NuGet packages, disable uncontrolled restore, and build from a clean source
tree with an explicit SDK path. The output executable must be stored outside
the repository’s mutable development paths, hashed, and pinned in the Node
wrapper. Any helper hash change requires a new review and authorization.

The helper should use Windows API P/Invoke only, perform security-descriptor
and same-handle validation internally, return bounded redacted status, and
never return raw key material to Node.

## Approvals and blockers

Separate approval is required for downloading/installing the SDK and for
choosing machine-wide versus per-user scope. The exact Microsoft asset
checksum remains to be recorded from trusted release metadata. The Windows
product edition is not confirmed, and no compiler/build verification has been
performed. Native adapter implementation, key provisioning, and `initdb` remain
blocked.
