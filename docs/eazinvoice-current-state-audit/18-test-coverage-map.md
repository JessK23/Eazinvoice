# 18 — Test coverage map

| Area | Existing tests | Coverage observed | Gaps / runtime required |
|---|---|---|---|
| Web routing/access | `web-phase1-routing`, `web-phase2-access-separation` | page/navigation/access regressions | full dynamic button/request map |
| Web home/design | `web-homepage-stage2*`, design-system | home UI stages | business lifecycle authority |
| Auth/OAuth | `web-auth-oauth-security`, mobile Google OAuth | auth/security flows | real provider delivery |
| KYC/admin | `web-admin-kyc-review`, `progressive-profile-kyc` | review/profile/KYC separation cases | deployed storage/provider and browser/device proof |
| API | `api.test.js` | core routes/services | exhaustive endpoint matrix and live DB |
| Documents | document-storage foundation/production adapter, mobile document actions | adapter/service/lifecycle selected cases | every generated artifact and production disk |
| Postgres | postgres document registry and verification-related tests | schema/mirror checks | live credentials/schema availability |
| Mobile | mobile encoding, subscription, document actions, native auth | selected mobile behavior | complete screen/action parity and device UI |
| E2E | `tests/web/*.spec.js`, Playwright configs | selected live workflows | all pages, controls and external providers |

No new tests were created. Test existence is not proof that every branch is covered; this map is based on filenames and static references and should be validated by running the suite in a controlled environment.

