# KYC-4B Canonical Run Identity Contract

Status: PASS offline.

The PowerShell launcher now passes `KYC_4B_RUN_ID=run-<suffix>`, matching the Node provisioner's strict contract. The same suffix continues to derive the cluster/container name and database name; Node does not regenerate the identity. Malformed values remain rejected before any Docker command.

Cross-language contract tests: 2/2 PASS. No Docker, PostgreSQL, migrations or runtime acceptance executed.
