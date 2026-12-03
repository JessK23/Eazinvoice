# EazInvoice Master Architecture Baseline — Version 1.0

**Status: CONSOLIDATED FOR FINAL OWNER APPROVAL — 30 November 2026.** Consolidation of recovered repository documents and previously discussed owner decisions. Not a new approval, implementation acceptance, migration authorization or production release. Existing approved policies remain in force. The recovered target architecture package is incorporated by reference, subject to the explicit precedence and unresolved items below.

## 1. Authority and change control
- This baseline, once explicitly approved, controls target architecture; retain detailed FIN policies and technical architecture as referenced documents. Later explicit owner decisions supersede conflicting earlier descriptions only within their stated scope. Historical implementation is evidence, not authority to change policy. Unresolved conflicts require owner decision; no silent interpretation or weakening.
- Maintain versioned policy references, source hashes, approval date and exact approved revision. Keep approval separate from implementation evidence and operational authorization. Do not treat self-authored acceptance records as independent approval.

## 2. Product and technical architecture
- EazInvoice is an MSME invoicing, purchase/work order, accounting, compliance readiness, subscription and collaboration SaaS. Node.js API owns domain rules, financial calculations, authorization, entitlements and consequential writes. Web, Capacitor Android and WordPress clients submit intent and display backend results; no alternate SaaS financial authority. WordPress local free-tier records remain distinct.
- PostgreSQL 17 is the target database; JSON/memory development modes must not silently become production fallback. Compatibility snapshots and derived records are not independent accounting authorities. Move material writes to controlled transactional repositories at the authorized integration checkpoint.
- Preserve document service abstraction, server-generated storage identities, authorized retrieval, checksum verification, missing/quarantined fail-closed behavior, immutable finalized PDF snapshots and non-authoritative previews. KYC upload does not approve KYC. Production storage/provider configuration must fail closed; actual deployment choice requires verification.
- Preserve backend-controlled AI and integrations; consequential AI actions require explicit authorization and audit. Provider credentials, OTPs, signing secrets and API keys must not leak. No live provider operations without authorization.

## 3. Identity, workspace and tenancy
- ID-01: user_id identifies an individual; business_id identifies the parent business/group; company_id identifies a distinct company workspace. Never alias or infer one from another. User KYC belongs to account settings; company KYC belongs to the individual company, with no sibling inheritance.
- ID-02: Individual/freelancer personal workspace; company single default workspace; group minimum two companies. Independent ledgers and commercial records per company. Explicit company selection for group workflows; no silent switching. Access requires authorized membership/ownership and company scope; platform administration is not blanket ledger access. No cross-company financial references or access. Commercial intercompany transactions permitted as independent authorized records. Consolidated reporting deferred.
- ID-03: Shared PostgreSQL tenant isolation; dedicated database option deferred. Canonical ownership must be proven before historical transition; no silent ownership assignment.

## 4. Financial integrity — FIN-01 through FIN-27
The recovered owner-approved policy contains the following identifiers. Expanded safeguards below consolidate prior decisions for owner confirmation; they do not replace the original policy.

