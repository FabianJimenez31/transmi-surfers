import { chromium } from 'playwright'; import fs from 'node:fs';
export const URL0 = process.env.URL0 ?? 'http://localhost:5179/'; export const OUT = 'tools/out/play'; fs.mkdirSync(OUT, { recursive: true });
export async function open({ size = [1280, 720], touch = false, tag = 'x', query = '', storage = null, quality = 'alta' } = {}) {
  const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
  const ctx = await b.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 }); const p = await ctx.newPage(); const errs = [];
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) { const t = m.text().replace(/\s+/g, ' '); const i = t.indexOf('ERROR:'); errs.push(`${m.type()}: ${i > 0 ? t.slice(i, i + 500) : t.slice(0, 400)}`); } }); p.on('pageerror', (e) => errs.push(`EXC: ${(e.stack ?? String(e)).slice(0, 700)}`)); p.on('requestfailed', (r) => errs.push(`red: ${r.url().slice(0, 120)}`));
  await p.addInitScript(([s, q]) => { if (s) localStorage.setItem('transmi-surfers', s); void q; }, [storage, quality]); const t0 = Date.now(); await p.goto(`${URL0}?piloto=1${query ? `&${query}` : ''}`); await p.waitForFunction(() => window.__TS || document.body.innerText.includes('No pudimos'), null, { timeout: 60000 }); const load = Date.now() - t0;
  return { b, p, errs, load, shot: (n) => p.screenshot({ path: `${OUT}/${tag}-${n}.png` }), uniq: () => [...new Set(errs)] };
}
