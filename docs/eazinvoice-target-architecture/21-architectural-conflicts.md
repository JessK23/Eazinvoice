# 21 — Architectural conflicts

| ID | Target rule | Current evidence | Impact | Direction (deferred) | Severity |
|---|---|---|---|---|---|
| ARC-001 | one persistence authority per deployed mode | runtime store + Postgres mirrors/flags | divergent reads/writes | clarify/configure authority before restructuring | Critical |
| ARC-002 | one KYC document representation | registry + legacy company arrays | inconsistent document state | preserve registry; reconcile exposure later | High |
| ARC-003 | one reporting authority/surface | dashboard summaries, report routes, mobile reports, Postgres report mirror | duplicate interpretations | designate Reports owner and drilldown links | High |
| ARC-004 | domain-specific page ownership | dashboard and mobile `more` mix modules | misplaced/duplicated UI | map surfaces to owners | Medium |
| ARC-005 | explicit process handoffs | shared dynamic handlers and partial route exposure | wrong workflow risk | trace every control before change | High |
| ARC-006 | parity of business outcomes | Web/Mobile different surface depth | inconsistent behavior risk | contract-test shared operations | High |
| ARC-007 | dedicated expense/quotation surfaces only if capability exists | no clear dedicated route/surface found | false “missing” conclusion risk | search generic/hidden paths, then expose/reuse | Medium |
| ARC-008 | Eazy is not authority | AI command path can prepare domain drafts | bypass risk if commands post implicitly | enforce shared explicit lifecycle contracts | High |
| ARC-009 | generated documents do not mutate lifecycle | PDF/archive paths coexist with lifecycle paths | finalization/numbering ambiguity | runtime request tracing required | High |
| ARC-010 | WordPress boundary remains separate | plugin local product plus SaaS integration | cross-product semantic confusion | keep boundary explicit | Medium |

No conflict was silently fixed.

