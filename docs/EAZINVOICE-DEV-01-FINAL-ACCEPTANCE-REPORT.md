# EazInvoice DEV-01 Final Reproducibility and Local Acceptance Report

## Status

`EAZINVOICE_DEV_01_PARTIAL`

The isolated source is commit `f24e650b8e915e54ac6a5d8c3de1b90b72055cb4` from `development/dev-01-foundation`. Closure is not declared because browser acceptance, npm audit, Android build/emulator acceptance, visual evidence, and authenticated publication remain incomplete.

## Dependency recovery

The manually downloaded artifacts matched their expected SHA-256 values:

| Artifact | SHA-256 | Result |
|---|---|---|
| `dev01-web-lock-and-build.zip` | `2aef5d3d3d48492189be1b84cfb46eb4d2b70c072d22109bcab338cfc8e9d8f5` | PASS |
| `dev01-android-wrapper-and-debug.zip` | `4e60597fa721361db3db20e0a6e6989cfed99b457a927165ceac3b845b4117bb` | PASS |

Recovered into the isolated clone:

- `apps/frontend-next/package-lock.json`
- `apps/android-next/gradlew`
- `apps/android-next/gradlew.bat`
- `apps/android-next/gradle/wrapper/gradle-wrapper.jar`
- `apps/android-next/gradle/wrapper/gradle-wrapper.properties`

The official Gradle 8.9 distribution checksum was retrieved as `d725d707bfabd4dfdc958c624003b3c80accc03f7037b5122c4b1d0ef15cecab` and pinned in the wrapper properties.

## Web results

- `npm ci --ignore-scripts`: PASS.
- `npm test`: PASS, 2 files and 8 tests.
- `npm run build`: PASS.
- `npm audit --audit-level=high`: BLOCKED by `registry.npmjs.org` DNS resolution.
- Playwright foundation acceptance: FAIL/INCOMPLETE. Both tests failed at browser launch because the Chromium executable was absent from the Playwright cache (`browserType.launch: Executable doesn't exist ... chrome-headless-shell.exe`). This is an environment/browser-installation blocker, not an application assertion failure.
- Six-theme screenshots and full 15-group acceptance: NOT COMPLETED.

## Android results

- Wrapper files recovered and checksum-pinned: PASS.
- JDK 17: NOT AVAILABLE. Android Studio JBR exists but is OpenJDK 25; the default command path resolves to an Oracle Java 8 shim.
- Android SDK directory exists at `C:\Users\Jess\AppData\Local\Android\Sdk`, with `adb` and `emulator` present, but API 35 `android.jar` and `sdkmanager` command-line tools were not found.
- `ANDROID_HOME`/`ANDROID_SDK_ROOT`: unset.
- Android unit/build/emulator acceptance: BLOCKED.
- Local SDK recheck: explicit `adb` daemon start succeeded, but `adb devices -l` returned no connected devices; `emulator -list-avds` returned no configured AVDs.
- Host SDK contains API 36/37 directories and build-tools 36.0.0, not the required API 35.

## Workflow change

In the isolated clone only, the workflow was changed to use `npm ci`, the committed Gradle wrapper, and the pinned Gradle distribution checksum. Lockfile and wrapper generation were removed. This change is not committed or pushed.

## Protected-file review

No database migrations, backend checkpoint files, legacy application files, production configuration, or financial posting logic were changed by this work. No commit, push, deployment, database connection, or service startup was performed.

## Remaining blockers

1. Resolve npm registry connectivity and rerun `npm audit`.
2. Install/provide the approved Chromium browser and rerun browser acceptance.
3. Provide approved JDK 17 and Android SDK 35/platform tools, then run wrapper tests/build.
4. Provide an available Android emulator and capture runtime screenshots.
5. Complete visual comparison/remediation.
6. Commit and push only after all acceptance gates pass and authenticated Git access is available.

DEV-02 is not started.

## Published CI follow-up

GitHub Actions run `47585615030` for commit `a8462afdceb124a874190fc128efeb0df2a5a56a` completed successfully. This confirms the hosted workflow, but does not replace local emulator or visual acceptance evidence.

## Physical-device acceptance

The authorized device was detected as `vivo V2037`, Android 13/API 33, through ADB over the authorized TLS transport. The checksum-verified debug fixture APK came from the Android artifact for run `47555135961` and commit `f24e650b8e915e54ac6a5d8c3de1b90b72055cb4`; package `com.eazinvoice.foundation`, launcher `MainActivity`.

- Installation: PASS.
- Launch: PASS.
- Branding, Classic Navy & Gold dashboard, four KPI cards and cash-flow chart: PASS by screenshot/UI hierarchy.
- Company B switch: PASS; fixture values changed and `Illustrative workspace — Sample Company B` was observed.
- Six theme selections: PASS by six captured screenshots (`theme-classic` through `theme-graphite`).
- No live backend indication: PASS for fixture build; package permissions showed no INTERNET grant.
- Restart/theme persistence: FAIL. The selected theme returned to Classic after force-stop/relaunch. Source correction now persists `theme_id` through app preferences, but the correction is not locally compiled or installed because the host lacks JDK 17/API 35.

Evidence screenshots and UI dumps are retained under `android-evidence/` in the isolated worktree. ADB UI dump emitted a device-vendor permission warning while still producing the hierarchy.

## Current acceptance status

The source correction requires hosted CI or a JDK 17/API 35-capable local build before it can be installed and re-tested. DEV-01 remains PARTIAL and is not closed.
