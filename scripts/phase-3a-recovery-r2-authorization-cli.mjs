import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import readline from "node:readline/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { stdin as input, stdout as output } from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { getTargetProfile, verifyManifest, redactedEvidence } from "./phase-3a-upgrade-rehearsal.mjs";
import { baselineScopeHash, recoveryR2PlanFingerprint, canonicalR2AuthorizationPath, assertCanonicalR2AuthorizationPath, assertNoR2ReparsePath, R2_AUTH_PLAN, R2_AUTH_IMAGE } from "./phase-3a-recovery-r2-authorization.mjs";
import { validateR2AuthorizationDirectory } from "./phase-3a-recovery-r2-acl-gate.mjs";

const execFileAsync = promisify(execFile);

export const R2_PLAN = Object.freeze({ targetId: "phase3a-recovery-r2", purpose: R2_AUTH_PLAN.purpose, imageDigest: R2_AUTH_IMAGE, firstMutation: R2_AUTH_PLAN.firstMutation, entrypoint: R2_AUTH_PLAN.entrypoint, protectedPorts: R2_AUTH_PLAN.protectedPorts });

function planFingerprint(target, rows) { return recoveryR2PlanFingerprint(target, rows, R2_PLAN.imageDigest); }
async function atomicJsonWrite(file, value) { const handle = await fs.open(file, "wx"); try { await handle.writeFile(JSON.stringify(value, null, 2), "utf8"); } finally { await handle.close(); } }
async function currentWindowsSid() {
  if (process.platform !== "win32") throw new Error("R2 issuance requires Windows operator identity");
  const { stdout } = await execFileAsync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", "[System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value"], { windowsHide: true, timeout: 5000, maxBuffer: 4096 });
  const sid = stdout.trim();
  if (!/^S-\d-\d+(?:-\d+)+$/.test(sid)) throw new Error("Unable to resolve current Windows operator SID");
  return sid;
}
async function restrictWindowsFileAcl(file, sid) {
  if (process.platform !== "win32") throw new Error("Authorization artifacts require Windows ACL protection");
  sid = sid || await currentWindowsSid();
  await runAuthorizationAclHelper("Apply", file, sid);
}
async function verifyWindowsFileAcl(file, sid) {
  if (process.platform !== "win32") throw new Error("Authorization artifacts require Windows ACL verification");
  await runAuthorizationAclHelper("Verify", file, sid);
}
async function runAuthorizationAclHelper(mode, file, sid) {
  const helper = getAuthorizationAclScriptPath();
  try { await execFileAsync("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", helper, "-Mode", mode, "-Path", path.resolve(file), "-OperatorSid", sid], { windowsHide: true, timeout: 5000, maxBuffer: 8192 }); }
  catch (error) { throw new Error(`Authorization ACL ${mode} failed (${error.code || "process"}): ${(error.stderr || error.message).trim()}`); }
}
export function getAuthorizationAclScriptPath() { return path.join(path.dirname(fileURLToPath(import.meta.url)), "phase-3a-recovery-r2-authorization-acl.ps1"); }
export const applyR2AuthorizationAcl = restrictWindowsFileAcl;
export const verifyR2AuthorizationAcl = verifyWindowsFileAcl;
async function publishNoReplace(stagingFile, outputFile) {
  try { await fs.link(stagingFile, outputFile); } catch (error) { throw new Error(`Authorization publication refused: ${error.code || error.message}`); }
  const identity = await fs.stat(outputFile);
  await fs.unlink(stagingFile);
  return { dev: identity.dev, ino: identity.ino };
}
export async function prepareR2AuthorizationRequest({ repositoryRoot = process.cwd(), outputFile } = {}) {
  const target = getTargetProfile(R2_PLAN.targetId); const rows = await verifyManifest(repositoryRoot); const baseline = rows.filter((row) => row.phase === "baseline");
  if (baseline.length !== 26) throw new Error("R2 baseline must contain 26 physical files");
  const request = { schema: "eazinvoice.r2-authorization-request.v1", requestId: crypto.randomUUID(), status: "REQUESTED", createdAt: new Date().toISOString(), target, purpose: R2_PLAN.purpose, imageDigest: R2_PLAN.imageDigest, manifestCount: rows.length, baselineCount: baseline.length, scopeHash: baselineScopeHash(baseline), planFingerprint: planFingerprint(target, baseline), firstMutation: R2_PLAN.firstMutation, entrypoint: R2_PLAN.entrypoint, protectedPorts: R2_PLAN.protectedPorts, expiryWindowMinutes: 15 };
  if (outputFile) await atomicJsonWrite(outputFile, request);
  return request;
}

