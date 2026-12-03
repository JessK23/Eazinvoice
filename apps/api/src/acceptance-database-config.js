function requireLoopbackUrl(raw, label) {
  const value = String(raw || "").trim();
  if (!value) throw new Error(`${label} is required.`);
  let url;
  try { url = new URL(value); } catch { throw new Error(`${label} is not a valid PostgreSQL URL.`); }
  if (url.protocol !== "postgresql:" && url.protocol !== "postgres:") throw new Error(`${label} must use PostgreSQL.`);
  if (url.hostname !== "127.0.0.1") throw new Error(`${label} must use loopback host 127.0.0.1.`);
  if (!url.port) throw new Error(`${label} must include an explicit port.`);
  if (url.hash || url.search) throw new Error(`${label} must not contain fragments or query parameters.`);
  if (!url.pathname || url.pathname === "/") throw new Error(`${label} must include a database name.`);
  return url;
}

export function validateAcceptanceDatabaseConfiguration({ appUrl, sessionUrl, expectedPort, expectedDatabase, appRole, sessionRole }) {
  const app = requireLoopbackUrl(appUrl, "Application database URL");
  const session = requireLoopbackUrl(sessionUrl, "Session database URL");
  const port = String(expectedPort || "");
  const database = String(expectedDatabase || "");
  if (!/^\d+$/.test(port)) throw new Error("Expected disposable PostgreSQL port is required.");
  if (app.port !== port || session.port !== port) throw new Error("Application and session URLs must use the verified disposable PostgreSQL port.");
  if (app.pathname.slice(1) !== database || session.pathname.slice(1) !== database) throw new Error("Application and session URLs must use the verified disposable database.");
  if (!app.username || app.username !== String(appRole || "")) throw new Error("Application URL must use the verified application runtime role.");
  if (!session.username || session.username !== String(sessionRole || "")) throw new Error("Session URL must use the verified session lifecycle role.");
  if (app.username === session.username) throw new Error("Application and session roles must be distinct.");
  return { appPort: app.port, sessionPort: session.port, database: app.pathname.slice(1), appRole: app.username, sessionRole: session.username };
}
