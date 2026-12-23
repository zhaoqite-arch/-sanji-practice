// Live verification against the deployed GitHub Pages site (not part of `npm test`).
// Usage: node tests/live.test.mjs [url]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { PNG } from 'pngjs';
import jsQR from 'jsqr';
import { QRCodeReader, RGBLuminanceSource, BinaryBitmap, HybridBinarizer, DecodeHintType } from '@zxing/library';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIVE = (process.argv[2] || 'https://zhaoqite-arch.github.io/-sanji-practice/').replace(/\/?$/, '/');
const SHOTS = path.join(ROOT, 'docs', 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });
const EDGE = [process.env.EDGE_PATH, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean).find(p => fs.existsSync(p));
assert.ok(EDGE, 'No Edge/Chrome browser found; set EDGE_PATH');

let passed = 0; const failures = [];
async function step(name, fn) {
  try { await fn(); passed++; console.log(`  ok   ${name}`); }
  catch (e) { failures.push({ name, error: e }); console.log(`  FAIL ${name}\n       ${String(e.message).split('\n').slice(0, 4).join('\n       ')}`); }
}
function decodeQrBuffer(buf) {
  const png = PNG.sync.read(buf);
  const js = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  const gray = new Uint8ClampedArray(png.width * png.height);
  for (let i = 0; i < gray.length; i++) { const o = i * 4; gray[i] = Math.round((png.data[o] + 2 * png.data[o + 1] + png.data[o + 2]) / 4); }
  let zx = null;
  try {
    zx = new QRCodeReader().decode(new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(gray, png.width, png.height))), new Map([[DecodeHintType.TRY_HARDER, true]])).getText();
  } catch {}
  return { js: js ? js.data : null, zx, width: png.width, height: png.height };
}
const fetchOk = async (u) => { const r = await fetch(u, { redirect: 'follow' }); return { r, buf: Buffer.from(await r.arrayBuffer()) }; };
const textOf = async (page, sel) => (await page.locator(sel).first().innerText()).replace(/\s+/g, ' ').trim();
const watch = (page) => {
  const errors = [], requests = [], failed = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('request', r => requests.push(r.url()));
  page.on('requestfailed', r => failed.push(r.url()));
  return { errors, requests, failed };
};

