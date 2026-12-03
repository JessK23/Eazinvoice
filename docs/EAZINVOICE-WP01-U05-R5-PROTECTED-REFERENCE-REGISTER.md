# WP01 Unit05 protected-reference register

| Requirement family | Responsible evidence | Classification |
|---|---|---|
| Distinct `business_id` / `company_id` | Approved architecture and company-isolation implementation units | Other approved unit; not Unit05 |
| Company-specific ledgers and ownership | A1/A2/A3 structural candidates and application contracts | Other approved units; live verification required |
| Inter-company commercial payments | Payment provenance and accounting implementation units | Other approved unit; live verification required |
| Journal and journal-line relationships | Unit05 candidate SQL and historical migrations 008/009/013 | Unit05 offline; live catalog required |
| Financial-event identity and reciprocal links | Unit05 candidate SQL and A3 financial candidates | Unit05 structural evidence; historical/live checks required |
| Posted-record immutability | Unit06 and financial authority candidates | Unit06/other unit; not Unit05 |
| Corrective entries and derived-ledger reconstruction | Financial policy and A3 implementation sources | Other approved unit; not Unit05 |
| FIN-01 through FIN-32 | Architecture baseline and financial policy documents | Preserved; not all are Unit05 controls |

No claim is made that Unit05 implements the complete financial integrity policy.
