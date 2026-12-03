# EazInvoice Phase 3A — Current-State Discovery

This directory is a read-only forensic inventory of the repository at baseline commit `b0a550623ecfc022031a07082d65c62ad9f107ec` (30 September 2026). It describes implemented behavior; it is not a target architecture, remediation plan, or approval of the current behavior.

## Evidence legend

- **CODE** — directly observed in executable source.
- **TEST** — directly exercised by an existing automated test.
- **DB** — represented by a migration/schema object.
- **DOC** — stated by repository documentation only.
- **INFERRED** — reasoned from references, not proven by execution.
- **RUNTIME REQUIRED** — static inspection cannot establish the deployed/runtime result.

## Reports

1. [Executive summary](./00-executive-summary.md)
2. [Current architecture](./01-system-architecture-current.md)
3. [Web page inventory](./02-web-page-inventory.md)
4. [Mobile screen inventory](./03-mobile-screen-inventory.md)
5. [Feature inventory](./04-feature-inventory.md)
6. [Button/action matrix](./05-button-action-matrix.md)
7. [Current user flows](./06-current-user-flows.md)
8. [Business rules](./07-business-rules.md)
9. [Subscription/tier matrix](./08-subscription-tier-matrix.md)
10. [KYC/profile/subscription map](./09-kyc-profile-subscription-map.md)
11. [Document storage map](./10-document-storage-map.md)
12. [Financial-document lifecycle](./11-financial-document-lifecycle.md)
13. [Accounting authority map](./12-accounting-authority-map.md)
14. [Web/mobile parity](./13-web-mobile-parity.md)
15. [Placement and duplication](./14-page-placement-duplication.md)
16. [Cross-function side effects](./15-cross-function-side-effects.md)
17. [API inventory](./16-api-inventory.md)
18. [Persistence map](./17-data-persistence-map.md)
19. [Test coverage](./18-test-coverage-map.md)
20. [Conflict register](./19-current-conflict-register.md)
21. [Master flowchart](./20-current-state-master-flowchart.md)

## Scope and safety

No production code, tests, migrations, dependencies, environment files, Android files, or existing artifacts were changed. The pre-existing `android/app/build.gradle` modification and pre-existing untracked files remain outside this directory.

