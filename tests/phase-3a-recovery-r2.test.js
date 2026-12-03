import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { getTargetProfile, validateTargetIdentity } from "../scripts/phase-3a-upgrade-rehearsal.mjs";
import { requireRecoveryR2Authorization, assertRecoveryR2Target, runAuthorizedRecoveryR2 } from "../scripts/phase-3a-recovery-r2-execution.mjs";
import { createRecoveryBaselineCapability, validateMigrationAuthorization } from "../scripts/phase-3a-upgrade-executor.mjs";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseR2CredentialText } from "../scripts/phase-3a-recovery-r2-credentials.mjs";
import { readR2Authorization } from "../scripts/phase-3a-recovery-r2-authorization.mjs";
import { canonicalR2AuthorizationDirectory, canonicalR2AuthorizationPath, assertCanonicalR2AuthorizationPath, assertNoR2ReparsePath } from "../scripts/phase-3a-recovery-r2-authorization.mjs";
import { validateR2CredentialAcl } from "../scripts/phase-3a-recovery-r2-acl-gate.mjs";
import { prepareR2AuthorizationRequest, issueR2Authorization, getAuthorizationAclScriptPath } from "../scripts/phase-3a-recovery-r2-authorization-cli.mjs";
const offlineAcl = { aclApply: async () => {}, aclVerify: async () => {} };

test("R2 ACL helper path is Windows-absolute and shell-independent", () => {
  const helper = getAuthorizationAclScriptPath();
  if (process.platform === "win32") {
    assert.match(helper, /^[A-Za-z]:\\/);
    assert.doesNotMatch(helper, /^\\[A-Za-z]:/);
  }
  assert.match(helper, /phase-3a-recovery-r2-authorization-acl\.ps1$/);
  assert.match(JSON.stringify(["-File", helper, "-Path", "C:\\Temp With Spaces\\synthetic.json"]), /-File/);
});

test("R2 ACL policy documents exact NTFS Synchronize normalization", () => {
  const helper = fs.readFileSync("scripts/phase-3a-recovery-r2-authorization-acl.ps1", "utf8");
  assert.match(helper, /FileSystemRights\]::Synchronize/);
  assert.match(helper, /permission mask is not exact after Synchronize normalization/);
  assert.match(helper, /AccessControlType\]::Allow/);
  assert.match(helper, /Inherited ACL entry is not permitted/);
});

test("R2 authorization location is canonical and rejects alternate paths", () => {
  const home = "C:\\Users\\Synthetic Operator";
  const directory = canonicalR2AuthorizationDirectory({ platform: "win32", homeDirectory: home });
  const expected = "C:\\Users\\Synthetic Operator\\AppData\\Local\\EazInvoice\\RecoveryR2\\Authorization\\phase3a-recovery-r2.authorization.json";
  assert.equal(canonicalR2AuthorizationPath({ platform: "win32", homeDirectory: home }), expected);
  assert.doesNotThrow(() => assertCanonicalR2AuthorizationPath(expected, { platform: "win32", homeDirectory: home }));
  for (const alternate of ["C:\\Temp\\phase3a-recovery-r2.authorization.json", "C:\\Users\\Synthetic Operator\\AppData\\Local\\EazInvoice\\RecoveryR2\\Authorization\\..\\other\\phase3a-recovery-r2.authorization.json", "\\\\server\\share\\phase3a-recovery-r2.authorization.json"]) assert.throws(() => assertCanonicalR2AuthorizationPath(alternate, { platform: "win32", homeDirectory: home }), /canonical/);
  assert.match(directory, /RecoveryR2\\Authorization$/);
});

test("R2 path hardening uses Windows attribute checks for every existing component", async () => {
  const source = fs.readFileSync("scripts/phase-3a-recovery-r2-authorization.mjs", "utf8");
  assert.match(source, /Get-Item -LiteralPath \$p -Force -ErrorAction Stop/);
  assert.match(source, /Attributes=\[int\]\$item\.Attributes/);
  assert.match(source, /& 1024/);
  assert.match(source, /isSymbolicLink/);
  assert.match(source, /path component cannot be inspected/);
  await assertNoR2ReparsePath(path.join(os.tmpdir(), "nonexistent-r2-path"), { requireExisting: false });
});