| ID | Controlling requirement and safeguards |
|---|---|
| FIN-01 | Hybrid balance architecture; authoritative transactions plus verified projections, not competing sources of truth. |
| FIN-02 | Original commercial records, allocations, reversals, refunds and credits remain authoritative business transactions. |
| FIN-03 | Stored paid/balance amounts are calculated projections; no direct balance edits; discrepancies flagged and reconciled. |
| FIN-04 | Advance/unallocated receipts separate from invoice settlement; excess remains available subject to holds. |
| FIN-05 | Multi-invoice allocations within same company, customer and currency; validate availability and outstanding. |
| FIN-06 | Full/partial allocation reversal restores outstanding and available value without cash movement; exact original allocation lineage. |
| FIN-07 | Full/partial refunds with exact original payment and applicable allocation reversal; effective only on confirmed completion. |
| FIN-08 | Pending refund reservations reduce availability; confirmed failure/cancellation releases; uncertain outcome retains hold pending reconciliation. |
| FIN-09 | Payment reversal distinct from refund; recognized dishonour, duplicate or chargeback corrected with lineage; no automatic provider refund. |
| FIN-10 | Credit note reduces receivable; no automatic cash refund. |
| FIN-11 | Posted authoritative records immutable; controlled draft changes and corrective/reversal entries only. |
| FIN-12 | Internal financial transaction atomic: authorization, locking, validation, writes, projections, audit and idempotency commit or rollback. External provider and database cannot be assumed atomic. |
| FIN-13 | Material operation idempotency, replay consistency and concurrency safeguards; no duplicate recognition. |
| FIN-14 | Balanced double-entry accounting where applicable. |
| FIN-15 | Accounting period locking; no unauthorized reopening or posting into closed periods. |
| FIN-16 | Exact monetary precision; no floating-point financial authority or invented rounding rules. |
| FIN-17 | Independent company accounting and ledgers. |
| FIN-18 | Intercompany commercial transactions independently authorized and recorded; no cross-company ledger access or financial references. |
| FIN-19 | Auditable reconciliation, discrepancy evidence and controlled correction. |
| FIN-20 | No automatic historical balance correction, silent recalculation or ownership reassignment. |
| FIN-21 | Audit trail includes original identity, company, actor, reason, date, amount, authorization and result as applicable. |
| FIN-22 | Customer/vendor subledger integrity; reports reconcile to authoritative accounting. |
| FIN-23 | Company-specific numbering with statutory safeguards; no invented statutory sequence rules. |
| FIN-24 | Controlled, auditable opening balances. |
| FIN-25 | Maker-checker approval controls; thresholds and detailed eligibility require confirmed policy. |
| FIN-26 | Multi-currency safeguards; no implicit cross-currency allocation or invented FX rules. |
| FIN-27 | Consolidated reporting future implementation with authorized aggregation and elimination controls; no weakening company isolation. |

Projection relationships: effective allocation = original allocation minus effective reversals; adjusted invoice = original plus debit adjustments minus credits; outstanding = adjusted invoice minus effective settlements; effective payment = recognized payment minus effective payment reversals; net retained = effective payment minus completed refunds; unallocated = net retained minus effective allocations; available = unallocated minus applicable pending holds. Avoid double deductions and silent negative clamping. Exact treatment of edge cases must follow approved accounting policy and professional validation.

## 5. Financial posting authority — FIN-28 through FIN-32
- FIN-28: commercial records authoritative for transactions; financial events authoritative for posting identity/status/idempotency/lineage; journal entries and lines authoritative for accounting recognition; ledger accounts authoritative company chart; ledger transactions/entries derived nonadditive compatibility representations; divergence checks reconciliation evidence. Historical authority transition separately verified.
- FIN-29: trusted authorization, explicit company, source, period and eligibility → pending event → journal and balanced lines → exact reciprocal linkage → derived representation → integrity/finalization → atomic commit or rollback. Pending may temporarily lack journal; posted automatic event requires exact reciprocal posted journal at completion. Explicit manual/opening/closing/exception/corrective authority, no unrestricted bypass. Provider reconciliation separate.
- FIN-30: company-scoped recognition, charts, numbering and idempotency. Same codes across companies allowed, duplicates within company rejected. No blanket source_type/source_id uniqueness; legitimate distinct allocations/refunds/reversals/corrections preserved. No cross-company financial foreign keys.
- FIN-31: non-destructive authoritative persistence; no posted delete/reinsert or silent rewrite. Authorized draft changes, corrective entries and audited derived rebuilds. Retire destructive synchronization at Checkpoint 2 operational integration, not current structural package.
- FIN-32: actual historical and candidate schemas, actual application source and real isolated fixtures; offline evidence distinct from live behavior and independent acceptance. No invented compatibility columns.

## 6. Subscription and entitlement
- ENT-01: Free and Standard zero additional Team Members; Pro two additional per company; Business four additional per company (owner excluded). Business allowance is not shared across sibling companies.
- ENT-02: Active memberships and valid pending invitations reserve seats; suspended members release seats and lose access immediately; retain audit history; reactivation rechecks seats and authorization.
- ENT-03: No direct subscription downgrade. Owner direction permits termination and fresh lower-tier registration with same email. Controlled termination, access revocation and applicable retention safeguards are approved under MAB-04. Fresh registration uses new user, business, company, subscription and authorization identities with no inherited records or KYC. Exact retention periods, export, settlement and email-release procedures remain pending; no destructive deletion is authorized.
- ENT-04: Backend authoritative entitlements; verify provider amounts, webhook identity, replay and runtime/database consistency before live activation. Do not infer current plan prices from historical technical notes.

