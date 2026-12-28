import pg from 'pg';
import { readdir, readFile } from 'node:fs/promises';

export const pool = process.env.DATABASE_URL ? new pg.Pool({ connectionString: process.env.DATABASE_URL }) : null;
pool?.on('error', e => console.error(e.message));

export async function migrate() {
  if (!pool) return console.log('No DATABASE_URL: saving is off');
  const c = await pool.connect();
  try {
    await c.query('begin');
    await c.query('select pg_advisory_xact_lock(727)');
    await c.query('create table if not exists migrations (name text primary key)');
    for (const f of (await readdir('migrations')).sort()) {
      if ((await c.query('select 1 from migrations where name=$1', [f])).rowCount) continue;
      await c.query(await readFile(`migrations/${f}`, 'utf8'));
      await c.query('insert into migrations values ($1)', [f]);
    }
    await c.query('commit');
  } catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
}
