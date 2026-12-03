// Runs supabase/migrations against a throwaway local PostgreSQL 16 cluster with a Supabase-style
// auth.uid() shim and checks row-level security as owner, member, non-member, anon and service role.
// Skips (with a reason) when PostgreSQL binaries are not installed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PG = process.env.PG_BIN || '/usr/lib/postgresql/16/bin';
const available = fs.existsSync(path.join(PG, 'initdb'));

test('database RLS: private rooms, invitations, block/report, moderation, rate limits and billing isolation', { skip: !available && 'PostgreSQL 16 not installed', timeout: 60_000 }, () => {
  const asRoot = process.getuid?.() === 0;
  const run = (bin, args, opts = {}) => execFileSync(asRoot ? 'runuser' : path.join(PG, bin), asRoot ? ['-u', 'postgres', '--', path.join(PG, bin), ...args] : args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'smokesesh-pg-'));
  const work = path.join(dir, 'sql');
  fs.mkdirSync(work);
  for (const [name, src] of [['00.sql', 'test/rls/00_supabase_shim.sql'], ['01.sql', 'supabase/migrations/0001_smokesesh_core.sql'], ['10.sql', 'test/rls/10_checks.sql']]) {
    fs.copyFileSync(path.join(ROOT, src), path.join(work, name));
  }
  if (asRoot) execFileSync('chown', ['-R', 'postgres', dir]);
  const data = path.join(dir, 'data');
  const port = String(55000 + Math.floor(Math.random() * 5000));
  run('initdb', ['-D', data, '-U', 'postgres', '--auth=trust', '-E', 'UTF8', '--no-locale']);
  run('pg_ctl', ['-D', data, '-o', `-k ${dir} -p ${port} -c listen_addresses=`, '-w', '-l', path.join(dir, 'log'), 'start']);
  try {
    const psql = file => run('psql', ['-h', dir, '-p', port, '-U', 'postgres', '-d', 'postgres', '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-At', '-f', path.join(work, file)]);
    psql('00.sql');
    psql('01.sql');
    let out;
    try { out = psql('10.sql'); } catch (e) { assert.fail(`RLS checks failed:\n${e.stderr || e.message}`); }
    const m = out.match(/RLS_CHECKS_PASSED (\d+)/);
    assert.ok(m, out);
    assert.ok(Number(m[1]) >= 40, `expected at least 40 checks, got ${m[1]}`);
    console.log(`# ${m[1]} RLS checks passed on PostgreSQL ${run('postgres', ['--version']).trim()}`);
  } finally {
    run('pg_ctl', ['-D', data, '-m', 'immediate', 'stop']);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