console.log(`\n===== LIVE ${LIVE} =====`);
console.log('\n[LIVE 1] 部署产物 HTTP 可访问性与二维码双解码');
await step('首页 / 离线单文件 / 二维码 PNG / 校验 JSON 均 200，且二维码解码等于线上地址', async () => {
  const index = await fetchOk(LIVE + '?t=' + Date.now());
  assert.equal(index.r.status, 200);
  assert.match(index.buf.toString('utf8'), /<title>三基三严刷题<\/title>/);
  assert.ok(!/cdn-cgi|__CF|challenge-platform/.test(index.buf.toString('utf8')), '首页不应含注入脚本');
  const offline = await fetchOk(LIVE + 'offline/sanji-sanyan-offline.html?t=' + Date.now());
  assert.equal(offline.r.status, 200);
  assert.ok(offline.buf.length > 650000);
  const qr = await fetchOk(LIVE + 'qr/sanji-sanyan-qr.png?t=' + Date.now());
  assert.equal(qr.r.status, 200);
  assert.equal(qr.r.headers.get('content-type'), 'image/png');
  const dec = decodeQrBuffer(qr.buf);
  assert.equal(dec.width, 1080); assert.equal(dec.height, 1080);
  assert.equal(dec.js, LIVE, 'jsQR 解码结果应等于线上地址');
  assert.equal(dec.zx, LIVE, 'ZXing 解码结果应等于线上地址');
  const vj = await fetchOk(LIVE + 'qr/sanji-sanyan-qr.verification.json?t=' + Date.now());
  const v = JSON.parse(vj.buf.toString('utf8'));
  assert.equal(v.url, LIVE);
  assert.equal(v.decoders.jsQR.ok, true); assert.equal(v.decoders.zxing.ok, true);
  console.log(`       index=${index.buf.length}B offline=${offline.buf.length}B qr=${qr.buf.length}B(${dec.width}x${dec.height})`);
});

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sanji-live-'));
try {
  console.log('\n[LIVE 2] 线上页面功能抽检（390×844）');
  await step('打开首页：标题、医师 429 题、无脚本错误、无第三方请求', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage(); const logs = watch(page);
    try {
      await page.goto(LIVE + '?t=' + Date.now(), { waitUntil: 'load', timeout: 60000 });
      await page.waitForSelector('.hero', { timeout: 30000 });
      assert.equal(await page.title(), '三基三严刷题');
      assert.equal(await textOf(page, '.bank-line h1'), '医师题库');
      assert.match(await textOf(page, '.stat-line'), /已练 0 \/ 429 题/);
      const origin = new URL(LIVE).origin;
      const foreign = logs.requests.filter(u => !u.startsWith(origin + '/') && !u.startsWith('data:') && !u.startsWith('blob:'));
      assert.deepEqual(foreign, [], '线上页面不应请求第三方资源');
      assert.deepEqual(logs.errors, []);
      assert.deepEqual(logs.failed, []);
      await page.screenshot({ path: path.join(SHOTS, 'live_home_med_390.png') });
    } finally { await ctx.close(); }
  });
  await step('切换到中医题库（402 题）→ 搜索 267 → 待核对简要提示 → 作答后完整说明，原文保留', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage(); const logs = watch(page);
    try {
      await page.goto(LIVE + '?t=' + Date.now(), { waitUntil: 'load', timeout: 60000 });
      await page.waitForSelector('.hero', { timeout: 30000 });
      await page.click('.hero [data-do="banks"]');
      await page.waitForSelector('#overlay .modal');
      await page.click('#overlay .bank-choice[data-id="tcm"]');
      await page.waitForFunction(() => document.querySelector('.bank-line h1')?.textContent.includes('中医'));
      assert.match(await textOf(page, '.stat-line'), /已练 0 \/ 402 题/);
      await page.fill('#query', '267');
      await page.click('.index-panel .rows .row-open');
      await page.waitForSelector('.reader');
      assert.ok((await page.locator('.reader').innerText()).includes('待核对'));
      assert.equal(await page.locator('.review-alert.brief').count(), 1);
      await page.click('.option[data-id="B"]');
      await page.waitForSelector('#feedback');
      assert.match(await page.locator('.review-alert').innerText(), /原答案标注为 B（腹泻）/);
      assert.match(await page.locator('.explain p').innerText(), /故选F/);
      assert.deepEqual(logs.errors, []);
      await page.screenshot({ path: path.join(SHOTS, 'live_review_267_390.png'), fullPage: true });
    } finally { await ctx.close(); }
  });
  await step('线上页面扫码弹窗二维码可解码且等于线上地址', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, acceptDownloads: true });
    const page = await ctx.newPage(); const logs = watch(page);
    try {
      await page.goto(LIVE + '?t=' + Date.now(), { waitUntil: 'load', timeout: 60000 });
      await page.waitForSelector('.hero', { timeout: 30000 });
      await page.click('.tools [data-do="qr"]');
      await page.waitForSelector('#overlay .modal.share');
      await page.waitForFunction(() => { const i = document.querySelector('.qr-code'); return i && i.complete && i.naturalWidth > 0; });
      assert.equal(await page.inputValue('#public-link'), LIVE);
      const buf = await page.locator('.qr-code').screenshot({ path: path.join(SHOTS, 'live_qr_modal_390.png') });
      const dec = decodeQrBuffer(buf);
      assert.equal(dec.js, LIVE);
      assert.equal(dec.zx, LIVE);
      assert.deepEqual(logs.errors, []);
    } finally { await ctx.close(); }
  });

  console.log('\n[LIVE 3] 线上页面窄屏布局回归');
  await step('320–1280px × 两题库：插图不越界、不重叠、无横向滚动', async () => {
    const widths = [320, 360, 390, 480, 560, 640, 740, 768, 1280];
    const ctx = await browser.newContext({ viewport: { width: 390, height: 820 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage(); const logs = watch(page);
    await page.goto(LIVE + '?t=' + Date.now(), { waitUntil: 'load', timeout: 60000 });
    await page.waitForSelector('.hero', { timeout: 30000 });
    try {
      for (const bank of ['med', 'tcm']) {
        await page.evaluate((b) => localStorage.setItem('sanjisanyan.qbank.v1', JSON.stringify({ version: 1, bank: b, records: {}, stars: {}, positions: {}, recent: null, exam: null, history: [], large: false, auto: false })), bank);
        for (const w of widths) {
          await page.setViewportSize({ width: w, height: 820 });
          await page.reload({ waitUntil: 'load', timeout: 60000 });
          await page.waitForSelector('.hero', { timeout: 30000 });
          const m = await page.evaluate(() => {
            const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
            const inter = (a, b) => a && b ? Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t)) : 0;
            const art = r('.hero-art'), h1 = r('.bank-line h1'), sw = r('.bank-line .switch'), st = r('.stat-line'), pr = r('.hero .progress'), ac = r('.hero .actions'), hero = r('.hero');
            return {
              overlaps: { h1: inter(art, h1), sw: inter(art, sw), st: inter(art, st), pr: inter(art, pr), ac: inter(art, ac), swH1: inter(sw, h1) },
              artInside: art.l >= hero.l - 0.5 && art.r <= hero.r + 0.5 && art.t >= hero.t - 0.5 && art.b <= hero.b + 0.5,
              docW: document.documentElement.scrollWidth, cliW: document.documentElement.clientWidth,
            };
          });
          const bad = Object.entries(m.overlaps).filter(([, v]) => v > 0.5);
          assert.ok(m.artInside, `${bank}@${w}: 插图超出 hero 边界`);
          assert.ok(m.docW <= m.cliW, `${bank}@${w}: 横向滚动 ${m.docW}>${m.cliW}`);
          assert.deepEqual(bad, [], `${bank}@${w}: 重叠 ${JSON.stringify(bad)}`);
        }
      }
      assert.deepEqual(logs.errors, []);
    } finally { await ctx.close(); }
  });

  console.log('\n[LIVE 4] 线上离线单文件（下载后 file:// 断网打开）');
  await step('从线上地址下载离线单文件、改名复制到别处，断网上下文打开：零网络请求、功能可用、进度可保存、二维码指向线上地址', async () => {
    const { r, buf } = await fetchOk(LIVE + 'offline/sanji-sanyan-offline.html?t=' + Date.now());
    assert.equal(r.status, 200);
    const dir = path.join(tmpDir, '手机下载'); fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, '三基三严离线版.html'); fs.writeFileSync(file, buf);
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, offline: true });
    const page = await ctx.newPage(); const logs = watch(page);
    try {
      await page.goto(pathToFileURL(file).href, { waitUntil: 'load' });
      await page.waitForSelector('.hero');
      assert.equal(await textOf(page, '.bank-line h1'), '医师题库');
      assert.match(await textOf(page, '.stat-line'), /已练 0 \/ 429 题/);
      assert.deepEqual(logs.requests.filter(u => u.startsWith('http')), []);
      assert.deepEqual(logs.errors, []);
      await page.click('.quick-item[data-do="random"]');
      await page.waitForSelector('.reader');
      await page.click('.option[data-id="A"]');
      await page.waitForSelector('#feedback');
      await page.reload({ waitUntil: 'load' });
      await page.waitForSelector('.hero');
      assert.match(await textOf(page, '.stat-line'), /已练 1 \/ 429 题/);
      await page.click('.tools [data-do="qr"]');
      await page.waitForSelector('#overlay .modal.share');
      assert.equal(await page.inputValue('#public-link'), LIVE);
      const dec = decodeQrBuffer(await page.locator('.qr-code').screenshot({ path: path.join(SHOTS, 'live_offline_qr_modal.png') }));
      assert.equal(dec.js, LIVE);
      assert.deepEqual(logs.errors, []);
      assert.deepEqual(logs.requests.filter(u => u.startsWith('http')), []);
      await page.screenshot({ path: path.join(SHOTS, 'live_offline_home_390.png') });
    } finally { await ctx.close(); }
  });
} finally {
  await browser.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
console.log(`\n==== live.test.mjs: ${passed} passed, ${failures.length} failed ====`);
if (failures.length) { for (const f of failures) console.log('FAILED:', f.name, '\n', f.error?.stack || f.error); process.exit(1); }
