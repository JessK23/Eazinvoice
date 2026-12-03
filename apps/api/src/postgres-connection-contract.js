const ENVIRONMENTS = new Set([
  "local-development",
  "automated-test",
  "render-staging",
  "render-production",
]);

function text(value) {
  return String(value || "").trim();
}

export function resolveDatabaseEnvironment(env = process.env) {
  const explicit = [env.EAZINVOICE_ENVIRONMENT, env.EAZINVOICE_ENV].filter((value) => text(value));
  if (explicit.length === 2 && text(explicit[0]) !== text(explicit[1])) throw new Error("Conflicting explicit EazInvoice database environment classifications.");
  const value = text(explicit[0]);
  if (!value || !ENVIRONMENTS.has(value)) {
    throw new Error("A valid explicit EAZINVOICE_ENVIRONMENT is required for secure PostgreSQL startup.");
  }
  return value;
}

export function validateDatabaseConnectionConfig({ name = "Database", value, environment, expectedHost, expectedPort, expectedDatabase, requireTls = false, tlsMode, ca } = {}) {
  let url;
  try { url = new URL(text(value)); } catch { throw new Error(`${name} must be a valid PostgreSQL connection URL.`); }
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error(`${name} must be a PostgreSQL connection URL.`);
  if (!url.hostname || !url.pathname.slice(1) || !url.username || !url.password) throw new Error(`${name} requires explicit host, database and credentials.`);
  if (url.port && (!Number.isInteger(Number(url.port)) || Number(url.port) < 1 || Number(url.port) > 65535)) throw new Error(`${name} has an invalid port.`);
  if (expectedHost && url.hostname !== expectedHost) throw new Error(`${name} host does not match the approved endpoint.`);
  if (expectedPort && Number(url.port || 5432) !== Number(expectedPort)) throw new Error(`${name} port does not match the approved endpoint.`);
  if (expectedDatabase && decodeURIComponent(url.pathname.slice(1)) !== expectedDatabase) throw new Error(`${name} database does not match the approved identity.`);
  if (environment === 'render-production' && ['localhost', '127.0.0.1', '::1'].includes(url.hostname.toLowerCase())) throw new Error(`${name} cannot use a local endpoint in Render production.`);
  const sslModes = url.searchParams.getAll('sslmode');
  if (sslModes.length > 1) throw new Error(`${name} contains duplicate sslmode parameters.`);
  const sslMode = text(sslModes[0]).toLowerCase();
  const configuredTlsMode = text(tlsMode).toLowerCase();
  const effectiveTlsMode = configuredTlsMode || sslMode;
  if (configuredTlsMode && sslMode && configuredTlsMode !== sslMode) throw new Error(`${name} contains conflicting TLS modes.`);
  if (effectiveTlsMode && !['disable', 'allow', 'prefer', 'require', 'verify-ca', 'verify-full'].includes(effectiveTlsMode)) throw new Error(`${name} has an unsupported TLS mode.`);
  if (environment.startsWith('render-') && effectiveTlsMode !== 'verify-full') throw new Error(`${name} requires verify-full TLS mode.`);
  if (requireTls && ['disable', 'allow', 'prefer'].includes(effectiveTlsMode)) throw new Error(`${name} has an insecure TLS mode.`);
  if (requireTls && (!effectiveTlsMode || effectiveTlsMode === 'require')) throw new Error(`${name} requires verified TLS configuration.`);
  if (requireTls && !text(ca)) throw new Error(`${name} requires an explicit TLS CA configuration.`);
  if (requireTls && !/^-----BEGIN CERTIFICATE-----[\s\S]+-----END CERTIFICATE-----$/.test(text(ca))) throw new Error(`${name} requires PEM-formatted TLS CA material.`);
  if (url.searchParams.has('sslrootcert') || url.searchParams.has('sslcert') || url.searchParams.has('sslkey')) throw new Error(`${name} must not embed certificate paths in the connection URL.`);
  const canonicalUrl = new URL(url.toString());
  canonicalUrl.search = "";
  return Object.freeze({ environment, host: url.hostname, port: Number(url.port || 5432), database: decodeURIComponent(url.pathname.slice(1)), role: decodeURIComponent(url.username), tlsRequired: requireTls, tlsMode: effectiveTlsMode || null, canonicalConnectionString: canonicalUrl.toString() });
}

export function validateDatabaseIdentity(snapshot = {}, expectedRole, expected = {}) {
  if (!snapshot || snapshot.session_user !== expectedRole || snapshot.current_user !== expectedRole || snapshot.session_user !== snapshot.current_user) throw new Error("PostgreSQL authenticated/effective identity mismatch.");
  if (expected.database && snapshot.database_name !== expected.database) throw new Error("PostgreSQL database identity mismatch.");
  if (expected.majorVersion && Number(snapshot.server_major) !== Number(expected.majorVersion)) throw new Error("PostgreSQL server major version mismatch.");
  return true;
}

export { ENVIRONMENTS };