## 7. KYC and trusted authorization
- AUTH-01: Trusted current identity, explicit company, membership, permission and entitlement checks; fail closed on absent or inconsistent context. User and company KYC independent; no self-approval or approval by upload. Evidence version, subject, submission, reviewer and storage authority must be validated.
- AUTH-02: Preserve planned operation-bound capability architecture: immutable operation registry, trusted issuer, signed/opaque possession proof, canonical parameter digest, single-use mutation capability within transaction, bounded read reuse, expiry/revocation and protected context. No raw user-controlled GUC or admin bypass. Exact cryptographic and lifecycle implementation remains subject to source reconciliation and acceptance.
- AUTH-03: Pool isolation, bounded timeouts, cancellation, rollback, savepoint handling, safe SQLSTATE/redaction, destroy uncertain connections; no blind retry after uncertain commit.

## 8. Database security, migration and release
- DB-01: least privilege, separate runtime/startup/migration roles, RLS ENABLE/FORCE and exact policy review for applicable CRUD. No cross-tenant leakage, broad grants or bypass. Startup read role limited to required metadata; verify actual deployment.
- DB-02: verify-full TLS, trusted CA, fail-closed production configuration, no secret files in deployment. Protected migration authority, exact manifest/order/hash/transaction compatibility, bounded artifact validation and migration ledger. Candidate SQL remains non-executable until separately authorized. Never modify applied migrations or silently repair history.
- DB-03: disposable PostgreSQL 17 verification only after separate safety authorization; verify actual catalog, deferred constraints, concurrency, RLS, pool reuse and rollback. Historical audits and remediation separately authorized. Production requires backup/restore, observability, readiness, release and security checks.
- DB-04: Preserve technical architecture release blockers (Android signing/version continuity, subscription/webhook checks, role-route audit, WordPress parity, privacy/retention, production smoke tests). Current status of each must be verified, not inferred from August notes. Statutory accounting, GST and legal retention require professional validation.

## 9. Development and acceptance roadmap
Checkpoint 1 canonical ownership/schema: A1 offline accepted; A2 partial; A3 partial (WP01-R1); A4 accounting periods/year-end/opening balances and A5 banking/tax/compliance held. Checkpoint 2 financial/KYC integrity and authorized operational integration as assigned; Checkpoint 3 trusted authorization; Checkpoint 4 roles/specialized access; Checkpoint 5 complete RLS/legacy reconciliation; Checkpoint 6 integrated offline acceptance. Preserve later historical transition preparation, independent integrated reacceptance, migration safety and separately authorized disposable live verification. Operational integration and release only at approved gates. No automatic progression.

Every assignment: full affected-process pre-audit → bounded implementation → full post-audit → meaningful verification → independent requirement acceptance. Distinguish historical, candidate and target layers; include actual source paths/lines, FIN/architecture references, inputs/outputs, authority, ownership, dependencies, defects, checkpoint and evidence. For financial posting retain individual FP01–FP20 stages. Keep individual closure requirements, not grouped claims. Do not conflate artifact hash, passing static tests, live behavior and independent approval.

Current blockers: WP01 validator requires absolute paths and lacks trusted acceptance/boundary enforcement; exact Unit05 catalog/index/dependency controls, Unit06 exact assertions/atomic boundary, source authority/lineage/lifecycle, concurrency fixtures, historical integrity, A2 closure and migration safety remain unresolved. Preserve frozen A2 source SHA-256 CFEDDDB50B535A6CA18FF6DEB4309E1F05F1A93E5746C2DF99C4E05E73151D5F. Migration safety EAZINVOICE_MIGRATION_SAFETY_PHASE_1C_R2_PARTIAL. Stage 3 NO-GO.

## 10. Pending reconciliation and owner confirmation
- The 25 target architecture files are recovered and incorporated by reference; component-level implementation traceability and runtime verification remain outstanding.
- Verify detailed subscription catalog, lifecycle/retention, provider namespace, FX/rounding, maker-checker thresholds, statutory numbering and KYC specifics against existing approved sources; do not invent decisions.
- Confirm whether any other approved product/architecture decisions are absent. Preserve existing authorities not expressly superseded.
- Owner approval of this exact revision is pending. Record approval separately with version/hash after reconciliation. Approval of architecture does not authorize SQL, migrations, historical changes, roles/grants/RLS, services, Docker/VM, provider calls, production or activation.

