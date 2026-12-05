# DEP-01 Application Deployment Contract

`npm run deploy:render-app-predeploy` performs compatibility verification only. It does not invoke migrations, candidate SQL, provisioning, grants, RLS changes, historical repair or financial synchronization. It requires explicit target configuration and verified TLS, and fails closed on incomplete observations.
