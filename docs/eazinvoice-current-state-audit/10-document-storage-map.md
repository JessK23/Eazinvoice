# 10 — Document storage map

`DocumentService` wraps a `DocumentStorage` adapter. The registry migration is `024_document_registry_foundation.sql`.

| Concern | Current implementation |
|---|---|
| Registry | `eazinvoice_documents`: business, owner, classification, related entity, provider/key, checksum, size, status, retention/security metadata |
| Provider abstraction | `document-storage.js` constants/normalization and factory |
| Local adapter | `local-document-storage.js`, safe keys, filesystem put/get/head/exists/stat/archive/remove/list |
| Azure adapter | `azure-blob-document-storage.js`, checksum, existence, archive copy, remove/list |
| Service | `document-service.js`, access checks, idempotency, pending→available/missing/quarantined/archived handling, checksum verification and reconciliation |
| KYC | registry classification `kyc`, related `company_kyc`, admin open/download path; legacy metadata derived for compatibility |
| Production documentation | local provider with `EAZINVOICE_UPLOADS_DIR=/var/data` and Render persistent disk |
| Legacy | company `kycDocuments`, `documentNames`, `documentFiles`, legacy paths are still normalized/returned |
| Isolation | business-scoped keys plus API access checks; Postgres business columns/RLS where enabled |

Central registry-backed use is confirmed for KYC uploads and DocumentService flows. Financial PDFs/archived PDFs are also served through document/archive logic, but the exact storage path for every generated artifact versus dynamic rendering must be runtime-verified. **CODE/DOC/TEST.**

