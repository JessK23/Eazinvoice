import { execFile } from "node:child_process";
import { promisify } from "node:util";
import net from "node:net";
import fs from "node:fs/promises";
import path from "node:path";
import { Pool } from "pg";
import { insertSyntheticFixtures, verifyBoundaryFixtures } from "./phase-3a-upgrade-fixtures.mjs";
import { runMilestoneAAssertions, SQL_ASSERTION_IMPLEMENTATIONS } from "./phase-3a-upgrade-assertions.mjs";
import { createMigrationExecutor } from "./phase-3a-upgrade-executor.mjs";

const execFileAsync = promisify(execFile);

export function requireAuthorizedCli(argv = process.argv, env = process.env) {
  if (!argv.includes("--execute") || !argv.includes("--authorize-a1")) {
    throw new Error("A1 execution requires --execute and --authorize-a1");
  }
  if (env.PHASE3A_EXECUTION_APPROVED !== "true") {
    throw new Error("PHASE3A_EXECUTION_APPROVED=true is required");
  }
}

export function createDockerRuntime({ target, image, secretFile, docker = execFileAsync, portProbe = probePort } = {}) {
  const run = async (args) => (await docker("docker", args, { windowsHide: true })).stdout;
  return {
    async preflight() {
      const [digest, active, container, volume, network, portInUse] = await Promise.all([
        run(["image", "inspect", image, "--format", "{{index .RepoDigests 0}}"]),
        run(["ps", "--filter", `name=^/${target.container}$`, "--format", "{{.Names}}"]),
        run(["ps", "-a", "--filter", `name=^/${target.container}$`, "--format", "{{.Names}}"]),
        run(["volume", "ls", "--filter", `name=^${target.volume}$`, "--format", "{{.Name}}"]),
        run(["network", "ls", "--filter", `name=^${target.network}$`, "--format", "{{.Name}}"]),
        portProbe(target.host, Number(target.port))
      ]);
      if (digest.trim() !== image) throw new Error("PostgreSQL image digest mismatch");
      if ([active, container, volume, network].some((value) => value.trim()) || portInUse) throw new Error("Disposable target resource already exists");
    },
    async create() {
      await run(["network", "create", target.network]);
      await run(["volume", "create", target.volume]);
      if (!secretFile) throw new Error("A restricted disposable secret file is required");
      await run(["run", "-d", "--name", target.container, "--network", target.network, "-p", `${target.host}:${target.port}:5432`, "-v", `${target.volume}:/var/lib/postgresql/data`, "--env-file", secretFile, image]);
    },
    async preserveEvidence() { return run(["logs", "--timestamps", target.container]); }
  };
}

function probePort(host, port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    socket.once("connect", () => { socket.destroy(); resolve(true); });
    socket.once("error", () => { socket.destroy(); resolve(false); });
  });
}

