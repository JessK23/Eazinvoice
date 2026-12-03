# EazInvoice Master Implementation and Execution Directive V1.0

Controlling framework: approved Master Architecture Baseline V1.0 (`66ED0EBEF2AB4AF26BF5BDF302953C13FA6137E1389D64DA8620F3E70BD55EF9`).

This directive governs CIR-1 through CIR-6 offline implementation and reconciliation. It preserves the authority hierarchy, FIN01–FIN32, company/user/business separation, company-level isolation, event-first financial posting, KYC separation, least-privilege PostgreSQL security, migration safety, protected/frozen artifacts, independent acceptance gates, and all operational restrictions.

Current execution location: CIR-1 → Batch A3 → WP01 → Unit05 → R4B-R2.

Offline work may modify only explicitly authorized source boundaries. No PostgreSQL connection, SQL execution, migration, historical audit, data correction, role/grant/RLS change, service/VM/Docker/Render operation, production access, or destructive Git operation is permitted.

Every result must distinguish implementation, offline verification, independent acceptance, live verification, and operational acceptance. Accepted and frozen artifacts must not be rewritten. Genuine blockers are recorded with evidence and required authorization. The next session must read this directive, the tracker, status, blocker, evidence, and dependency files before continuing.
