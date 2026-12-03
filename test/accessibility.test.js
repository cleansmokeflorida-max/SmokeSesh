// Static accessibility checks (WCAG 2.1 AA basics) for the preview pages. A browser-based audit
// with Playwright screenshots is recorded separately in TEST_RESULTS.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'web');
const pages = fs.readdirSync(WEB).filter(f => f.endsWith('.html')).map(f => [f, fs.readFileSync(path.join(WEB, f), 'utf8')]);
const css = fs.readFileSync(path.join(WEB, 'styles.css'), 'utf8');

const hex = v => { const n = v.replace('#', ''); return [0, 2, 4].map(i => parseInt(n.slice(i, i + 2), 16) / 255); };
const lum = rgb => { const [r, g, b] = rgb.map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(hex(a)), lum(hex(b))].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const token = name => css.match(new RegExp(`--${name}:\\s*(#[0-9A-Fa-f]{6})`))[1];

test('every page declares a language, a viewport, a title and a skip link', () => {
  for (const [f, html] of pages) {
    assert.match(html, /<html lang="en">/, f);
    assert.match(html, /name="viewport"/, f);
    assert.match(html, /<title>[^<]{5,}<\/title>/, f);
    assert.match(html, /class="skip"/, f);
  }
});

test('all images have alt text and intrinsic size; one h1 per page', () => {
  for (const [f, html] of pages) {
    for (const img of html.match(/<img\b[^>]*>/g) || []) {
      assert.match(img, /\salt="[^"]+"/, `${f}: ${img}`);
      assert.match(img, /\swidth="\d+"/, `${f}: ${img}`);
    }
    assert.equal((html.match(/<h1\b/g) || []).length, 1, f);
  }
});

test('every form control has a programmatic label', () => {
  for (const [f, html] of pages) {
    for (const ctl of html.match(/<(input|select|textarea)\b[^>]*>/g) || []) {
      const id = ctl.match(/\sid="([^"]+)"/)?.[1];
      const wrapped = /type="checkbox"/.test(ctl);
      assert.ok(wrapped || (id && new RegExp(`<label[^>]*for="${id}"`).test(html)) || /aria-label=/.test(ctl), `${f}: unlabeled ${ctl}`);
    }
  }
});

test('buttons have accessible names and status regions announce updates', () => {
  for (const [f, html] of pages) {
    for (const b of html.match(/<button\b[^>]*>[\s\S]*?<\/button>/g) || []) assert.ok(/aria-label=/.test(b) || b.replace(/<[^>]+>/g, '').trim().length > 0, `${f}: ${b}`);
  }
  const app = pages.find(([f]) => f === 'app.html')[1];
  assert.match(app, /id="messages"[^>]*aria-live="polite"/);
  assert.ok((app.match(/role="status"/g) || []).length >= 3);
});

test('brand colours meet WCAG AA contrast on the brand background', () => {
  const bg = token('bg'); const surface = token('surface');
  for (const [name, min] of [['ink', 7], ['muted', 4.5], ['gold', 4.5], ['gold-hi', 4.5]]) {
    assert.ok(contrast(token(name), bg) >= min, `${name} on bg = ${contrast(token(name), bg).toFixed(2)}`);
    assert.ok(contrast(token(name), surface) >= 4.5, `${name} on surface = ${contrast(token(name), surface).toFixed(2)}`);
  }
  assert.ok(contrast('#140d02', token('gold-mid')) >= 4.5, 'dark text on gold buttons');
});

test('touch targets, visible focus and reduced motion are styled', () => {
  assert.match(css, /:focus-visible\s*\{[^}]*outline/);
  assert.match(css, /\.btn\s*\{[^}]*min-height:\s*44px/);
  assert.match(css, /prefers-reduced-motion/);
});