## 11. Source provenance
Reviewed WP01-R1 archive SHA-256 A8179674B8594A230BB5DA348792733F0A77A00FE6A60DFAAF8DD41BEA1F9AF5. Eight inventory document hashes independently matched. FIN policy and addendum contain all 32 IDs; separate per-ID files unnecessary. Their owner-approved labels are source evidence, not independent approval receipts. Expanded safeguards and identity/entitlement decisions are consolidated from prior conversation context and require confirmation in this revision. Technical architecture is an implementation description, not proof of current live state.

## 12. Explicit owner decisions — 30 November 2026

The owner approved MAB-01 through MAB-05 in the conversation on this date. These decisions supersede conflicting earlier directions within their scope; they do not approve this entire document or any execution.

| ID | Controlling decision | Effect on earlier documents |
|---|---|---|
| MAB-01 | Shared PostgreSQL with strict company isolation; dedicated databases deferred. | Supersedes mandatory physical database-per-company provisioning; retain logical control/data-plane separation. |
| MAB-02 | One parent-business subscription; approved entitlements enforced separately per company. | Resolves billing scope in Phase 2B.2; no shared seat pool. |
| MAB-03 | Secure email-bound single-use invitations, expiry and seat reservations; no public reusable links. | Supersedes blanket invitation-link prohibition; retain atomic reservation consumption and revocation. |
| MAB-04 | Fresh lower-tier registration with same email after controlled termination, access revocation and applicable retention safeguards; new identities and no inherited data. | Resolves direction, not detailed retention/settlement procedure. |
| MAB-05 | PostgreSQL operational source of truth after approved transition; local storage only for explicitly authorized development or non-authoritative purposes. | Supersedes competing operational record persistence; does not prohibit authorized binary document storage or separate WordPress local product. |

Invitation acceptance must bind recipient, company, parent business, inviter, role, permissions and token hash; atomically consume reservation and create one membership. Expiry/cancellation/revocation releases reservations. Serialize seat operations per company. No fictitious users or email-based authorization. Renewal permitted; expiry/failed renewal does not automatically downgrade or terminate.

## 13. Incorporated target architecture and conflict disposition

Preserve all 25 files under docs/eazinvoice-target-architecture/ as detailed target contracts, including page/action matrices, handoffs, parity, capability reuse and all 40 acceptance answers. Their verdict remains validated with conflicts; no component-level Phase 3B.5 acceptance is implied. Later explicit decisions and FIN policies control conflicts.

| Conflict | Direction | Remaining work |
|---|---|---|
| ARC-001 | MAB-05 | Transition and verify persistence/restart, no fallback authority |
| ARC-002 | Central document registry; separate user/company KYC | Reconcile legacy ownership, retrieval and lifecycle |
| ARC-003 | FIN-28–32; Reports analysis surface | Reconcile reporting sources, no double recognition |
| ARC-004 | Domain ownership and page matrix | Verify and correct placement |
| ARC-005 | Shared explicit action and handoff contracts | Trace requests and outcomes |
| ARC-006 | Web/Mobile business outcome parity | Runtime contract verification |
| ARC-007 | Verify/reuse quotation and expense capabilities before BUILD | Inspect generic/legacy routes |
| ARC-008 | Eazy uses shared backend gates | Verify consequential actions and explicit lifecycle |
| ARC-009 | PDF retrieval/preview does not finalize or issue | Trace lifecycle and numbering |
| ARC-010 | Separate WordPress local and SaaS product boundaries | Verify integration and entitlement parity |

## 14. Codex governance

Read this baseline and the applicable hashed source documents before every assignment. Preserve original source bytes and existing approval records. Audit the complete affected process before and after bounded changes, including all dependencies and deferred gaps. Use actual source paths/lines and requirement IDs. Report unresolved conflicts rather than invent policy. Tests must exercise actual validators or behavior and reject intended failure cases. Do not use test count as acceptance. No automatic progression or execution.

## 15. Source inventory (archive bytes)

The recovered archive SHA-256 is F4BFEEF2B58BAB4FDDC88D9304D5DF1FBF0A61211CE1E3E7DABCA63705A03D8A. All eight previously declared individual hashes match. The following inventory records actual archived bytes, not independent approval or current repository state.

