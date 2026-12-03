# Behavioral Test Coverage Register

Covered offline: signature/timestamp/environment/operation/key mismatch, nonce reuse, arbitrary SQL rejection, binary mismatch, fabricated runtime evidence, environment substitution, 116-declaration uniqueness, transaction failure/timeout and evidence binding. Not covered as actual PostgreSQL behavior: catalog field mutations, Windows ACL/reparse attacks, durable restart state, live cancellation/rollback, TLS and same-connection identity.