test("R2 reparse harness accepts only known production diagnostics with verified reparse evidence", () => {
  const harness = fs.readFileSync("scripts/phase-3a-recovery-r2-reparse-harness.ps1", "utf8");
  assert.match(harness, /R2 authorization path contains a symbolic link/);
  assert.match(harness, /R2 authorization path contains a reparse point:/);
  assert.match(harness, /IsReparse -eq \$true/);
  assert.match(harness, /ExitCode -eq 0.*ACCEPTED/);
  assert.match(harness, /PROCESS_LAUNCH_FAILURE/);
});

const target = getTargetProfile("phase3a-recovery-r2");
const rows = [...Array.from({ length: 25 }, (_, i) => ({ file: `${String(i + 1).padStart(3, "0")}_migration.sql` })), { file: "006_compliance_engine_foundation.sql" }];

test("R2 target is exact and distinct from R1", () => {
  assert.equal(target.port, "55496");
  assert.equal(target.database, "eazinvoice_phase3a_recovery_r2");
  assert.doesNotThrow(() => validateTargetIdentity(target));
  assert.throws(() => assertRecoveryR2Target({ ...target, port: "55495" }), /identity mismatch/);
});

test("R2 capability accepts only the exact approved database identity", () => {
  const env = { PHASE3A_RECOVERY_EXECUTION_APPROVED: "true", PHASE3A_TARGET_ID: "phase3a-recovery-r2" };
  const argv = ["node", "runner", "--execute-recovery", "--authorize-recovery-r2"];
  const capability = createRecoveryBaselineCapability({ argv, env, target, rows, recoveryId: "r2" });
  assert.equal(capability.targetId, "phase3a-recovery-r2");
  assert.doesNotThrow(() => assertRecoveryR2Target({ ...target, database: "eazinvoice_phase3a_recovery_r2" }));
  assert.throws(() => assertRecoveryR2Target({ ...target, database: "phase3a_recovery_r2" }), /identity mismatch/);
  assert.equal(getTargetProfile("phase3a-recovery-r1").database, "eazinvoice_phase3a_recovery_r1");
});

test("R2 CLI probe is non-mutating and target-specific", () => {
  const result = spawnSync(process.execPath, ["scripts/phase-3a-recovery-r2-execution.mjs", "--recovery-r2-cli-probe"], { encoding: "utf8", env: { ...process.env, PHASE3A_TARGET_ID: "phase3a-recovery-r2", DATABASE_URL: undefined } });
  assert.equal(result.status, 0);
  const payload = JSON.parse(result.stdout);
  assert.deepEqual({ status: payload.status, target: payload.target.targetId, migrationCount: payload.migrationCount, execution: payload.execution, recovery: payload.recovery }, { status: "CLI_PROBE", target: "phase3a-recovery-r2", migrationCount: 45, execution: "NOT_RUN", recovery: "R2_ONLY" });
});

test("R2 authorization is independent and rejects R1 or A1 contracts", () => {
  const env = { PHASE3A_RECOVERY_EXECUTION_APPROVED: "true", PHASE3A_TARGET_ID: "phase3a-recovery-r2", PHASE3A_RECOVERY_SECRET_FILE: ".env.phase3a-recovery-r2" };
  assert.doesNotThrow(() => requireRecoveryR2Authorization(["node", "runner", "--execute-recovery", "--authorize-recovery-r2"], env));
  assert.throws(() => requireRecoveryR2Authorization(["node", "runner", "--execute-recovery", "--authorize-recovery-r1"], env), /R2/);
  const capability = createRecoveryBaselineCapability({ argv: ["node", "runner", "--execute-recovery", "--authorize-recovery-r2"], env, target, rows, recoveryId: "r2" });
  assert.equal(capability.purpose, "RECOVERY_R2_BASELINE");
  assert.doesNotThrow(() => validateMigrationAuthorization({ purpose: "RECOVERY_R2_BASELINE", capability, target, rows }));
  assert.throws(() => validateMigrationAuthorization({ purpose: "RECOVERY_R1_BASELINE", capability, target, rows }), /invalid/);
  assert.throws(() => validateMigrationAuthorization({ purpose: "A1_UPGRADE", authorized: true, target, rows }), /Phase 3A execution requires|A1 execution cannot target/);
});

