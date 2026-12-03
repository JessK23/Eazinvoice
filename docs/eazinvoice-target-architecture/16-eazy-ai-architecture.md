# 16 — Eazy AI architecture

Eazy is a client/interface over shared domain authority: query, find, explain and prepare draft. It validates identity, workspace, role, entitlement and quota, then invokes the same domain operations as Web/Mobile. “Create invoice” prepares a draft; finalization, payment, credit, refund or posting remain explicit. Existing `ai-agent.js`, `ai-assistant.js`, usage gates and plan quotas are reused; no AI-specific ledger or lifecycle authority is introduced.

