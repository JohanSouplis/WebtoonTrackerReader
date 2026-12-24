import { createRequire } from 'node:module';
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import os from 'node:os';
const require = createRequire(import.meta.url);
export const { chromium } = require('playwright-core');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const now = () => Date.now();
export async function relaySink() {
  const got = [];
  const s = http.createServer((q, r) => { let b = ''; q.on('data', (c) => (b += c)); q.on('end', () => { if (q.method === 'POST') got.push({ url: q.url, body: b }); r.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }); r.end(); }); });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  return { got, port: s.address().port, close: () => s.close() };
}
export function testCopy(dist, relayPort, { notifications = true } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ext-'));
  fs.cpSync(dist, dir, { recursive: true });
  let n = 0;
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.js'))) {
    const p = path.join(dir, f); const t = fs.readFileSync(p, 'utf8');
    const u = t.replaceAll('https://scan-tracker-relay.vercel.app', `http://127.0.0.1:${relayPort}`);
    if (u !== t) { n++; fs.writeFileSync(p, u); }
  }
  if (n < 2) throw new Error('relay not patched');
  if (notifications) {
    const p = path.join(dir, 'manifest.json'); const m = JSON.parse(fs.readFileSync(p, 'utf8'));
    m.permissions.push('notifications'); delete m.optional_permissions; fs.writeFileSync(p, JSON.stringify(m));
  }
  return dir;
}
export async function launch(ext, { args = [], headless = true, profile, executablePath } = {}) {
  profile ??= fs.mkdtempSync(path.join(os.tmpdir(), 'prof-'));
  const ctx = await chromium.launchPersistentContext(profile, {
    headless: false, executablePath, viewport: { width: 1100, height: 800 },
    args: [...(headless ? ['--headless=new'] : []), `--disable-extensions-except=${ext}`, `--load-extension=${ext}`,
      '--host-resolver-rules=MAP scan-tracker-relay.vercel.app 0.0.0.0' + args.filter((a) => a.startsWith('MAP')).map((a) => ', ' + a).join(''),
      ...args.filter((a) => !a.startsWith('MAP'))],
  });
  const sw = ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent('serviceworker', { timeout: 20000 }));
  const errors = [];
  sw.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push('sw: ' + m.text()); });
  const id = new URL(sw.url()).host;
  return { ctx, sw, id, profile, errors,
    store: (k) => sw.evaluate((k) => chrome.storage.local.get(k ?? null), k),
    set: (o) => sw.evaluate((o) => chrome.storage.local.set(o), o) };
}
export const popup = async (b, errs) => { const p = await b.ctx.newPage(); p.on('pageerror', (e) => errs.push('popup: ' + e.message)); p.on('console', (m) => m.type() === 'error' && errs.push('popup console: ' + m.text())); await p.goto(`chrome-extension://${b.id}/index.html`); return p; };
