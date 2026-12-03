# GC-01 Controlled Verification Plan

Preparation only. Proposed PostgreSQL 17.11 disposable environment, dedicated identity, loopback boundary, bounded timeouts, isolated fixtures and explicit cleanup. Stages are compiled by `inspectionPlan()`; failures stop the affected stage. No automatic retry or repair is permitted. Candidate SQL remains locked out.