test("R2 rejects ambiguous authorization and wrong secret identity", () => {
  const env = { PHASE3A_RECOVERY_EXECUTION_APPROVED: "true", PHASE3A_EXECUTION_APPROVED: "true", PHASE3A_TARGET_ID: "phase3a-recovery-r2", PHASE3A_RECOVERY_SECRET_FILE: ".env.phase3a-recovery-r2" };
  assert.throws(() => requireRecoveryR2Authorization(["node", "runner", "--execute-recovery", "--authorize-recovery-r2"], env), /invalid or ambiguous/);
  assert.throws(() => requireRecoveryR2Authorization(["node", "runner", "--execute-recovery", "--authorize-recovery-r2"], { ...env, PHASE3A_EXECUTION_APPROVED: undefined, PHASE3A_RECOVERY_SECRET_FILE: ".env.phase3a-recovery-r1" }), /secret file/);
});

test("R2 static preflight uses SID owner checks and corrected network identity", () => {
  const acl = fs.readFileSync("scripts/phase-3a-recovery-r2-acl.ps1", "utf8");
  const preflight = fs.readFileSync("scripts/phase-3a-recovery-r2-preflight.ps1", "utf8");
  const compose = fs.readFileSync("docker-compose.phase3a-recovery-r2.yml", "utf8");
  assert.match(acl, /GetOwner\(\[System\.Security\.Principal\.SecurityIdentifier\]\)/);
  assert.match(acl, /AreAccessRulesProtected/);
  assert.match(acl, /AccessControlType.*Allow/);
  assert.match(preflight, /--cached -- '\.env\.phase3a-recovery-r2'/);
  assert.match(preflight, /Docker inspection failed/);
  assert.match(preflight, /eazinvoice-phase3a-recovery-net-r2/);
  assert.match(compose, /eazinvoice-phase3a-recovery-net-r2/);
});

test("R2 runtime remains gated before Docker or PostgreSQL effects", async () => {
  const old = { ...process.env };
  const oldArgv = process.argv;
  process.argv = ["node", "r2", "--execute-recovery", "--authorize-recovery-r2"];
  process.env.PHASE3A_TARGET_ID = "phase3a-recovery-r2";
  process.env.PHASE3A_RECOVERY_EXECUTION_APPROVED = "true";
  delete process.env.PHASE3A_EXECUTION_APPROVED;
  process.env.PHASE3A_RECOVERY_SECRET_FILE = ".env.phase3a-recovery-r2";
  process.env.DATABASE_URL = "";
  try {
    let dockerCalled = false;
    await assert.rejects(() => runAuthorizedRecoveryR2({ target, connectionString: "", secretFile: ".env.phase3a-recovery-r2", docker: async () => { dockerCalled = true; } }), /ACL validator|AUTHORIZATION_FILE|connection and secret/);
    await assert.rejects(() => runAuthorizedRecoveryR2({ target, connectionString: "postgres://external", secretFile: ".env.phase3a-recovery-r2", docker: async () => { dockerCalled = true; } }), /External R2 connection strings are forbidden/);
    assert.equal(dockerCalled, false);
  } finally {
    process.argv = oldArgv;
    for (const key of Object.keys(process.env)) if (!(key in old)) delete process.env[key];
    for (const [key, value] of Object.entries(old)) process.env[key] = value;
  }
});