export async function issueR2Authorization({ requestFile, outputFile, operatorSid, confirm, reviewedPlanFingerprint, canonicalPath, aclApply = restrictWindowsFileAcl, aclVerify = verifyWindowsFileAcl, publish = publishNoReplace, now = Date.now(), ttlMs = 15 * 60 * 1000 } = {}) {
  if (!requestFile || !outputFile || !operatorSid) throw new Error("Request file, output file and operator identity are required");
  const request = JSON.parse(await fs.readFile(requestFile, "utf8"));
  if (canonicalPath && path.resolve(outputFile) !== path.resolve(canonicalPath)) throw new Error("Authorization output path is not canonical");
  if (path.basename(outputFile) !== "phase3a-recovery-r2.authorization.json") throw new Error("Authorization output filename is invalid");
  await assertNoR2ReparsePath(path.dirname(path.resolve(outputFile)));
  if (request.schema !== "eazinvoice.r2-authorization-request.v1" || request.status !== "REQUESTED") throw new Error("Authorization request is invalid or already used");
  if (request.target?.targetId !== R2_PLAN.targetId || request.purpose !== R2_PLAN.purpose || request.imageDigest !== R2_PLAN.imageDigest || request.baselineCount !== 26) throw new Error("Authorization request binding mismatch");
  if (!request.createdAt || Number.isNaN(Date.parse(request.createdAt)) || now - Date.parse(request.createdAt) > 15 * 60 * 1000) throw new Error("Authorization request is stale");
  if (typeof confirm !== "function" || !(await confirm(request)) || request.planFingerprint !== reviewedPlanFingerprint) throw new Error("Explicit approval of the exact request fingerprint is required");
  await fs.access(outputFile).then(() => { throw new Error("Authorization output already exists"); }, () => {});
  const claimedRequest = `${requestFile}.claimed-${request.requestId}`;
  await fs.rename(requestFile, claimedRequest);
  const record = { id: crypto.randomUUID(), state: "APPROVED", issuedAt: new Date(now).toISOString(), expiresAt: now + ttlMs, purpose: request.purpose, targetId: request.target.targetId, imageDigest: request.imageDigest, scopeHash: request.scopeHash, planFingerprint: request.planFingerprint, approvedBySid: operatorSid, requestId: request.requestId };
  const stagingFile = path.join(path.dirname(path.resolve(outputFile)), `.phase3a-recovery-r2-authorization-staging-${record.id}.json`);
  let publishedIdentity = null;
  try {
    await assertNoR2ReparsePath(stagingFile, { requireExisting: false });
    await atomicJsonWrite(stagingFile, record);
    await aclApply(stagingFile, operatorSid);
    await aclVerify(stagingFile, operatorSid);
    const staged = JSON.parse(await fs.readFile(stagingFile, "utf8"));
    if (staged.id !== record.id || staged.state !== "APPROVED" || staged.planFingerprint !== record.planFingerprint) throw new Error("Staged authorization integrity verification failed");
    publishedIdentity = await publish(stagingFile, outputFile);
    await aclVerify(outputFile, operatorSid);
  } catch (error) {
    await fs.rm(stagingFile, { force: true }).catch(() => {});
    if (publishedIdentity) {
      const current = await fs.stat(outputFile).catch(() => null);
      if (current && current.dev === publishedIdentity.dev && current.ino === publishedIdentity.ino) await fs.rm(outputFile, { force: true }).catch(() => {});
    }
    throw new Error(`Authorization issuance failed before usable publication: ${error.message}`);
  }
  return { id: record.id, state: record.state, targetId: record.targetId, expiresAt: record.expiresAt };
}

export async function main(argv = process.argv, env = process.env) {
  const root = process.cwd();
  if (argv.includes("--prepare-r2-authorization")) {
    const outputFile = argv[argv.indexOf("--output") + 1]; if (!outputFile) throw new Error("--output is required");
    const resolvedOutput = path.resolve(outputFile); const request = await prepareR2AuthorizationRequest({ repositoryRoot: root, outputFile: resolvedOutput }); await restrictWindowsFileAcl(resolvedOutput); console.log(JSON.stringify(redactedEvidence({ status: "REQUEST_PREPARED", requestId: request.requestId, target: request.target, purpose: request.purpose, planFingerprint: request.planFingerprint, baselineCount: request.baselineCount, manifestCount: request.manifestCount }), null, 2)); return;
  }
  if (argv.includes("--issue-r2-authorization")) {
    const requestFile = argv[argv.indexOf("--request") + 1]; const outputFile = argv[argv.indexOf("--output") + 1]; if (!requestFile || !outputFile) throw new Error("--request and --output are required");
    const identity = await currentWindowsSid(); const rl = readline.createInterface({ input, output }); try { const answer = await rl.question(`Approve one-time R2 authorization for ${R2_PLAN.targetId} (${R2_PLAN.purpose})? Type APPROVE-R2: `); const request = JSON.parse(await fs.readFile(requestFile, "utf8")); const fingerprint = argv[argv.indexOf("--confirm-fingerprint") + 1]; const resolvedOutput = assertCanonicalR2AuthorizationPath(outputFile); await validateR2AuthorizationDirectory({ repositoryRoot: root, authorizationDirectory: path.dirname(resolvedOutput), operatorSid: identity }); const result = await issueR2Authorization({ requestFile, outputFile: resolvedOutput, canonicalPath: resolvedOutput, operatorSid: identity, reviewedPlanFingerprint: fingerprint, confirm: async (reviewed) => answer === "APPROVE-R2" && fingerprint === reviewed.planFingerprint }); console.log(JSON.stringify(redactedEvidence({ status: "AUTHORIZATION_ISSUED", ...result }), null, 2)); } finally { rl.close(); } return;
  }
  throw new Error("Use --prepare-r2-authorization or --issue-r2-authorization");
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main().catch((error) => { console.error(`R2 authorization tool failed: ${error.message}`); process.exitCode = 1; });
