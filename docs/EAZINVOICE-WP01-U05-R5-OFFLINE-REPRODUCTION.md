# R5 offline reproduction

From the repository root, run without `DATABASE_URL`:

```powershell
node --test tests/a3-unit05-source.test.js
node --test tests/a3-r2c3-catalog-closure.test.js
node --check scripts/a3-unit05-contract-compiler.mjs
node --check scripts/a3-unit05-source-verifier.mjs
node --check scripts/a3-unit05-source-validator.mjs
git diff --check
```

Expected results for the integrated package are 185 Unit05 tests and 39 cumulative tests, both exit code 0. These commands do not execute candidate SQL or connect to PostgreSQL.
