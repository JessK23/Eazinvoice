# Secure local API development

The API startup path does not import the legacy `DATABASE_URL` setting from the
repository `.env`. That variable remains reserved for explicitly invoked legacy
maintenance tools and is never a fallback for secure API startup.

For PostgreSQL-backed local API development, provide a dedicated
`EAZINVOICE_GLOBAL_STATE_DATABASE_URL` through an ignored local environment
file or the process environment. It must identify a local database and the
restricted `eazinvoice_global_state_service` role. The role must not be a
superuser or have `BYPASSRLS`; startup verifies those properties.

Do not add credentials to `.env.example`, Git-tracked files, Recovery R1/R2
files, or production configuration. Do not reuse a legacy or production
connection string. The API also requires any explicitly configured session or
provisioning connections to be supplied separately under their dedicated
variable names.

Legacy scripts that require `DATABASE_URL` must be launched with a command-
specific, disposable configuration. They must not be used to populate the API
process environment.
