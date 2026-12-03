export function safeDatabaseMetadata(value) {
  const url = new URL(String(value || ""));
  return {
    host: url.hostname,
    port: url.port || "5432",
    database: decodeURIComponent(url.pathname.replace(/^\/+/, "")),
    scheme: url.protocol.replace(":", "").toLowerCase(),
  };
}