test("R2 authorization request is explicit, fingerprint-bound and single-use", async () => {
  const directory = await fs.promises.mkdtemp(path.join(os.tmpdir(), "eaz-r2-auth-"));
  const requestFile = path.join(directory, "request.json");
  const outputFile = path.join(directory, "phase3a-recovery-r2.authorization.json");
  const request = await prepareR2AuthorizationRequest({ repositoryRoot: process.cwd() });
  await fs.promises.writeFile(requestFile, JSON.stringify(request), "utf8");
  await assert.rejects(() => issueR2Authorization({ requestFile, outputFile, operatorSid: "S-1-5-21-operator", reviewedPlanFingerprint: "wrong", confirm: async () => true }), /fingerprint/);
  const issued = await issueR2Authorization({ ...offlineAcl, requestFile, outputFile, operatorSid: "S-1-5-21-operator", reviewedPlanFingerprint: request.planFingerprint, confirm: async (reviewed) => reviewed.planFingerprint === request.planFingerprint });
  assert.equal(issued.state, "APPROVED");
  assert.equal(JSON.parse(await fs.promises.readFile(outputFile, "utf8")).approvedBySid, "S-1-5-21-operator");
  await assert.rejects(() => issueR2Authorization({ requestFile, outputFile, operatorSid: "S-1-5-21-other", reviewedPlanFingerprint: request.planFingerprint, confirm: async () => true }), /ENOENT|invalid or already used|already exists/);
});

test("R2 authorization issuance rejects missing approval, stale requests and conflicting output", async () => {
  const directory = await fs.promises.mkdtemp(path.join(os.tmpdir(), "eaz-r2-auth-"));
  const makeRequest = async (name, createdAt = new Date().toISOString()) => {
    const requestFile = path.join(directory, `${name}.json`);
    const request = await prepareR2AuthorizationRequest({ repositoryRoot: process.cwd() });
    request.createdAt = createdAt;
    await fs.promises.writeFile(requestFile, JSON.stringify(request), "utf8");
    return { requestFile, request };
  };
  const fresh = await makeRequest("fresh");
  const outputFile = path.join(directory, "phase3a-recovery-r2.authorization.json");
  await assert.rejects(() => issueR2Authorization({ requestFile: fresh.requestFile, outputFile, operatorSid: "S-1-5-21-operator", reviewedPlanFingerprint: fresh.request.planFingerprint, confirm: async () => false }), /approval/);
  const stale = await makeRequest("stale", new Date(Date.now() - 16 * 60 * 1000).toISOString());
  await assert.rejects(() => issueR2Authorization({ requestFile: stale.requestFile, outputFile: path.join(directory, "phase3a-recovery-r2.authorization.json"), operatorSid: "S-1-5-21-operator", reviewedPlanFingerprint: stale.request.planFingerprint, confirm: async () => true }), /stale/);
});

test("R2 credential parser binds structured credentials to the exact target", () => {
  const parsed = parseR2CredentialText("POSTGRES_DB=eazinvoice_phase3a_recovery_r2\nPOSTGRES_USER=admin\nPOSTGRES_PASSWORD=secret\nPHASE3A_HOST=127.0.0.1\nPHASE3A_PORT=55496\n");
  assert.deepEqual({ host: parsed.host, port: parsed.port, database: parsed.database, user: parsed.user }, { host: "127.0.0.1", port: 55496, database: "eazinvoice_phase3a_recovery_r2", user: "admin" });
  assert.throws(() => parseR2CredentialText("POSTGRES_DB=wrong\nPOSTGRES_USER=admin\nPOSTGRES_PASSWORD=secret\nPHASE3A_HOST=127.0.0.1\nPHASE3A_PORT=55496\n"), /target mismatch/);
  assert.throws(() => parseR2CredentialText("POSTGRES_DB=eazinvoice_phase3a_recovery_r2\nPOSTGRES_DB=again\n"), /duplicate/);
});

test("R2 authorization records are bound, time-limited and reject replay state", async () => {
  const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), "r2-auth-"));
  const file = path.join(root, "phase3a-recovery-r2.authorization.json");
  const fingerprint = "a".repeat(64);
  await fs.promises.writeFile(file, JSON.stringify({ id: "auth-1", state: "APPROVED", purpose: "RECOVERY_R2_BASELINE", targetId: "phase3a-recovery-r2", imageDigest: "digest", scopeHash: "scope", planFingerprint: fingerprint, approvedBySid: "S-1-5-21-100-200-300-400", expiresAt: 2000 }));
  const valid = await readR2Authorization(file, { now: 1000, expectedScopeHash: "scope", expectedPlanFingerprint: fingerprint, imageDigest: "digest" });
  assert.equal(valid.id, "auth-1");
  await assert.rejects(() => readR2Authorization(file, { now: 3000, expectedScopeHash: "scope", expectedPlanFingerprint: fingerprint, imageDigest: "digest" }), /expired/);
});

