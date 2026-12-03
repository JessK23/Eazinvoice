import crypto from "node:crypto";

const protectedDatabases = new Set(["eazinvoice", "eazinvoice_kyc_test", "eazinvoice_kyc_rls_rehearsal"]);
const safeName = /^[a-z0-9][a-z0-9_-]+$/;

function validateName(value, label, prefix) {
  const name = String(value || "").trim();
  if (protectedDatabases.has(name)) throw new Error("Protected database target rejected");
  if (!safeName.test(name) || !name.startsWith(prefix)) throw new Error(`${label} is invalid`);
  return name;
}

function redact(value) { return String(value || "").replace(/(PASSWORD=|password=)[^\s]+/gi, "$1[REDACTED]"); }

export function classifyDockerInspectFailure(error = {}, requestedIdentity = error?.requestedIdentity) {
  const code = Number(error?.code ?? error?.status ?? NaN);
  const stderr = String(error?.stderr || error?.output || "").trim();
  const message = String(error?.message || error || "").trim();
  const diagnostic = stderr || message;
  // Docker's CLI uses exit code 1 for a missing object. Require both that
  // status and the narrowly recognized diagnostic; all other failures remain
  // unverifiable.
  const match = /^Error response from daemon:\s*no such container(?::\s*(?<name>[^\r\n]+))?\s*$/i.exec(diagnostic);
  if (code === 1 && match) {
    const reported = String(match.groups?.name || "").trim();
    const requested = String(requestedIdentity || "").trim();
    if (reported && (!requested || reported !== requested)) {
      return { state: "UNVERIFIED", detail: redact("Docker reported absence for a different resource") };
    }
    return { state: "ABSENT", detail: redact(diagnostic) };
  }
  return { state: "UNVERIFIED", detail: redact(diagnostic || "Docker inspection did not produce a verifiable result") };
}

export function createKyc4bPostgresProvisioner({ execFile, sleep = async () => {}, randomBytes = crypto.randomBytes, maxReadyAttempts = 30 } = {}) {
  if (typeof execFile !== "function") throw new Error("PostgreSQL provisioner requires injected process execution");
  return async function provision({ runId, databaseName, containerName, ownershipLabel, registerResource, persistOwnershipIntent, requireDurableIntent = false } = {}) {
    if (!runId || !databaseName) throw new Error("Provisioner requires the explicit approved run identity");
    const id = validateName(runId, "Run ID", "run-");
    const stage1eMode = Boolean(containerName || String(ownershipLabel || "").startsWith("eazinvoice.stage1e."));
    const databasePrefix = stage1eMode ? "eazinvoice_stage1e_" : "eazinvoice_kyc_4b_";
    const database = validateName(databaseName, "Database name", databasePrefix);
    if (typeof registerResource !== "function") throw new Error("Provisioner requires resource registration");
    const container = containerName || `eazinvoice-kyc-4b-${id.slice(4)}`;
    const expectedContainerPrefix = stage1eMode ? "eazinvoice-stage1e-" : "eazinvoice-kyc-4b-";
    if (!container.startsWith(expectedContainerPrefix) || container !== `${expectedContainerPrefix}${id.slice(4)}`) throw new Error("Container identity does not match the approved run identity");
    const label = ownershipLabel || `eazinvoice.kyc4b.run=${id}`;
    if (label !== `${stage1eMode ? "eazinvoice.stage1e" : "eazinvoice.kyc4b"}.run=${id}`) throw new Error("Ownership label does not match the approved run identity");
    const runtimePassword = `Runtime_${randomBytes(12).toString("hex")}`;
    const brokerPassword = `Broker_${randomBytes(12).toString("hex")}`;
    const globalStatePassword = `Global_${randomBytes(12).toString("hex")}`;
    const resources = [];
    const intent = { id: container, type: "container", runId, ownershipLabel: label, state: "INTENDED", postgresVersion: "17", owned: true, production: false };
    if (requireDurableIntent && typeof persistOwnershipIntent !== "function") throw new Error("Durable ownership-intent persistence is required before Docker creation");
    const registerIntent = persistOwnershipIntent || registerResource;
    const persisted = await registerIntent(intent);
    if (requireDurableIntent && persisted !== true && persisted?.persisted !== true) throw new Error("Ownership-intent persistence was not confirmed before Docker creation");
    const run = async (file, args, options = {}) => { try { return await execFile(file, args, options); } catch (error) { throw new Error(`KYC-4B command failed: ${redact(error.message || error)}`); } };
    await run("docker", ["version", "--format", "{{.Server.Version}}"]);
    try { await run("docker", ["inspect", container]); throw new Error("KYC-4B container collision detected"); } catch (error) { if (/collision detected/.test(error.message)) throw error; }
    const commands = buildKyc4bProvisionCommands({ container, database, runId: id, ownershipLabel: label, postgresPassword: "postgres-password", runtimePassword, brokerPassword, globalStatePassword });
    await run(commands[0].file, commands[0].args);
    resources.push({ id: container, type: "container", runId, ownershipLabel: label, state: "CREATED", postgresVersion: "17", owned: true, production: false });
    let ready = false;
    for (let attempt = 0; attempt < maxReadyAttempts; attempt += 1) {
      try {
        await run("docker", ["inspect", "--format", "{{.State.Running}}", container]);
        await run("docker", ["exec", container, "pg_isready", "-h", "127.0.0.1", "-U", "postgres", "-d", database]);
        const probe = await run("docker", ["exec", "-e", "PGPASSWORD=postgres-password", container, "psql", "-h", "127.0.0.1", "-U", "postgres", "-d", database, "-At", "-c", "select current_database(), version()"]);
        const output = String(probe.stdout || "");
        if (!output.includes(`${database}|PostgreSQL 17`)) throw new Error("PostgreSQL SQL probe returned an unexpected database or version");
        ready = true; break;
      } catch { await sleep(250); }
    }
    if (!ready) throw new Error("PostgreSQL readiness timeout");
    await run(commands[1].file, commands[1].args);
    const portResult = await run("docker", ["port", container, "5432"]);
    const portMatch = String(portResult.stdout || "").match(/:(\d+)/);
    if (!portMatch) throw new Error("Docker did not report a PostgreSQL port");
    return { owned: true, runId: id, container, database, ownershipLabel: label, port: Number(portMatch[1]), setupUser: "postgres", setupPassword: "postgres-password", globalStateUser: "eazinvoice_global_state_service", globalStatePassword, runtimeUser: "eazinvoice_tenant_runtime", brokerUser: "eazinvoice_tenant_broker", runtimePassword, brokerPassword, resources, connection: { host: "127.0.0.1", port: Number(portMatch[1]), database }, cleanup: async () => ({ removedResources: resources }) };
  };
}

