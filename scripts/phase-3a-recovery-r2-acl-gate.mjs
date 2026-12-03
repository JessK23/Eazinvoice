import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";

const execFileAsync = promisify(execFile);

export async function validateR2CredentialAcl({ repositoryRoot = process.cwd(), secretFile, runner = execFileAsync, timeout = 5000 } = {}) {
  if (process.platform !== "win32") throw new Error("R2 ACL validation requires Windows PowerShell");
  const expected = path.resolve(repositoryRoot, ".env.phase3a-recovery-r2");
  const actual = path.resolve(secretFile || expected);
  if (actual !== expected) throw new Error("R2 credential path is not the approved file");
  let result;
  try {
    result = await runner("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", path.join(repositoryRoot, "scripts", "phase-3a-recovery-r2-acl-validate.ps1"), "-CredentialPath", actual], { windowsHide: true, timeout, maxBuffer: 64 * 1024 });
  } catch (error) { throw new Error(`R2 ACL validator failed: ${error.code || error.message}`); }
  if (result.stderr && /password|secret|token|connection|string/i.test(result.stderr)) throw new Error("R2 ACL validator produced unsafe output");
  if (!result.stdout || result.stdout.length > 8192) throw new Error("R2 ACL validator output is missing or oversized");
  let payload;
  try { payload = JSON.parse(result.stdout.trim()); } catch { throw new Error("R2 ACL validator output is malformed"); }
  if (payload.status !== "PASS" || payload.readOnly !== true || payload.credentialPath !== ".env.phase3a-recovery-r2" || typeof payload.ownerSid !== "string" || typeof payload.systemSid !== "string") throw new Error("R2 ACL validator output is invalid");
  return Object.freeze({ status: "PASS", ownerSid: payload.ownerSid, systemSid: payload.systemSid, readOnly: true });
}

export async function validateR2AuthorizationAcl({ repositoryRoot = process.cwd(), authorizationFile, operatorSid, runner = execFileAsync, timeout = 5000 } = {}) {
  if (process.platform !== "win32") throw new Error("R2 authorization ACL validation requires Windows PowerShell");
  if (!authorizationFile || !path.isAbsolute(authorizationFile) || path.basename(authorizationFile) !== "phase3a-recovery-r2.authorization.json") throw new Error("R2 authorization path is invalid");
  if (!/^S-\d-\d+(?:-\d+)+$/.test(String(operatorSid || ""))) throw new Error("R2 authorization operator SID is invalid");
  const helper = path.join(repositoryRoot, "scripts", "phase-3a-recovery-r2-authorization-acl.ps1");
  try { await runner("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", helper, "-Mode", "Verify", "-Path", authorizationFile, "-OperatorSid", operatorSid], { windowsHide: true, timeout, maxBuffer: 64 * 1024 }); }
  catch (error) { throw new Error(`R2 authorization ACL validation failed: ${error.code || "process"}: ${(error.stderr || error.message).trim()}`); }
  return Object.freeze({ status: "PASS", operatorSid });
}

export async function validateR2AuthorizationDirectory({ repositoryRoot = process.cwd(), authorizationDirectory, operatorSid, runner = execFileAsync, timeout = 5000 } = {}) {
  if (process.platform !== "win32") throw new Error("R2 authorization directory validation requires Windows PowerShell");
  if (!authorizationDirectory || !path.isAbsolute(authorizationDirectory)) throw new Error("R2 authorization directory must be absolute");
  if (!/^S-\d-\d+(?:-\d+)+$/.test(String(operatorSid || ""))) throw new Error("R2 authorization operator SID is invalid");
  const helper = path.join(repositoryRoot, "scripts", "phase-3a-recovery-r2-authorization-acl.ps1");
  try { await runner("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", helper, "-Mode", "VerifyDirectory", "-Path", authorizationDirectory, "-OperatorSid", operatorSid], { windowsHide: true, timeout, maxBuffer: 64 * 1024 }); }
  catch (error) { throw new Error(`R2 authorization directory validation failed: ${error.code || "process"}: ${(error.stderr || error.message).trim()}`); }
  return Object.freeze({ status: "PASS", operatorSid, authorizationDirectory });
}
