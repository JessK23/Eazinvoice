# Offline reproduction

From archive root: `sha256sum -c docs/EAZINVOICE-WP01-U05-R6-SHA256SUMS.txt` then `node --test tests/a3-unit05-source.test.js` and `node --test tests/a3-r2c3-catalog-closure.test.js`. Node v22.16.0 used. Run `node --check` for each Unit05 script. No database access. Manifest excludes itself; archive hash is external.