export function buildKyc4bProvisionCommands({ container, database, runId, ownershipLabel, postgresPassword, runtimePassword, brokerPassword, globalStatePassword } = {}) {
  if (!container || !database || !runId) throw new Error("Provision command inputs are required");
  const label = ownershipLabel || `eazinvoice.kyc4b.run=${runId}`;
  return [
    { file: "docker", args: ["run", "--name", container, "--label", label, "--label", "eazinvoice.kyc4b.owner=codex", "-p", "127.0.0.1::5432", "-e", `POSTGRES_PASSWORD=${postgresPassword}`, "-e", `POSTGRES_DB=${database}`, "-d", "postgres:17"] },
    { file: "docker", args: ["exec", "-e", `PGPASSWORD=${postgresPassword}`, container, "psql", "-h", "127.0.0.1", "-U", "postgres", "-d", database, "-v", "ON_ERROR_STOP=1", "-c", `CREATE ROLE eazinvoice_tenant_runtime LOGIN PASSWORD '${runtimePassword}'; CREATE ROLE eazinvoice_tenant_broker LOGIN PASSWORD '${brokerPassword}'; CREATE ROLE eazinvoice_global_state_service LOGIN PASSWORD '${globalStatePassword}';`] },
  ];
}

export function createKyc4bOwnedCleanup({ execFile } = {}) {
  if (typeof execFile !== "function") throw new Error("Cleanup requires injected process execution");
  return async function cleanup({ container, runId, ownershipLabel } = {}) {
    if (!container || !runId) throw new Error("Owned cleanup requires container and run ID");
    const label = ownershipLabel || `eazinvoice.kyc4b.run=${runId}`;
    const [labelKey, expectedValue] = label.split("=");
    const inspect = await execFile("docker", ["inspect", "--format", `{{index .Config.Labels "${labelKey}"}}`, container]);
    if (String(inspect.stdout || "").trim() !== expectedValue) throw new Error("Ownership label mismatch");
    await execFile("docker", ["rm", "-f", container]);
    let verification;
    try { await execFile("docker", ["inspect", container]); verification = { state: "PRESENT", detail: "Container remains present after cleanup." }; }
    catch (error) { verification = classifyDockerInspectFailure(error, container); }
    if (verification.state !== "ABSENT") {
      const failure = new Error(`Owned cleanup could not verify absence: ${verification.state}`);
      failure.verification = verification;
      throw failure;
    }
    return { removedResources: [{ id: container, type: "container", runId, ownershipLabel: label }], remainingResources: [], verified: true, supervisorVerificationRequired: true };
  };
}
