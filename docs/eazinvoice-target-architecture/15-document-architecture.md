# 15 — Document architecture

Central `DocumentService` remains shared authority for KYC, supporting attachments and generated/archived document flows where currently integrated. It owns registry identity, business authorization, provider selection, idempotency, checksum/integrity and status handling. Local storage with Render Persistent Disk remains compatible; Azure remains selectable/dormant when not configured. UI workflows consume document identities, not arbitrary paths. Preview/print/PDF retrieval never creates lifecycle transitions.

