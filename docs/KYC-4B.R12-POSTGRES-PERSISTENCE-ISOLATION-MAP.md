# KYC-4B.R12 — Identity, Business, Subscription and Session Persistence Isolation

## Result

**PASS — ambient session persistence dependency corrected; complete runtime acceptance remains pending.**

The application persistence map is now explicit for the acceptance server:

| Dependency | Isolated source |
|---|---|
| KYC cases, evidence, consent and authoritative snapshot | injected PostgreSQL pool |
| Identity lookup and authorized businesses | PostgreSQL identity repository through the injected pool |
| Subscription/entitlement records | PostgreSQL subscription repository through the injected pool |
| Core application state | PostgreSQL persistence adapter selected by test storage mode |
| Authenticated sessions | explicit `options.sessionAdapter`, no longer forced to ambient session URL |
| Providers | disabled; synthetic fixtures only |

The server now accepts `options.sessionAdapter` before falling back to `EAZINVOICE_SESSION_DATABASE_URL`. This is required so the KYC-4B runtime can provide an explicitly isolated session store rather than inheriting an unrelated database configuration.

## Tests

Persistence-isolation source checks: **2/2 PASS**. Existing R7–R11 binding tests remain passing.

## Remaining runtime work

The runtime launcher must supply the explicit application pool and session adapter backed by the newly provisioned disposable environment, then prove identity, business, subscription, KYC and session records resolve from that target. No live runtime was executed in this phase.