test("R2 internal ACL gate accepts only bounded read-only validator output", async () => {
  const ok = await validateR2CredentialAcl({ repositoryRoot: process.cwd(), secretFile: ".env.phase3a-recovery-r2", runner: async () => ({ stdout: JSON.stringify({ status: "PASS", credentialPath: ".env.phase3a-recovery-r2", ownerSid: "S-1-5-21-user", systemSid: "S-1-5-18", readOnly: true }), stderr: "" }) });
  assert.equal(ok.readOnly, true);
  for (const output of [
    { stdout: JSON.stringify({ status: "FAIL" }), stderr: "" },
    { stdout: "not-json", stderr: "" },
    { stdout: JSON.stringify({ status: "PASS", credentialPath: ".env.phase3a-recovery-r2", ownerSid: "x", systemSid: "y", readOnly: false }), stderr: "" },
    { stdout: JSON.stringify({ status: "PASS", credentialPath: ".env.phase3a-recovery-r2", ownerSid: "x", systemSid: "y", readOnly: true }), stderr: "password leaked" }
  ]) { await assert.rejects(() => validateR2CredentialAcl({ repositoryRoot: process.cwd(), secretFile: ".env.phase3a-recovery-r2", runner: async () => output })); }
  await assert.rejects(() => validateR2CredentialAcl({ repositoryRoot: process.cwd(), secretFile: ".env.phase3a-recovery-r1", runner: async () => ({ stdout: "", stderr: "" }) }), /approved file/);
});

test("R2 authorization request and issuance are separate, bound and non-executing", async () => {
  const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), "r2-issue-"));
  const requestFile = path.join(root, "request.json"); const authFile = path.join(root, "phase3a-recovery-r2.authorization.json");
  const request = await prepareR2AuthorizationRequest({ repositoryRoot: process.cwd(), outputFile: requestFile });
  assert.equal(request.status, "REQUESTED"); assert.equal(request.baselineCount, 26); assert.equal(request.manifestCount, 45);
  const issued = await issueR2Authorization({ ...offlineAcl, requestFile, outputFile: authFile, operatorSid: "S-1-5-21-test", reviewedPlanFingerprint: request.planFingerprint, confirm: async (reviewed) => reviewed.planFingerprint === request.planFingerprint, ttlMs: 900000 });
  assert.equal(issued.state, "APPROVED");
  await assert.rejects(() => issueR2Authorization({ requestFile, outputFile: authFile, operatorSid: "S-1-5-21-test", reviewedPlanFingerprint: request.planFingerprint, confirm: async () => true }), /already exists|ENOENT|already used/);
});

test("R2 publication failure leaves no runtime-acceptable authorization", async () => {
  const directory = await fs.promises.mkdtemp(path.join(os.tmpdir(), "r2-publication-"));
  const requestFile = path.join(directory, "request.json");
  const outputFile = path.join(directory, "phase3a-recovery-r2.authorization.json");
  const request = await prepareR2AuthorizationRequest({ repositoryRoot: process.cwd() });
  await fs.promises.writeFile(requestFile, JSON.stringify(request), "utf8");
  await assert.rejects(() => issueR2Authorization({ ...offlineAcl, requestFile, outputFile, operatorSid: "S-1-5-21-test", reviewedPlanFingerprint: request.planFingerprint, confirm: async () => true, aclApply: async () => { throw new Error("ACL failure"); } }), /before usable publication/);
  await assert.rejects(() => fs.promises.access(outputFile));
  const staging = (await fs.promises.readdir(directory)).filter((name) => name.includes("staging"));
  assert.deepEqual(staging, []);
});
