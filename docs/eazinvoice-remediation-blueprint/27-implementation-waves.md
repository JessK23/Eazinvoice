# 27 — Recommended implementation waves

1. **3C — Authority normalization:** EAZ-001/002/003/005/006/024/027/036. Resolve persistence/report/KYC contracts; preserve compatibility.
2. **3C-BASE — Shared contracts and safety:** EAZ-007/015/016/020/029/035. Formalize action/end-state/idempotency contracts and tests.
3. **3D — Web structure:** EAZ-008/009/010/011/012/013/014/022/023/030/038/039. Reorganize ownership and rewire termination without domain rewrites.
4. **3E — Operational surfaces:** EAZ-017/018/019/021/025. Expose vendor bills/banking/doc consumers and build only confirmed missing Expense/Quotation slices.
5. **3F — Mobile/Eazy parity:** EAZ-026/028/031/032. Apply shared contracts to compact interfaces.
6. **3G — Retirement and acceptance:** EAZ-033/034/037/040 plus RV register. Retire only after gates.

The sequence is justified by authority dependencies, not aesthetics. Page moves that are strictly static can be prepared in parallel, but production UI rewiring should wait until source-of-truth and action contracts are stable.

