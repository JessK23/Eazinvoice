# KYC-4B Target-Scoped Runtime Dependency Binding

Status: PASS offline.

The runtime composition now requires target-scoped factories for the PostgreSQL pool, setup query and session adapter. These factories are called only after provisioning returns the owned host, dynamic port and database identity. Static or ambient database dependencies are rejected by the composition contract.

The provisioner retains the setup credentials in memory for the runtime handoff; reports and logs must continue to redact them. No Docker, PostgreSQL, migrations, application server or live providers were accessed.