export function createPostgresRuntime({ connectionString, connectionConfig, target, observedImageDigest, repositoryRoot, pgModule = { Pool }, migrationPurpose = "A1_UPGRADE", authorizationCapability } = {}) {
  const parsed = connectionConfig ? { hostname: connectionConfig.host, port: String(connectionConfig.port), pathname: `/${connectionConfig.database}` } : new URL(connectionString);
  if (parsed.hostname !== target.host || parsed.port !== target.port || parsed.pathname.slice(1) !== target.database) throw new Error("Disposable connection target mismatch");
  if (parsed.hostname !== "127.0.0.1" || parsed.port === "5432" || parsed.port === "55441" || parsed.port === "55482") throw new Error("Protected connection target rejected");
  const pool = new pgModule.Pool(connectionConfig ? { ...connectionConfig, max: 2 } : { connectionString, max: 2 });
  const executor = (phase, afterMigration) => createMigrationExecutor({ authorized: migrationPurpose === "A1_UPGRADE", purpose: migrationPurpose, authorizationCapability, target, observedImageDigest, repositoryRoot, connectionString: connectionString || "[IN_MEMORY_DISPOSABLE_CONNECTION]", serverPort: 5432, phase, pool, afterMigration })();
  const query = (sql, params) => pool.query(sql, params);
  return {
    pool,
    createMigrationExecutor: () => createMigrationExecutor({ authorized: migrationPurpose === "A1_UPGRADE", purpose: migrationPurpose, authorizationCapability, target, observedImageDigest, repositoryRoot, connectionString: connectionString || "[IN_MEMORY_DISPOSABLE_CONNECTION]", serverPort: 5432, phase: "baseline", pool }),
    async createFreshDatabase() {
      let identity;
      let lastError;
      for (let attempt = 0; attempt < 30; attempt += 1) {
        try { identity = await query("SELECT current_database() AS database, current_user AS role, version() AS version, inet_server_port() AS port"); break; }
        catch (error) { lastError = error; await new Promise((resolve) => setTimeout(resolve, 1000)); }
      }
      if (!identity) throw Object.assign(new Error("PostgreSQL readiness timeout"), { cause: lastError });
      if (identity.rows[0]?.database !== target.database || String(identity.rows[0]?.port) !== "5432") throw new Error("Disposable database identity mismatch");
      const tables = await query("SELECT count(*)::int AS count FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.relkind='r' AND n.nspname NOT IN ('pg_catalog','information_schema')");
      if (tables.rows[0]?.count !== 0) throw new Error("Target database is not fresh");
    },
    executeBaseline: () => executor("baseline"),
    executeUpgrade: () => executor("upgrade", async (row) => {
      const number = Number(row.file.slice(0, 3));
      if (number === 38) {
        const client = await pool.connect();
        try { await client.query("BEGIN"); await insertSyntheticFixtures(client, "after038"); await verifyBoundaryFixtures(client, "after038"); await client.query("COMMIT"); }
        catch (error) { try { await client.query("ROLLBACK"); } catch {} throw error; }
        finally { client.release(); }
      }
      if (number === 44) {
        const client = await pool.connect();
        try { await client.query("BEGIN"); await insertSyntheticFixtures(client, "after044"); await verifyBoundaryFixtures(client, "after044"); await client.query("COMMIT"); }
        catch (error) { try { await client.query("ROLLBACK"); } catch {} throw error; }
        finally { client.release(); }
      }
    }),
    async insertBaselineFixtures() {
      const client = await pool.connect();
      try { await client.query("BEGIN"); await insertSyntheticFixtures(client, "baseline"); await client.query("COMMIT"); }
      catch (error) { try { await client.query("ROLLBACK"); } catch {} throw error; }
      finally { client.release(); }
    },
    async insertBoundaryFixtures() { return { status: "VERIFIED", stages: ["after038", "after044"] }; },
    async captureSnapshot(label) { const result = await query("SELECT $1::text AS label, count(*)::int AS tables FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.relkind='r' AND n.nspname='public'", [label]); return result.rows[0]; },
    async compareSnapshots(before, after) { if (!before || !after) throw new Error("Snapshot evidence missing"); return { before, after }; },
    runAssertions: ({ rows }) => runMilestoneAAssertions(pool, { database: target.database, target, manifestCount: rows.length, implementations: SQL_ASSERTION_IMPLEMENTATIONS }),
    async close() { await pool.end(); }
  };
}

export async function runAuthorizedA1({ target, image, repositoryRoot, connectionString, observedImageDigest, secretFile, docker, pgModule } = {}) {
  const dockerRuntime = createDockerRuntime({ target, image, secretFile, docker });
  await dockerRuntime.preflight();
  await dockerRuntime.create();
  const postgresRuntime = createPostgresRuntime({ connectionString, target, observedImageDigest, repositoryRoot, pgModule });
  try {
    const result = await (await import("./phase-3a-upgrade-rehearsal.mjs")).runA1Rehearsal({
      authorized: true,
      target,
      createFreshDatabase: postgresRuntime.createFreshDatabase,
      executeBaseline: async () => postgresRuntime.executeBaseline(),
      insertBaselineFixtures: postgresRuntime.insertBaselineFixtures,
      captureSnapshot: postgresRuntime.captureSnapshot,
      executeUpgrade: async () => postgresRuntime.executeUpgrade(),
      insertBoundaryFixtures: postgresRuntime.insertBoundaryFixtures,
      compareSnapshots: postgresRuntime.compareSnapshots,
      runA1Assertions: postgresRuntime.runAssertions
    });
    const evidenceDir = path.resolve(repositoryRoot, target.evidenceDir);
    await fs.mkdir(evidenceDir, { recursive: true });
    const evidencePath = path.join(evidenceDir, `a1-${new Date().toISOString().replaceAll(/[:.]/g, "-")}.json`);
    await fs.writeFile(evidencePath, JSON.stringify(result, null, 2), { encoding: "utf8", flag: "wx" });
    return { ...result, evidencePath: target.evidenceDir + "/" + path.basename(evidencePath) };
  } finally {
    await postgresRuntime.close();
  }
}
