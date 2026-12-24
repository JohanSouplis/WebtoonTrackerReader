// node run.mjs <dist> <pages.json> <out.json>   env: HEADFUL=1, CHROME=path, FIXTURE_PORT=port, GAP=ms
import fs from 'node:fs';
import { relaySink, testCopy, launch, popup, sleep } from './lib.mjs';
const [dist, pagesFile, outFile] = process.argv.slice(2);
const pages = JSON.parse(fs.readFileSync(pagesFile, 'utf8'));
const { HEADFUL, CHROME, FIXTURE_PORT, GAP = '400' } = process.env;
const relay = await relaySink();
const ext = testCopy(dist, relay.port);
const b = await launch(ext, { headless: !HEADFUL, executablePath: CHROME, args: FIXTURE_PORT ? ['--no-proxy-server', '--ignore-certificate-errors', `MAP *:443 127.0.0.1:${FIXTURE_PORT}`] : [] });
const res = { pages: [], phases: {} }; const t0 = Date.now();
const log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', ...a);
try {
  await sleep(1500);
  const ui = b.ctx.pages().find((p) => p.url().includes(b.id)) ?? (await popup(b, b.errors));
  ui.on('pageerror', (e) => b.errors.push('ui: ' + e.message));
  ui.on('console', (m) => m.type() === 'error' && b.errors.push('ui console: ' + m.text()));
  // nothing may be recorded before consent
  const pre = await b.ctx.newPage(); await pre.goto(pages[0].url, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
  await sleep(8000); await pre.close();
  res.phases.beforeConsent = Object.keys(await b.store()); log('before consent keys', res.phases.beforeConsent);
  await ui.getByRole('button', { name: 'Agree and start tracking' }).click(); await sleep(1500);
  const visit = async (p) => {
    const tab = await b.ctx.newPage(); const r = { url: p.url, want: p.titles[0] + ' #' + p.chapters.join('/') };
    try { const resp = await tab.goto(p.url, { waitUntil: 'domcontentloaded', timeout: 30000 }); r.status = resp?.status(); await sleep(9000); r.title = await tab.title(); r.finalUrl = tab.url(); }
    catch (e) { r.error = e.message.split('\n')[0]; }
    await tab.close().catch(() => {}); res.pages.push(r);
  };
  const jobs = []; let running = 0;
  for (const p of pages) { while (running >= 25) await sleep(50); running++; jobs.push(visit(p).finally(() => running--)); await sleep(+GAP); }
  await Promise.all(jobs); await sleep(1500); log('visited', pages.length);
  let s = await b.store();
  res.scans = s.scans ?? []; res.pending = s['series-suggestions']?.pending ?? [];
  const norm = (t) => t.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '');
  for (const r of res.pages) { const p = pages.find((x) => x.url === r.url);
    const all = [...res.scans, ...res.pending];
    const hit = all.find((x) => x.url === r.finalUrl || x.url === r.url) ?? all.find((x) => p.titles.some((t) => norm(t) === norm(x.title)));
    r.got = hit ? `${hit.title} #${hit.chapter}` : null;
    r.ok = !!hit && p.titles.some((t) => norm(t) === norm(hit.title)) && p.chapters.includes(Number(hit.chapter)); }
  log('ok', res.pages.filter((r) => r.ok).length, '/', res.pages.length, 'scans', res.scans.length, 'pending', res.pending.length);
  // follow everything and check for new chapters
  await b.set({ scans: res.scans.map((x) => ({ ...x, isFavorite: true })) });
  await b.sw.evaluate(() => chrome.alarms.create('check-new-chapters', { when: Date.now() + 500 }));
  for (let i = 0; i < 90; i++) { await sleep(2000); s = await b.store(); const w = Object.keys(s).filter((k) => k.startsWith('watch:')).length; if (w >= res.scans.length) break; }
  await sleep(1500); s = await b.store();
  res.watches = Object.fromEntries(Object.entries(s).filter(([k]) => k.startsWith('watch:')));
  res.hosts = Object.fromEntries(Object.entries(s).filter(([k]) => k.startsWith('host')));
  res.badge = await b.sw.evaluate(() => chrome.action.getBadgeText({}));
  res.notifications = await b.sw.evaluate(() => chrome.notifications.getAll());
  const kinds = {}; for (const w of Object.values(res.watches)) kinds[w.kind] = (kinds[w.kind] ?? 0) + 1;
  log('watches', kinds, 'badge', res.badge, 'notifications', res.notifications);
  res.covers = Object.entries(s).filter(([k]) => k.startsWith('cover:')).map(([k, v]) => [k, v.kind, v.from]);
  log('covers found', res.covers.filter((c) => c[1] === 'found').length, 'missing', res.covers.filter((c) => c[1] === 'missing').length);
  // library screen
  await ui.goto(`chrome-extension://${b.id}/index.html`); await sleep(2500);
  await ui.screenshot({ path: outFile.replace(/json$/, 'png'), fullPage: true });
  res.library = await ui.locator('body').ariaSnapshot();
  // rebuild from browser history only
  await b.sw.evaluate(() => chrome.storage.local.remove(['scans', 'series-suggestions', 'history-import', 'tracking-consent']));
  await sleep(500); await ui.goto(`chrome-extension://${b.id}/index.html`);
  await ui.getByRole('button', { name: 'Agree and start tracking' }).click(); await sleep(5000);
  s = await b.store(); res.fromHistory = s.scans ?? []; log('from history alone', res.fromHistory.length, 'pending', s['series-suggestions']?.pending.length);
} finally {
  res.relay = relay.got; res.errors = b.errors; log('relay messages held back', relay.got.length, 'errors', b.errors.length, [...new Set(b.errors)].slice(0, 15));
  fs.writeFileSync(outFile, JSON.stringify(res, null, 1));
  await b.ctx.close(); relay.close();
}
