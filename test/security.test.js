// Repository hygiene: no real secrets, no cross-project (CLEAN SOCIAL / SoCleanSocial) credentials,
// no inline scripts (CSP), no innerHTML in client code, and the starter package's honesty rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKIP = new Set(['.git', 'node_modules']);
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}
const files = walk(ROOT).filter(f => !/\.(webp|png|jpg|jpeg|gif|ico|zip)$/i.test(f));
const read = f => fs.readFileSync(f, 'utf8');

const SECRET_PATTERNS = [
  ['Supabase project URL', /https:\/\/[a-z0-9]{20}\.supabase\.co/],
  ['Supabase publishable key', /sb_publishable_[A-Za-z0-9_-]{10,}/],
  ['Supabase secret key', /sb_secret_[A-Za-z0-9_-]{10,}/],
  ['JWT (e.g. anon/service_role key)', /eyJhbGciOi[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/],
  ['Stripe live secret', /sk_live_[A-Za-z0-9]{10,}/],
  ['Stripe live restricted', /rk_live_[A-Za-z0-9]{10,}/],
  ['Stripe webhook secret', /whsec_[A-Za-z0-9]{16,}/],
  ['Shopify access token', /shpat_[A-Fa-f0-9]{20,}/],
  ['GitHub token', /gh[pousr]_[A-Za-z0-9]{30,}/],
  ['OpenAI key', /sk-(proj-)?[A-Za-z0-9]{32,}/],
  ['AWS access key', /AKIA[0-9A-Z]{16}/],
  ['Private key block', /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/],
];

test('no real secrets or cross-project credentials anywhere in the repository', () => {
  const hits = [];
  for (const f of files) {
    const text = read(f);
    for (const [name, re] of SECRET_PATTERNS) if (re.test(text)) hits.push(`${path.relative(ROOT, f)}: ${name}`);
  }
  assert.deepEqual(hits, []);
});

test('SmokeSesh code never references the CLEAN SOCIAL project ref or SoCleanSocial credentials', () => {
  const self = fileURLToPath(import.meta.url);
  const code = files.filter(f => /\.(js|mjs|ts|tsx|sql|json|html)$/.test(f) && f !== self && !f.includes(`${path.sep}recovered${path.sep}`));
  for (const f of code) {
    const text = read(f);
    assert.ok(!/tjufp[a-z0-9]{3,}/.test(text), `${f} references the CLEAN SOCIAL project ref`);
    assert.ok(!/SOCLEANSOCIAL_|CLEAN_SOCIAL_SUPABASE/.test(text), `${f} references SoCleanSocial env vars`);
  }
});

test('recovered sources keep credentials redacted', () => {
  for (const f of files.filter(f => f.includes(`${path.sep}recovered${path.sep}framer${path.sep}`) && /\.tsx?$/.test(f))) {
    const text = read(f);
    if (/supabase/i.test(text) && /createClient|SUPABASE_URL/.test(text)) assert.ok(/__REDACTED_CLEAN_SOCIAL_/.test(text) || !/supabase\.co/.test(text), f);
  }
});

test('.env files are ignored and only .env.example may be committed', () => {
  const gi = read(path.join(ROOT, '.gitignore'));
  assert.match(gi, /^\.env$/m);
  assert.ok(!files.some(f => /(^|\/)\.env(\.local|\.production)?$/.test(f)));
});

test('web pages have no inline scripts, inline handlers or inline styles (CSP-compatible); client avoids innerHTML', () => {
  for (const f of files.filter(f => f.startsWith(path.join(ROOT, 'web')) && f.endsWith('.html'))) {
    const html = read(f);
    assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/i.test(html), `${f} has an inline <script>`);
    assert.ok(!/\son[a-z]+\s*=/i.test(html), `${f} has an inline event handler`);
    assert.ok(!/\sstyle\s*=/i.test(html), `${f} has an inline style attribute`);
    assert.ok(!/<style/i.test(html), `${f} has a <style> block`);
  }
  for (const f of files.filter(f => f.startsWith(path.join(ROOT, 'web')) && f.endsWith('.js'))) {
    assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(/.test(read(f)), `${f} uses an unsafe DOM API`);
  }
});

test('public copy makes no fake-user, live-streaming, verified-creator or prohibited-promotion claims', () => {
  const pages = files.filter(f => f.startsWith(path.join(ROOT, 'web')) && f.endsWith('.html')).map(read).join('\n');
  assert.ok(!/\bverified (account|creator)/i.test(pages));
  assert.ok(!/\b(\d[\d,]*\+?\s+(members|users|creators|viewers)\s+(online|watching|joined))/i.test(pages), 'no unbacked member counts');
  assert.ok(!/\b(live now|streaming now|watch live)\b/i.test(pages));
  assert.ok(!/\b(cannabis|weed|420|21\+|vape|nicotine shop|casino|sportsbook|bet now)\b/i.test(pages));
  assert.match(pages, /test mode/i);
});
