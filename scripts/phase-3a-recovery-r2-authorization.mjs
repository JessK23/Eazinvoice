import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import os from "node:os";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export const R2_AUTH_PURPOSE = "RECOVERY_R2_BASELINE";
export const R2_AUTH_TARGET = "phase3a-recovery-r2";
export const R2_AUTH_IMAGE = "postgres@sha256:31ba9c94a03ada9988f2bb493a22a75eef3a185884533e5cdbcd498ea835b08f";
export const R2_AUTH_PLAN = Object.freeze({ purpose: R2_AUTH_PURPOSE, firstMutation: "Docker network creation", entrypoint: "scripts/phase-3a-recovery-r2-execution.mjs", protectedPorts: [55495, 55494, 55493, 55492, 55491, 55490] });
export const R2_AUTH_FILENAME = "phase3a-recovery-r2.authorization.json";

export function canonicalR2AuthorizationDirectory({ platform = process.platform, homeDirectory = os.homedir() } = {}) {
  if (platform !== "win32") throw new Error("Canonical R2 authorization location requires Windows");
  if (!path.isAbsolute(homeDirectory) || /[\\/]\.\.?([\\/]|$)/.test(homeDirectory)) throw new Error("Windows user profile path is invalid");
  return path.resolve(homeDirectory, "AppData", "Local", "EazInvoice", "RecoveryR2", "Authorization");
}
export function canonicalR2AuthorizationPath(options = {}) { return path.join(canonicalR2AuthorizationDirectory(options), R2_AUTH_FILENAME); }
export function assertCanonicalR2AuthorizationPath(file, options = {}) {
  const expected = canonicalR2AuthorizationPath(options);
  const actual = path.resolve(file || "");
  if (actual !== expected) throw new Error("R2 authorization path is not canonical");
  return expected;
}

export async function assertNoR2ReparsePath(file, { requireExisting = true } = {}) {
  if (process.platform !== "win32") return true;
  const absolute = path.resolve(file || "");
  const parsed = path.parse(absolute);
  let current = parsed.root;
  for (const part of absolute.slice(parsed.root.length).split(path.sep).filter(Boolean)) {
    current = path.join(current, part);
    const stat = await fs.lstat(current).catch((error) => {
      if (!requireExisting && error?.code === "ENOENT") return null;
      throw new Error(`R2 authorization path component cannot be verified: ${current}`);
    });
    if (!stat) continue;
    if (stat.isSymbolicLink?.()) throw new Error("R2 authorization path contains a symbolic link");
    let result;
    try {
      result = await execFileAsync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", "$p=$env:R2_PATH_TO_CHECK; $item=Get-Item -LiteralPath $p -Force -ErrorAction Stop; [pscustomobject]@{Attributes=[int]$item.Attributes; IsContainer=[bool]$item.PSIsContainer} | ConvertTo-Json -Compress"], { windowsHide: true, timeout: 5000, maxBuffer: 4096, env: { ...process.env, R2_PATH_TO_CHECK: current } });
    } catch { throw new Error(`R2 authorization path component cannot be inspected: ${current}`); }
    let payload;
    try { payload = JSON.parse(result.stdout.trim()); } catch { throw new Error(`R2 authorization path component inspection was invalid: ${current}`); }
    if ((Number(payload.Attributes) & 1024) !== 0) throw new Error(`R2 authorization path contains a reparse point: ${current}`);
  }
  return true;
}

function scopeHash(rows) { return crypto.createHash("sha256").update(rows.map((row) => row.file).join("\n")).digest("hex"); }

export async function readR2Authorization(file, { now = Date.now(), targetId = R2_AUTH_TARGET, purpose = R2_AUTH_PURPOSE, expectedScopeHash, expectedPlanFingerprint, imageDigest } = {}) {
  if (!file || path.basename(file) !== "phase3a-recovery-r2.authorization.json") throw new Error("R2 authorization file identity is invalid");
  let record;
  try { record = JSON.parse(await fs.readFile(file, "utf8")); } catch (error) { throw new Error(`R2 authorization cannot be read: ${error.message}`); }
  if (!record.id || record.state !== "APPROVED" || record.purpose !== purpose || record.targetId !== targetId || !/^S-\d-\d+(?:-\d+)+$/.test(String(record.approvedBySid || ""))) throw new Error("R2 authorization record is invalid");
  if (!/^[a-f0-9]{64}$/.test(record.planFingerprint || "") || record.planFingerprint !== expectedPlanFingerprint || record.imageDigest !== imageDigest || record.scopeHash !== expectedScopeHash) throw new Error("R2 authorization binding mismatch");
  if (!Number.isFinite(record.expiresAt) || record.expiresAt <= now) throw new Error("R2 authorization has expired");
  return Object.freeze({ id: record.id, purpose: record.purpose, targetId: record.targetId, imageDigest: record.imageDigest, scopeHash: record.scopeHash, planFingerprint: record.planFingerprint, approvedBySid: record.approvedBySid, expiresAt: record.expiresAt });
}

export async function claimR2Authorization(file, authorization, { now = Date.now() } = {}) {
  if (!authorization?.id) throw new Error("R2 authorization is required");
  const claimed = `${file}.claimed-${authorization.id}`;
  try { await fs.rename(file, claimed); } catch (error) { throw new Error(`R2 authorization claim failed: ${error.code || error.message}`); }
  if (authorization.expiresAt <= now) throw new Error("R2 authorization expired before claim");
  return Object.freeze({ ...authorization, state: "CLAIMED", claimedAt: now, claimFile: claimed });
}

export function baselineScopeHash(rows) { return scopeHash(rows); }
export function recoveryR2PlanFingerprint(target, rows, imageDigest = R2_AUTH_IMAGE) {
  return crypto.createHash("sha256").update(JSON.stringify({ plan: { ...R2_AUTH_PLAN, imageDigest }, target, scope: rows.map((row) => ({ file: row.file, sha256: row.sha256 })) })).digest("hex");
}
