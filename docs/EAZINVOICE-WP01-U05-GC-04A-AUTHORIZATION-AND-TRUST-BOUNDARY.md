# Authorization and Trust Boundary

Ed25519 verification remains synthetic-only. The public key is supplied through policy only for tests; no production trust anchor is installed. Authorization binds operation, environment, database, plan and source checksums in the prototype. Caller-controlled trust-anchor substitution, unknown operations, malformed timestamps, placeholders and runtime mode are rejected. Trusted authenticity, custody, expiry/replay governance and activation remain separately authorized.
