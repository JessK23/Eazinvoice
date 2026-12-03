# 04 — KYC transition map

Current flow: company KYC fields and legacy arrays coexist with `eazinvoice_documents` registry records; `/kyc/documents` uses DocumentService; admin review changes company status; subscription eligibility reads verified state. Registry records and reviewer status are the target authority. `kycDocuments`, `documentNames`, `documentFiles` remain compatibility reads/derived writes until every caller is registry-based and historical data is reconciled.

Remediation: EAZ-003/004. Required compatibility: dual-read, conservative derived legacy write for old callers, no deletion, reconciliation report, admin/Web/Mobile parity test, retirement only after all callers and historical rows are verified.

