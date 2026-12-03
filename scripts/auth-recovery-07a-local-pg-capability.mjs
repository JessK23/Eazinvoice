import { Pool } from "pg";
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
try {
  const result = await pool.query(`select current_database() as database,
    current_user as role,
    (select rolsuper from pg_roles where rolname=current_user) as rolsuper,
    (select rolcreatedb from pg_roles where rolname=current_user) as rolcreatedb,
    has_database_privilege(current_user, 'eazinvoice', 'CONNECT') as original_connect,
    (select count(*)::int from pg_database) as database_count`);
  console.log(JSON.stringify(result.rows[0]));
} finally { await pool.end(); }
