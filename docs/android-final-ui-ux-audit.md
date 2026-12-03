# EazInvoice Android final UI/UX audit

**Audit scope:** visual comparison of the current Capacitor mobile surface against the supplied EazInvoice design board. The board is treated as a visual reference; existing API contracts, accounting rules, authentication behavior, document lifecycle rules and backend data remain authoritative.

**Current assessment: 6/10 — PARTIAL**

The app has a usable shared foundation and the correct route architecture, but it has not yet reached the visual standard of the reference screens. The current implementation should proceed to a deliberate design-system and screen-composition pass before versionCode 5 is built.

## Screen-by-screen findings

| Screen | Current state | Gap against reference | Safe implementation direction |
|---|---|---|---|
| Login / Sign in | Branded auth panel with mode buttons, email, password, OTP and direct submit wiring | Reference has a stronger hero treatment, clearer field grouping, prominent blue CTA and simpler secondary links | Redesign presentation only; preserve OTP/password API behavior and explicit errors |
| Sign up | Shares the auth panel and switches fields by mode | Does not yet match the dedicated sign-up composition and hierarchy | Reuse auth components with a dedicated visual state and clear verification step |
| Forgot Password | Reset mode exists in the same auth panel | Reference presents recovery as a focused two-step workflow | Use a focused recovery card; preserve shared reset API |
| Reset Password | OTP, new password and confirmation fields exist | Needs stronger step hierarchy, password guidance and completion feedback | Add clear step labels, validation and success/error states without changing server rules |
| Home Dashboard | Three financial cards, secondary metrics, square action grid, attention and recent activity | Header/business selector, card proportions, action icon treatment, spacing and overall density still differ materially | Recompose as the reference order: header, greeting, three cards, eight actions, recent activity, compact attention; quotation is presented as a truthful coming-soon tile |
| AI Agent | Structured prompts, conversation, local animated SVG robot | Robot is a simple capsule and does not match the supplied white-body/navy-face/blue-detail character; screen hierarchy is less polished | Replace only the illustration and presentation layer; preserve AI endpoint, gates and draft safety |
| New Invoice | Backend-backed form with customer, dates, items, totals and actions | Still reads as an operations form rather than a polished focused mobile document workflow | Introduce shared document header, field cards, item rows, totals block and bottom actions |
| New Purchase Order | Backend-backed vendor and item workflow | Same density and hierarchy issue as Invoice | Apply the document workflow system while preserving issue/no-accounting semantics |
| Work Order | Existing authoritative Work Order route and lifecycle | Visual treatment is not yet at the reference level | Apply the same document system; do not invent unsupported fields or APIs |
| Reports | Summary-first reports and compliance sections exist | Generic status grids and dense data blocks do not match the reference report rows and summary cards | Use category rows, period control, summary cards, expandable detail and clear Prepared / Not Filed state |
| More / Account | Grouped account, compliance, subscription and deletion content | Needs stronger grouping, iconography and profile header; API editor is hidden correctly | Redesign grouping and profile presentation; retain safe account-deletion wording |
| Bottom navigation | Five routes with local SVG icons | Functionally correct but icon weight, active treatment, spacing and label scale are only approximate | Standardize icon geometry, active blue state, labels, safe-area spacing and 44px targets |

## Design-system gaps

- The repository has shared tokens and reusable patterns, but legacy styles still coexist with newer semantic tokens.
- Card radii, button heights, input heights and spacing vary between dashboard, documents, reports and account screens.
- Several screens still use generic row/card primitives rather than purpose-built mobile components.
- The reference uses a stronger visual rhythm: compact square actions, high-contrast primary CTA, pale blue surfaces and restrained gold accents.
- The app should use one local SVG icon family with consistent stroke width and viewBox geometry.
- Loading, empty, disabled, success and error states need to be visually standardized across all routes.

## Functional constraints

- Preserve `com.eazinvoice.app`, version metadata and signing configuration.
- Preserve Render-hosted API behavior and all existing API paths.
- Preserve OTP verification, password reset, session persistence and tenant authorization.
- Preserve invoice, purchase order and work order lifecycle/accounting boundaries.
- Do not fabricate quotation APIs. A quotation tile may be disabled or clearly marked as coming soon until an authoritative API/model exists.
- Keep API endpoint configuration unavailable to normal users.
- Do not change production backend configuration during the visual pass.

## Recommended implementation sequence

1. Consolidate design tokens, typography, spacing, icon family, header, buttons, cards, fields and bottom navigation.
2. Recompose Home Dashboard to the reference information architecture.
3. Convert Invoice, Purchase Order and Work Order to the shared focused document workflow.
4. Redesign Reports and Compliance with summary-first rows and report cards.
5. Redesign AI Agent presentation and replace the robot with the approved character design.
6. Redesign auth and More / Account states using the same components.
7. Run automated checks, Capacitor sync, debug build and physical-device visual/functional validation.
8. Only after device approval, create the signed Play artifact and consider versionCode 5.

## Files expected to change

- `apps/mobile/index.html`
- `apps/mobile/app.js`
- `apps/mobile/styles.css`
- focused mobile contract tests
- this audit and the final UI/UX readiness documentation

## Audit conclusion

The current app is a solid functional base but is not yet “superior to the reference” visually. The next implementation should be a complete, coordinated UI pass across all routes, with the screenshots guiding composition and the existing EazInvoice backend guiding truthfulness and behavior.