| Path | SHA-256 |
|---|---|
| `docs/architecture.md` | `f5f9d6ab64e209ea93d6170e2255f403eb1ab33af36a6b4ce8d47d7d5295d4be` |
| `docs/BACKEND-ARCHITECTURE-RESUMPTION-GLOBAL-STATE-AND-COMPANY-PROVISIONING.md` | `287a078596b2da838ef49692478d0f2b7151c1da08db2a9733f063e716500aa6` |
| `docs/DATABASE_SECURITY_REVIEW_2026-10-31.md` | `fd4ae4d0e93025c9900b15147f23296c9c3c2f60d65614c882574a045229c061` |
| `docs/EAZ-RENDER-PG17-DEPLOYMENT-SECURITY-CONTRACT-01.md` | `b92d1d4e1cc89adb1b7da5fcba47bbf8d9cce7fdaec154da886a29f37eb4ea6c` |
| `docs/EAZINVOICE-ACCOUNTING-AND-FINANCIAL-INTEGRITY-POLICY-V1.0.md` | `52702e214d9f9b49a241b81c591a7d0be36ef3d53de74be4f300119b3d8199fb` |
| `docs/EAZINVOICE-END-TO-END-PROCESS-AUDIT-AND-MASTER-ARCHITECTURE-ALIGNMENT-PROTOCOL-V1.0.md` | `07c4a82d7a6695ff1e711504c4ec6f47c9f03b88aa3814d477c426a8ee6eb1c6` |
| `docs/EAZINVOICE-FINANCIAL-POSTING-AUTHORITY-AND-RECOGNITION-ADDENDUM-V1.0.md` | `e17da647c88b3bcbc888eda54c90b823ff0f8bdea3c0bb3863803b96eba0c2c9` |
| `docs/EAZINVOICE-FINANCIAL-POSTING-END-TO-END-ARCHITECTURE-AUDIT.md` | `92bd445622863c386e4fbcb8fcba271daa61c8bbeeca77d9ea228371ce4f0571` |
| `docs/EAZINVOICE-MASTER-ARCHITECTURE-BASELINE-SOURCE-INVENTORY.json` | `e485d2bf3af2794758e5e3355c5bbf10f8e5eb28e37d09593f4e0694ceea4337` |
| `docs/EAZINVOICE-MASTER-ARCHITECTURE-BASELINE-SOURCE-INVENTORY.md` | `9d771a1489fc84bcbfc9ee28946d11e5a82c6f29fa620c5f6ef14bdfeffc99a0` |
| `docs/EAZINVOICE-OPTION-B-CIR-CHECKPOINT-1-ACCEPTANCE.json` | `6594f6e4586aab67fe75aa48e25ab4390db31608c319842a97efd5d400785170` |
| `docs/EAZINVOICE-OPTION-B-MIGRATION-DISPOSITION-REGISTER.md` | `6790cdef1c3a9eff6f6fc000af545c8f90520b1832b6812e9ba7efb108913ef4` |
| `docs/EAZINVOICE-OPTION-B-PHASE-2B2-MEMBERSHIP-ENTITLEMENT-REPORT.md` | `2573a40a9997f27c23d8700238a91c59125a23540132202493da7cba00dedad3` |
| `docs/EAZINVOICE-OPTION-B-PHASE-2B3-COMPANY-AUTHORIZATION-REPORT.md` | `1d749944c36cec2c30834ecd943743731b0a06b5f6dab54dfd798d9bd7e04e80` |
| `docs/EAZINVOICE-OPTION-B-PHASE-2B5-KYC-SEPARATION-REPORT.md` | `d24d437c795886d4f422a511d6f04026a954a1fc9f0edc0b11906f8fd5109883` |
| `docs/paid-tier-completion-roadmap.md` | `afcf72186f8d01ddac40dfb4a2bdd4b14fa0a122a2fd350a43da6b9f43b03db9` |
| `docs/STAGE-1C-ACCOUNTING-INTEGRITY.md` | `63c7f9d0eda2bec11e071b5488c4a6c21126ebf1b0b9c1ee619cf624af9ab18c` |
| `docs/STAGE-1D-FINANCIAL-INTEGRITY.md` | `59320c8a9bd2eea3b577e0049e88bad16d2a04acb0b484b3a5c5b323b1f11504` |
| `docs/technical-architecture.md` | `8fda3c7a139d77e49c0b84179d3ec529d27b3bd134b98c7c3dd5a99fdcfbfafb` |
| `docs/eazinvoice-target-architecture/01-foundational-architecture.md` | `1e01d381a89a4a1920370f43b898915d4d28e461f3fa696d496f7930ab3feab1` |
| `docs/eazinvoice-target-architecture/02-domain-ownership.md` | `9a2cf8134cd4bd2870d39e86fbdf711c894a8099feb6fb7b0cb9a266cb1d28b1` |
| `docs/eazinvoice-target-architecture/03-web-information-architecture.md` | `61fefe0dc4c18d7e407d6e27dd2b6988efde63b471b0253af21692206526f60e` |
| `docs/eazinvoice-target-architecture/04-mobile-information-architecture.md` | `de650ebd647f217918251f9eb3fed1148c49336ea0d559606211f9f3b733df8d` |
| `docs/eazinvoice-target-architecture/05-page-ownership-matrix.md` | `a13668ffbf7494ddfb0328882e3454f9c2d366311c428846933be5e5cdbd3d6c` |
| `docs/eazinvoice-target-architecture/06-web-page-action-contracts.md` | `28cd16446fcd1f80ff97a784515651cba6bcd55b1642c723fe7c3eee5c1ce80d` |
| `docs/eazinvoice-target-architecture/07-mobile-page-action-contracts.md` | `5d32311e1e95819318faa6c43f881dda0a98cb22c4c9a2be23c1c52a727ebaef` |
| `docs/eazinvoice-target-architecture/08-sales-process-architecture.md` | `197db8ec691081cb2e1fe3e2c89359285410dae621f1337390c5c92ce00ad3c2` |
| `docs/eazinvoice-target-architecture/09-purchases-process-architecture.md` | `12950253d0354584aa84ca253005e1578ac2867dbee111e9aa162583da27edca` |
| `docs/eazinvoice-target-architecture/10-expense-process-architecture.md` | `3e58c36206ef7dc07add518fb84a846a2edcc76243ef174a73badae8c970059c` |
| `docs/eazinvoice-target-architecture/11-banking-reconciliation-architecture.md` | `a5ab77907b5f65494c011d6a6719bb257dea241060f1ad712db95a37acfab8c7` |
| `docs/eazinvoice-target-architecture/12-accounting-process-architecture.md` | `0d704b3f8d77a23c69640a7d3c9b5f111641a027cd6c7d571e2de008a6a52474` |
| `docs/eazinvoice-target-architecture/13-compliance-process-architecture.md` | `0a68cd93228d824e6080e01e79f8b034f2e84230d7fa9f1d24d5f0da5d999346` |
| `docs/eazinvoice-target-architecture/14-kyc-subscription-architecture.md` | `3c9fe39fca6da012c3fa4f1699ca5874a497459b37339453d19e20a2a4324348` |
| `docs/eazinvoice-target-architecture/15-document-architecture.md` | `06970322618a311c29d690b64558304e0383e9de26dbd3694a45a1025fbc69d3` |
| `docs/eazinvoice-target-architecture/16-eazy-ai-architecture.md` | `d5951dc8fb7112198383435f80e93afaec33d93a5a4ad4dd80ad3fa91d93a341` |
| `docs/eazinvoice-target-architecture/17-cross-process-handoff-matrix.md` | `ef0a811a18785121592a13912e26359c8e42f56beee38f21d03dbf7fe1523c18` |
| `docs/eazinvoice-target-architecture/18-web-mobile-parity-contract.md` | `b5ec162e158798e6ce868006ead4616873df5fb5620cefb7f843799e854bde83` |
| `docs/eazinvoice-target-architecture/19-tier-role-entitlement-matrix.md` | `8c83fb6b94c399b1bb1fc21a391502ed22eedd045c9cb88d08c58b8f8647cf20` |
| `docs/eazinvoice-target-architecture/20-existing-authorities-to-preserve.md` | `83fd091faa3d6858ad08275dfc4e76a780d28da2e036c70d241bc6d9d2515c9c` |
| `docs/eazinvoice-target-architecture/21-architectural-conflicts.md` | `e0a68a70d50396f2909f067685949f54fb680eea4686d179d030b7087862c434` |
| `docs/eazinvoice-target-architecture/22-capability-reuse-map.md` | `71b33ca706bb5b2b2e67fd01ee36746b476653367f30241debd9e664554ccd66` |
| `docs/eazinvoice-target-architecture/23-runtime-verification-requirements.md` | `61c5ab8e83577139c04e6a79c5d2da27640ff2d9e463271e4f2ad100fb72b1c4` |
| `docs/eazinvoice-target-architecture/24-phase-3b-validation-summary.md` | `016b619d300426aa495aadcacab75e29f108e673f8ba6d4e9ae6a3f6c2872316` |
| `docs/eazinvoice-target-architecture/README.md` | `f74df1a9986c13ee7fb82475e233c1dc6585bd76d812144c22efdca9d668f601` |
