import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export function hashSessionToken(token) {
  return crypto.createHash("sha256").update(String(token), "utf8").digest();
}

function configuredDataDir() {
  const configured = process.env.EAZINVOICE_DATA_DIR || process.env.DATA_DIR || "";
  return configured ? path.resolve(configured) : path.join(process.cwd(), "data");
}

function storageConfigError(error) {
  const dataDir = configuredDataDir();
  return new Error(
    `EazInvoice session storage is not writable at ${dataDir}. In Render, add a persistent disk mounted at this exact path, or update EAZINVOICE_DATA_DIR to the actual disk mount path. Original error: ${error.message}`,
  );
}

function sessionFilePath() {
  return path.join(configuredDataDir(), "eazinvoice-sessions.json");
}

function ensureSessionFile() {
  const DATA_DIR = configuredDataDir();
  const SESSION_FILE = sessionFilePath();
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(SESSION_FILE)) {
      fs.writeFileSync(SESSION_FILE, JSON.stringify({}), "utf8");
    }
  } catch (error) {
    throw storageConfigError(error);
  }
}

function loadSessions() {
  try {
    ensureSessionFile();
    const SESSION_FILE = sessionFilePath();
    return JSON.parse(fs.readFileSync(SESSION_FILE, "utf8") || "{}");
  } catch {
    return {};
  }
}

function saveSessions(sessions) {
  ensureSessionFile();
  const SESSION_FILE = sessionFilePath();
  fs.writeFileSync(SESSION_FILE, JSON.stringify(sessions, null, 2), "utf8");
}

export function createSessionStore({ adapter = null, ttlMs = 24 * 60 * 60 * 1000 } = {}) {
  const sessions = loadSessions();
  return {
    async create(user) {
      const token = `sess_${crypto.randomBytes(32).toString("base64url")}`;
      if (adapter?.create) await adapter.create({ token, user, expiresAt: new Date(Date.now() + ttlMs) });
      else {
        sessions[token] = user;
        saveSessions(sessions);
      }
      return token;
    },
    async get(token) {
      if (adapter?.get) return adapter.get({ token });
      return sessions[token] ?? null;
    },
    async revoke(token, actor = null) {
      if (adapter?.revoke) await adapter.revoke({ token, actor });
      else {
        delete sessions[token];
        saveSessions(sessions);
      }
      return true;
    },
  };
}

export function createPostgresSessionAdapter({ query, ttlMs = 24 * 60 * 60 * 1000 } = {}) {
  if (typeof query !== "function") throw new Error("Authoritative session query function is required.");
  return {
    async create({ token, user, expiresAt = new Date(Date.now() + ttlMs) }) {
      await query("insert into eazinvoice_authoritative_sessions (session_id_hash,user_id,expires_at) values ($1,$2,$3)", [hashSessionToken(token), String(user.id), expiresAt]);
    },
    async get({ token }) {
      const result = await query("select user_id as id from eazinvoice_authoritative_sessions where session_id_hash=$1 and revoked_at is null and expires_at > now()", [hashSessionToken(token)]);
      return result.rows[0] || null;
    },
    async revoke({ token }) {
      await query("update eazinvoice_authoritative_sessions set revoked_at=coalesce(revoked_at, now()) where session_id_hash=$1", [hashSessionToken(token)]);
    },
    async expire({ token, at = new Date() }) {
      const result = await query(
        "update eazinvoice_authoritative_sessions set expires_at=$2 where session_id_hash=$1 and revoked_at is null returning session_id_hash",
        [hashSessionToken(token), at],
      );
      if (result.rowCount !== 1) throw new Error("Exactly one active authoritative session must be expired.");
      return true;
    },
  };
}
