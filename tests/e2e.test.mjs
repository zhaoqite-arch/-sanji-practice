// End-to-end browser tests for 三基三严刷题 (online site + offline single-file HTML).
// Uses locally installed Microsoft Edge through playwright-core; no browser download needed.
// Usage: node tests/e2e.test.mjs
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { PNG } from 'pngjs';
import jsQR from 'jsqr';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'docs', 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });
const EDGE_CANDIDATES = [
  process.env.EDGE_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const EDGE = EDGE_CANDIDATES.find(p => fs.existsSync(p));
assert.ok(EDGE, 'No Edge/Chrome browser found; set EDGE_PATH');

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = path.join(ROOT, urlPath === '/' ? 'index.html' : urlPath);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

let passed = 0; const failures = [];
async function step(name, fn) {
  try { await fn(); passed++; console.log(`  ok   ${name}`); }
  catch (e) { failures.push({ name, error: e }); console.log(`  FAIL ${name}\n       ${String(e.message).split('\n').slice(0, 3).join('\n       ')}`); }
}

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const tmpDir = fs.mkdtempSync(path.join(ROOT, 'tests', '.tmp-'));

function watch(page) {
  const errors = [], requests = [], failed = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('request', r => requests.push(r.url()));
  page.on('requestfailed', r => failed.push(r.url() + ' ' + (r.failure()?.errorText || '')));
  return { errors, requests, failed };
}
async function newSession(opts = {}) {
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1180, height: 880 }, deviceScaleFactor: 1, acceptDownloads: true });
  const page = await ctx.newPage();
  const logs = watch(page);
  await page.goto(opts.url || BASE, { waitUntil: 'load' });
  if (opts.bank) {
    await page.evaluate((b) => localStorage.setItem('sanjisanyan.qbank.v1', JSON.stringify({ version: 1, bank: b, records: {}, stars: {}, positions: {}, recent: null, exam: null, history: [], large: false, auto: false })), opts.bank);
    await page.reload({ waitUntil: 'load' });
  }
  await page.waitForSelector('.hero');
  return { ctx, page, logs };
}
const state = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('sanjisanyan.qbank.v1')));
const closeModal = async (page) => { await page.click('#overlay .modal-top button[data-do="close"]'); await page.waitForSelector('#overlay .modal', { state: 'detached' }); };
const notice = (page) => page.locator('#notice').innerText();
async function decodeQrFromLocator(page, locator, outFile) {
  const buf = await locator.screenshot({ path: outFile });
  const png = PNG.sync.read(buf);
  const res = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  return res ? res.data : null;
}
async function currentQuestion(page) {
  return page.evaluate(() => {
    const text = document.querySelector('.stem h1').innerText.replace(/^单选题\s*/, '');
    const all = [...window.QUESTION_BANKS.med, ...window.QUESTION_BANKS.tcm];
    const q = all.find(x => x.text === text);
    return q ? { id: q.id, correct: q.correct, n: q.n, bank: q.bank, choices: q.choices.length, explanation: q.explanation || '' } : null;
  });
}
async function answerCurrent(page, letter) { await page.click(`.option[data-id="${letter}"]`); await page.waitForSelector('#feedback'); }
const textOf = async (page, sel) => (await page.locator(sel).first().innerText()).replace(/\s+/g, ' ').trim();

console.log('\n[E2E 1] 首页、资源与切换题库');
await step('首页加载：医师 429 题、5 条速览、无外部请求、无脚本错误', async () => {
  const { ctx, page, logs } = await newSession({ bank: 'med', viewport: { width: 390, height: 844 } });
  try {
    assert.equal(await page.title(), '三基三严刷题');
    assert.equal((await textOf(page, '.bank-line h1')), '医师题库');
    assert.match(await textOf(page, '.stat-line'), /已练 0 \/ 429 题/);
    assert.match(await textOf(page, '.stat-line'), /正确率 —/);
    assert.equal(await page.locator('.index-panel .qrow').count(), 5);
    assert.match(await textOf(page, '.index-panel .qrow >> nth=0'), /001 脓毒性休克早期血流动力学特征/);
    assert.equal(await page.locator('.quick-item').count(), 4);
    assert.match(await textOf(page, '.quick-item >> nth=0'), /随机练习/);
    assert.match(await textOf(page, '.quick-item >> nth=1'), /模拟考试/);
    assert.match(await textOf(page, '.quick-item >> nth=2'), /错题本.*0 题待复习/);
    assert.match(await textOf(page, '.quick-item >> nth=3'), /我的收藏.*已收藏 0 题/);
    const foreign = logs.requests.filter(u => !u.startsWith(BASE) && !u.startsWith('data:'));
    assert.deepEqual(foreign, []);
    assert.deepEqual(logs.errors, []);
    assert.deepEqual(logs.failed, []);
    await page.screenshot({ path: path.join(SHOTS, 'home_med_390.png') });
  } finally { await ctx.close(); }
});
await step('切换题库弹窗：医师 ↔ 中医、中西医、针推（402 题）', async () => {
  const { ctx, page, logs } = await newSession({ bank: 'med', viewport: { width: 390, height: 844 } });
  try {
    await page.click('.hero [data-do="banks"]');
    await page.waitForSelector('#overlay .modal');
    assert.equal(await textOf(page, '#dialog-title'), '切换题库');
    assert.equal(await page.locator('#overlay .bank-choice').count(), 2);
    assert.match(await textOf(page, '#overlay .bank-choice >> nth=0'), /医师题库.*共 429 题/);
    assert.match(await textOf(page, '#overlay .bank-choice >> nth=1'), /中医、中西医、针推题库.*共 402 题/);
    await page.click('#overlay .bank-choice[data-id="tcm"]');
    await page.waitForFunction(() => document.querySelector('.bank-line h1')?.textContent.includes('中医'));
    assert.equal(await textOf(page, '.bank-line h1'), '中医、中西医、针推题库');
    assert.match(await textOf(page, '.stat-line'), /已练 0 \/ 402 题/);
    assert.equal((await state(page)).bank, 'tcm');
    const first = await page.evaluate(() => window.QUESTION_BANKS.tcm[0].text);
    assert.ok((await textOf(page, '.index-panel .qrow >> nth=0')).includes(first));
    assert.deepEqual(logs.errors, []);
    await page.screenshot({ path: path.join(SHOTS, 'home_tcm_390.png') });
  } finally { await ctx.close(); }
});

console.log('\n[E2E 2] 顺序练习、答错/再答、进度持久化');
await step('答错→再答一次→答对；刷新后进度、正确率、继续练习位置保持', async () => {
  const { ctx, page, logs } = await newSession({ bank: 'med' });
  try {
    await page.click('.hero [data-do="start"]');
    await page.waitForSelector('.reader');
    assert.match(await textOf(page, '.read-caption'), /医师/);
    assert.equal(await textOf(page, '.counter'), '1 / 429');
    const q1 = await currentQuestion(page);
    assert.equal(q1.id, 'med1');
    assert.equal(await page.locator('.option').count(), 6);
    await answerCurrent(page, 'A');
    assert.match(await textOf(page, '#feedback .verdict'), /回答错误/);
    assert.equal(await textOf(page, '.option.yes .letter'), 'D');
    assert.equal(await textOf(page, '.option.no .letter'), 'A');
    let s = await state(page);
    assert.deepEqual({ tries: s.records.med1.tries, mistakes: s.records.med1.mistakes, last: s.records.med1.last }, { tries: 1, mistakes: 1, last: 'A' });
    await page.click('[data-do="retry"]');
    await page.waitForSelector('#feedback', { state: 'detached' });
    assert.equal(await page.locator('.option:not([disabled])').count(), 6);
    await answerCurrent(page, 'D');
    assert.match(await textOf(page, '#feedback .verdict'), /回答正确/);
    s = await state(page);
    assert.deepEqual({ tries: s.records.med1.tries, mistakes: s.records.med1.mistakes, last: s.records.med1.last }, { tries: 2, mistakes: 1, last: 'D' });
    await page.click('[data-do="next"]');
    assert.equal(await textOf(page, '.counter'), '2 / 429');
    assert.equal((await currentQuestion(page)).id, 'med2');
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('.hero');
    assert.match(await textOf(page, '.stat-line'), /已练 1 \/ 429 题/);
    assert.match(await textOf(page, '.stat-line'), /正确率 100%/);
    assert.match(await textOf(page, '.hero .primary'), /继续练习/);
    await page.click('.hero [data-do="start"]');
    assert.equal(await textOf(page, '.counter'), '2 / 429');
    assert.deepEqual(logs.errors, []);
  } finally { await ctx.close(); }
});
await step('键盘作答：字母键选择、方向键切题、Esc 返回', async () => {
  const { ctx, page } = await newSession({ bank: 'med' });
  try {
    await page.click('.hero [data-do="start"]');
    await page.keyboard.press('d');
    await page.waitForSelector('#feedback');
    assert.match(await textOf(page, '#feedback .verdict'), /回答正确/);
    await page.keyboard.press('ArrowRight');
    assert.equal(await textOf(page, '.counter'), '2 / 429');
    await page.keyboard.press('ArrowLeft');
    assert.equal(await textOf(page, '.counter'), '1 / 429');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.hero');
    await page.keyboard.press('/');
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'query');
  } finally { await ctx.close(); }
});

console.log('\n[E2E 3] 背题模式不计分');
await step('背题模式直接显示答案、选项不可点、不写入记录；练习/背题切换', async () => {
  const { ctx, page, logs } = await newSession({ bank: 'med' });
  try {
    await page.click('.hero [data-do="study"]');
    await page.waitForSelector('.reader');
    assert.equal(await page.getAttribute('.mode [data-id="study"]', 'aria-pressed'), 'true');
    assert.match(await textOf(page, '#feedback .verdict'), /正确答案/);
    assert.equal(await textOf(page, '#feedback .answer-key'), 'D');
    assert.match(await textOf(page, '.return .wide'), /顺序练习/);
    assert.equal(await page.locator('.option[disabled]').count(), 6);
    await page.click('[data-do="next"]');
    await page.click('[data-do="next"]');
    assert.equal(await textOf(page, '.counter'), '3 / 429');
    let s = await state(page);
    assert.deepEqual(s.records, {});
    assert.equal(s.positions.medStudy, 2);
    assert.equal(await textOf(page, '.read-tools [data-do="star"]'), '收藏');
    // 切到练习模式后可正常作答
    await page.click('.mode [data-id="practice"]');
    await page.waitForSelector('#feedback', { state: 'detached' });
    assert.equal(await page.locator('.option[disabled]').count(), 0);
    const q = await currentQuestion(page);
    await answerCurrent(page, q.correct);
    s = await state(page);
    assert.equal(Object.keys(s.records).length, 1);
    await page.click('.mode [data-id="study"]');
    await page.waitForSelector('#feedback');
    assert.match(await textOf(page, '#feedback .verdict'), /正确答案/);
    await page.click('[data-do="back"]');
    await page.waitForSelector('.hero');
    assert.match(await textOf(page, '.stat-line'), /已练 1 \/ 429 题/);
    assert.deepEqual(logs.errors, []);
  } finally { await ctx.close(); }
});

console.log('\n[E2E 4] 错题本与「重答正确后归档」');
await step('错题进入待复习；重练答对后移入已掌握（归档）', async () => {
  const { ctx, page, logs } = await newSession({ bank: 'med' });
  try {
    await page.click('.hero [data-do="start"]');
    await answerCurrent(page, 'A');               // med1 答错
    await page.click('[data-do="next"]');
    const q2 = await currentQuestion(page);        // med2
    await answerCurrent(page, q2.correct);         // 答对
    await page.click('[data-do="back"]');
    await page.waitForSelector('.hero');
    await page.click('nav.tabs [data-id="wrong"]');
    await page.waitForSelector('.library');
    assert.match(await textOf(page, '.filterbar .chips'), /待复习 1.*已掌握 0.*全部错题 1/);
    assert.match(await textOf(page, '.result-line'), /共 1 题/);
    assert.match(await textOf(page, '.rows .qrow'), /001.*答错/);
    await page.click('[data-do="set-practice"]');
    await page.waitForSelector('.reader');
    assert.equal(await textOf(page, '.counter'), '1 / 1');
    await answerCurrent(page, 'D');
    assert.match(await textOf(page, '#feedback .verdict'), /回答正确/);
    let s = await state(page);
    assert.equal(s.records.med1.last, 'D');
    assert.equal(s.records.med1.mistakes, 1);
    await page.click('[data-do="back"]');
    await page.waitForSelector('.library');
    assert.match(await textOf(page, '.filterbar .chips'), /待复习 0.*已掌握 1.*全部错题 1/);
    await page.click('.filterbar [data-do="filter"][data-id="correct"]');
    assert.match(await textOf(page, '.result-line'), /共 1 题/);
    assert.match(await textOf(page, '.rows .qrow'), /001.*答对/);
    await page.click('.filterbar [data-do="filter"][data-id="wrong"]');
    assert.match(await textOf(page, '#results .empty'), /暂无待复习的错题/);
    assert.deepEqual(logs.errors, []);
  } finally { await ctx.close(); }
});

console.log('\n[E2E 5] 收藏');
await step('列表与答题页收藏/取消收藏，收藏页同步', async () => {
  const { ctx, page } = await newSession({ bank: 'med' });
  try {
    await page.click('.index-panel .qrow >> nth=0 >> .star');
    assert.match(await textOf(page, '.quick-item[data-do="saved"]'), /已收藏 1 题/);
    await page.click('nav.tabs [data-id="saved"]');
    await page.waitForSelector('.library');
    assert.match(await textOf(page, '.result-line'), /共 1 题/);
    assert.match(await textOf(page, '.rows .qrow'), /001/);
    await page.click('.rows .qrow .star');
    assert.match(await textOf(page, '#results .empty'), /还没有收藏题目/);
    await page.click('nav.tabs [data-id="home"]');
    await page.waitForSelector('.hero');
    await page.click('.hero [data-do="start"]');
    await page.click('.read-tools [data-do="star"]');
    assert.equal(await page.getAttribute('.read-tools [data-do="star"]', 'aria-pressed'), 'true');
    assert.match(await textOf(page, '.read-tools [data-do="star"]'), /已收藏/);
    assert.equal(Object.keys((await state(page)).stars).length, 1);
    await page.click('[data-do="back"]');
    await page.waitForSelector('.hero');
    await page.click('nav.tabs [data-id="saved"]');
    await page.waitForSelector('.library');
    assert.match(await textOf(page, '.result-line'), /共 1 题/);
  } finally { await ctx.close(); }
});

console.log('\n[E2E 6] 搜索与筛选');
await step('题干/选项/题号搜索；首页回车进入题库页；清除与空结果', async () => {
  const { ctx, page, logs } = await newSession({ bank: 'med' });
  try {
    await page.fill('#query', '卵巢癌');
    assert.equal(await page.locator('.index-panel .qrow').count(), 1);
    assert.match(await textOf(page, '.index-panel .qrow'), /002 下列哪种肿瘤标志物在卵巢癌诊断中特异性最高/);
    assert.match(await textOf(page, '.search-note'), /找到 1 道题/);
    await page.press('#query', 'Enter');
    await page.waitForSelector('.library');
    assert.match(await textOf(page, '.result-line'), /共 1 题/);
    assert.equal(await page.inputValue('#query'), '卵巢癌');
    await page.click('.collection-control .clear');
    assert.match(await textOf(page, '.result-line'), /共 429 题/);
    await page.fill('#query', 'HE4');
    assert.match(await textOf(page, '.result-line'), /共 1 题/);
    await page.fill('#query', '第12题');
    assert.match(await textOf(page, '.result-line'), /共 1 题/);
    assert.match(await textOf(page, '.rows .qrow .row-id'), /^012$/);
    await page.fill('#query', '不存在的词xyz');
    assert.match(await textOf(page, '#results .empty'), /没有匹配的题目/);
    await page.click('#results .empty [data-do="all-filter"]');
    assert.match(await textOf(page, '.result-line'), /共 429 题/);
    assert.deepEqual(logs.errors, []);
  } finally { await ctx.close(); }
});
await step('题库页：显示答案、中医分类筛选、切换为全部题库', async () => {
  const { ctx, page } = await newSession({ bank: 'tcm' });
  try {
    await page.click('nav.tabs [data-id="library"]');
    await page.waitForSelector('.library');
    assert.match(await textOf(page, '.result-line'), /共 402 题/);
    assert.equal(await page.locator('.categories button').count(), 4);
    await page.click('.categories [data-do="category"][data-id="基本理论"]');
    assert.match(await textOf(page, '.result-line'), /共 134 题/);
    await page.click('.list-actions [data-do="reveal"]');
    assert.equal(await page.locator('.rows .row-answer').count(), 30);
    assert.match(await textOf(page, '.rows .qrow >> nth=0'), /答案 [A-D]/);
    await page.click('.title-line [data-do="banks"]');
    await page.waitForSelector('#overlay .modal');
    assert.equal(await page.locator('#overlay .bank-choice').count(), 3);
    assert.match(await textOf(page, '#overlay .bank-choice >> nth=2'), /全部题库.*共 831 题/);
    await page.click('#overlay .bank-choice[data-id="all"]');
    await page.waitForFunction(() => document.querySelectorAll('.results, #results')[0] && document.querySelector('.title-line .switch')?.textContent.includes('全部题库'));
    assert.match(await textOf(page, '.result-line'), /共 831 题/);
    assert.match(await textOf(page, '.rows .qrow >> nth=0'), /医师/);
    // 分页
    const pages = await page.locator('#page-choose option').count();
    assert.equal(pages, Math.ceil(831 / 30));
    await page.selectOption('#page-choose', '1');
    assert.equal(await textOf(page, '.rows .qrow >> nth=0 >> .row-id'), '031');
  } finally { await ctx.close(); }
});

console.log('\n[E2E 7] 答题卡跳题与随机练习');
await step('答题卡：题号输入跳转 + 点击题号跳转', async () => {
  const { ctx, page } = await newSession({ bank: 'med' });
  try {
    await page.click('.hero [data-do="start"]');
    await page.click('.sheet-link');
    await page.waitForSelector('#overlay .modal.sheet');
    assert.equal(await page.locator('.grid-numbers .num').count(), 429);
    await page.fill('#jump-input', '100');
    await page.click('#jump-form button[type="submit"]');
    await page.waitForSelector('#overlay .modal', { state: 'detached' });
    assert.equal(await textOf(page, '.counter'), '100 / 429');
    const q = await page.evaluate(() => window.QUESTION_BANKS.med[99].text);
    assert.ok((await page.locator('.stem h1').innerText()).includes(q));
    await page.click('.sheet-link');
    await page.waitForSelector('#overlay .modal.sheet');
    await page.click('.grid-numbers .num[data-id="4"]');
    await page.waitForSelector('#overlay .modal', { state: 'detached' });
    assert.equal(await textOf(page, '.counter'), '5 / 429');
    await page.click('.sheet-link');
    await page.waitForSelector('#overlay .modal.sheet');
    assert.equal(await page.getAttribute('.grid-numbers .num[data-id="4"]', 'aria-current'), 'true');
    await closeModal(page);
  } finally { await ctx.close(); }
});
await step('随机练习抽取 20 题并正常计分', async () => {
  const { ctx, page } = await newSession({ bank: 'med' });
  try {
    await page.click('.quick-item[data-do="random"]');
    await page.waitForSelector('.reader');
    assert.match(await textOf(page, '.return .wide'), /随机练习/);
    assert.match(await textOf(page, '.counter'), /1 \/ 20$/);
    const q = await currentQuestion(page);
    assert.ok(q && q.bank === 'med');
    await answerCurrent(page, q.correct);
    assert.match(await textOf(page, '#feedback .verdict'), /回答正确/);
    const s = await state(page);
    assert.equal(Object.keys(s.records).length, 1);
    assert.equal(s.records[q.id].last, q.correct);
    await page.click('[data-do="back"]');
    await page.waitForSelector('.hero');
    assert.match(await textOf(page, '.stat-line'), /已练 1 \/ 429 题/);
  } finally { await ctx.close(); }
});

console.log('\n[E2E 8] 模拟考试（暂退保存、继续、交卷、成绩、回顾、错题重练）');
await step('完整考试流程', async () => {
  const { ctx, page, logs } = await newSession({ bank: 'tcm' });
  try {
    await page.click('.quick-item[data-do="exam"]');
    await page.waitForSelector('#overlay .modal');
    assert.equal(await textOf(page, '#dialog-title'), '模拟考试');
    await page.click('#overlay [data-do="amount"][data-id="10"]');
    await page.click('#overlay [data-do="minutes"][data-id="15"]');
    await page.click('#overlay [data-do="start-exam"]');
    await page.waitForSelector('.reader');
    assert.match(await textOf(page, '.return .wide'), /模拟考试/);
    assert.match(await textOf(page, '#timer'), /^\d{2}:\d{2}$/);
    assert.equal(await textOf(page, '.counter'), '1 / 10');
    let ex = (await state(page)).exam;
    assert.equal(ex.ids.length, 10);
    assert.equal(new Set(ex.ids).size, 10);
    assert.ok(ex.end - ex.start === 15 * 60000);
    await page.click('.option[data-id="A"]');     // 第 1 题选 A（不显示对错）
    assert.equal(await page.locator('#feedback').count(), 0);
    assert.equal(await page.locator('.option.chosen').count(), 1);
    await page.click('.sheet-link');
    await page.waitForSelector('#overlay .modal.sheet');
    assert.match(await textOf(page, '.legend'), /已答 1/);
    await page.fill('#jump-input', '2');
    await page.click('#jump-form button[type="submit"]');
    await page.waitForSelector('#overlay .modal', { state: 'detached' });
    assert.equal(await textOf(page, '.counter'), '2 / 10');
    await page.click('.option[data-id="B"]');
    ex = (await state(page)).exam;
    assert.equal(ex.pos, 1);
    assert.equal(Object.keys(ex.picks).length, 2);
    // 暂退
    await page.click('.read-head [data-do="back"]');
    await page.waitForSelector('#overlay .modal');
    assert.equal(await textOf(page, '#dialog-title'), '暂时退出考试？');
    await page.click('#overlay [data-do="done"]');
    await page.waitForSelector('.hero');
    assert.match(await textOf(page, '.quick-item[data-do="exam"]'), /继续未交卷的考试/);
    // 继续
    await page.click('.quick-item[data-do="exam"]');
    await page.waitForSelector('#overlay .modal');
    assert.match(await textOf(page, '#dialog-title'), /有一场考试尚未交卷/);
    await page.click('#overlay [data-do="resume"]');
    await page.waitForSelector('.reader');
    assert.equal(await textOf(page, '.counter'), '2 / 10');
    assert.equal(await textOf(page, '.option.chosen .letter'), 'B');
    // 交卷
    await page.click('.read-tools [data-do="submit"]');
    await page.waitForSelector('#overlay .modal');
    assert.equal(await textOf(page, '#dialog-title'), '确认交卷？');
    await page.click('#overlay [data-do="finish-exam"]');
    await page.waitForSelector('.summary');
    const st1 = await state(page);
    assert.equal(st1.exam, null);
    assert.equal(st1.history.length, 1);
    const entry = st1.history[0];
    const calc = await page.evaluate((ex) => {
      const all = [...window.QUESTION_BANKS.med, ...window.QUESTION_BANKS.tcm];
      const map = Object.fromEntries(all.map(q => [q.id, q.correct]));
      const right = ex.ids.filter(id => ex.picks[id] === map[id]).length;
      const blank = ex.ids.filter(id => !ex.picks[id]).length;
      return { right, wrong: ex.ids.length - right - blank, blank, score: Math.round(right * 100 / ex.ids.length) };
    }, entry);
    assert.equal(await textOf(page, '.score b'), String(calc.score));
    assert.match(await textOf(page, '.score-totals'), new RegExp(`共 10 题.*答对 ${calc.right}.*答错 ${calc.wrong}.*未答 ${calc.blank}`));
    assert.equal(await page.locator('.mini-sheet .num').count(), 10);
    // 练习记录（考试）
    await page.click('.summary [data-do="history"]');
    await page.waitForSelector('.logbar');
    assert.equal(await page.locator('.rows .qrow').count(), 1);
    assert.match(await textOf(page, '.rows .qrow'), new RegExp(`${calc.score} 分`));
    await page.click('.rows .qrow .row-open');
    await page.waitForSelector('.summary');
    // 试卷回顾
    await page.click('.summary [data-do="review"]');
    await page.waitForSelector('.reader');
    assert.match(await textOf(page, '.read-head'), /试卷回顾/);
    assert.equal(await textOf(page, '.counter'), '1 / 10');
    assert.equal(await page.locator('.option[disabled]').count(), await page.locator('.option').count());
    const firstId = entry.ids[0];
    const firstCorrect = await page.evaluate((id) => [...window.QUESTION_BANKS.med, ...window.QUESTION_BANKS.tcm].find(q => q.id === id).correct, firstId);
    const expV = !entry.picks[firstId] ? '未作答' : entry.picks[firstId] === firstCorrect ? '回答正确' : '回答错误';
    assert.match(await textOf(page, '#feedback .verdict'), new RegExp(expV));
    await page.click('.read-head [data-do="back"]');
    await page.waitForSelector('.summary');
    // 重练错题与未答题
    const notRight = 10 - calc.right;
    assert.ok(notRight > 0);
    await page.click('.summary [data-do="exam-wrong"]');
    await page.waitForSelector('.reader');
    assert.match(await textOf(page, '.return .wide'), /错题与未答题/);
    assert.match(await textOf(page, '.counter'), new RegExp(`^1 / ${notRight}$`));
    assert.equal(await page.locator('.read-tools [data-do="submit"]').count(), 0);
    await answerCurrent(page, (await currentQuestion(page)).correct);
    assert.match(await textOf(page, '#feedback .verdict'), /回答正确/);
    assert.deepEqual(logs.errors, []);
  } finally { await ctx.close(); }
});
await step('不限时考试与到时自动交卷（核心层已测超时计分；此处验证“不限时”与倒计时显示）', async () => {
  const { ctx, page } = await newSession({ bank: 'med' });
  try {
    await page.click('.quick-item[data-do="exam"]');
    await page.waitForSelector('#overlay .modal');
    await page.click('#overlay [data-do="amount"][data-id="10"]');
    await page.click('#overlay [data-do="minutes"][data-id="0"]');
    await page.click('#overlay [data-do="start-exam"]');
    await page.waitForSelector('.reader');
    assert.equal(await textOf(page, '#timer'), '不限时');
    assert.equal((await state(page)).exam.end, 0);
    // 模拟 1 秒限时考试：把 end 改到过去，触发 tick 自动交卷
    const pastEnd = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('sanjisanyan.qbank.v1')); s.exam.end = Date.now() - 10; localStorage.setItem('sanjisanyan.qbank.v1', JSON.stringify(s)); return s.exam.end; });
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelector('#notice')?.textContent.includes('已自动交卷'), null, { timeout: 5000 });
    await page.waitForSelector('.hero');
    const st2 = await state(page);
    assert.equal(st2.exam, null);
    assert.equal(st2.history.length, 1);
    assert.equal(st2.history[0].finish, pastEnd);
    // 进入「练习记录 → 模拟考试」可查看该场成绩（10 题全部未答）
    await page.click('.tools [data-do="history"]');
    await page.waitForSelector('.logbar');
    await page.click('.logbar [data-do="log"][data-id="exam"]');
    await page.click('.rows .qrow .row-open');
    await page.waitForSelector('.summary');
    assert.match(await textOf(page, '.score-totals'), /共 10 题.*未答 10/);
    assert.equal(await textOf(page, '.score b'), '0');
  } finally { await ctx.close(); }
});

console.log('\n[E2E 9] 设置、字号/自动下一题、JSON 导出与导入');
await step('设置：大号字体、答对自动下一题', async () => {
  const { ctx, page } = await newSession({ bank: 'med' });
  try {
    await page.click('.tools [data-do="settings"]');
    await page.waitForSelector('#overlay .modal.settings');
    const settingsText = await textOf(page, '#overlay .modal');
    assert.match(settingsText, /共 831 题/);
    assert.match(settingsText, /待核对/);
    assert.match(settingsText, /背题不计分，错题重答正确后移入「已掌握」/);
    await page.click('#overlay [data-do="setting"][data-id="large"]');
    await page.click('#overlay [data-do="setting"][data-id="auto"]');
    assert.equal(await page.getAttribute('#overlay [data-do="setting"][data-id="large"]', 'aria-checked'), 'true');
    await closeModal(page);
    await page.click('.hero [data-do="start"]');
    assert.equal(await page.locator('.reader.large').count(), 1);
    await page.click('.font-tool');
    assert.equal(await page.locator('.reader.large').count(), 0);
    await page.click('.font-tool');
    assert.equal(await page.locator('.reader.large').count(), 1);
    const q = await currentQuestion(page);      // med1
    await answerCurrent(page, q.correct);
    await page.waitForFunction(() => document.querySelector('.counter')?.textContent.replace(/\s+/g, ' ').trim() === '2 / 429', null, { timeout: 4000 });
    await page.click('.read-head [data-do="back"]');
    await page.waitForSelector('.hero');
  } finally { await ctx.close(); }
});
await step('导出备份 JSON → 清空 → 导入恢复 → 非法备份被拒绝', async () => {
  const { ctx, page, logs } = await newSession({ bank: 'med' });
  try {
    // 造一些进度：med1 错→对，med2 对，收藏 med2，大字体+自动
    await page.click('.hero [data-do="start"]');
    await answerCurrent(page, 'A'); await page.click('[data-do="retry"]'); await answerCurrent(page, 'D');
    await page.click('[data-do="next"]');
    const q2 = await currentQuestion(page); await answerCurrent(page, q2.correct === 'A' ? 'B' : 'A'); // med2 故意答错
    await page.click('[data-do="back"]');
    await page.waitForSelector('.hero');
    assert.match(await textOf(page, '.stat-line'), /正确率 50%/);
    await page.click('.index-panel .qrow >> nth=1 >> .star');
    await page.click('.tools [data-do="settings"]');
    await page.click('#overlay [data-do="setting"][data-id="large"]');
    await page.click('#overlay [data-do="setting"][data-id="auto"]');
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#overlay [data-do="export"]')]);
    assert.match(download.suggestedFilename(), /^三基三严练习记录-\d{4}-\d{2}-\d{2}\.json$/);
    const exportPath = path.join(tmpDir, 'backup-valid.json');
    await download.saveAs(exportPath);
    const exported = JSON.parse(fs.readFileSync(exportPath, 'utf8'));
    assert.equal(exported.version, 1);
    assert.equal(Object.keys(exported.records).length, 2);
    assert.equal(exported.stars.med2 > 0, true);
    assert.equal(exported.large, true); assert.equal(exported.auto, true);
    // 清空
    await page.click('#overlay [data-do="reset"]');
    await page.waitForSelector('#overlay .modal');
    assert.match(await textOf(page, '#dialog-title'), /清空本机记录/);
    await page.click('#overlay [data-do="erase"]');
    await page.waitForSelector('.hero');
    assert.match(await notice(page), /本机记录已清空/);
    assert.match(await textOf(page, '.stat-line'), /已练 0 \/ 429 题/);
    assert.deepEqual((await state(page)).records, {});
    // 非法备份
    const badPath = path.join(tmpDir, 'backup-bad.json');
    fs.writeFileSync(badPath, JSON.stringify({ hello: 'world' }));
    await page.setInputFiles('#restore-file', badPath);
    await page.waitForFunction(() => document.querySelector('#notice').textContent.includes('无法识别备份'));
    assert.match(await notice(page), /无法识别备份/);
    assert.equal(await page.locator('#overlay .modal').count(), 0);
    // 合法备份导入
    await page.setInputFiles('#restore-file', exportPath);
    await page.waitForSelector('#overlay .modal');
    assert.equal(await textOf(page, '#dialog-title'), '确认恢复备份？');
    assert.match(await page.locator('#overlay .modal-body').innerText(), /2 道已练题目、1 道收藏/);
    await page.click('#overlay [data-do="replace"]');
    await page.waitForSelector('.hero');
    assert.match(await notice(page), /已导入备份/);
    assert.match(await textOf(page, '.stat-line'), /已练 2 \/ 429 题/);
    assert.match(await textOf(page, '.stat-line'), /正确率 50%/);
    const restored = await state(page);
    assert.deepEqual(restored.records, exported.records);
    assert.deepEqual(restored.stars, exported.stars);
    assert.equal(restored.large, true); assert.equal(restored.auto, true);
    assert.deepEqual(logs.errors, []);
  } finally { await ctx.close(); }
});

console.log('\n[E2E 10] 待核对醒目标注（tcm267 / tcm402）');
await step('列表提示条与“待核对”标签；作答前不剧透、作答后显示完整说明；原文与原答案保留', async () => {
  const { ctx, page, logs } = await newSession({ bank: 'tcm', viewport: { width: 390, height: 844 } });
  try {
    await page.click('nav.tabs [data-id="library"]');
    await page.waitForSelector('.library');
    const note = await textOf(page, '.catalog-note');
    assert.match(note, /2 道原题存在答案或解析疑点/);
    assert.match(note, /待核对/);
    assert.match(note, /按原样保留/);
    // 搜索 267
    await page.fill('#query', '267');
    assert.equal(await page.locator('.rows .qrow').count(), 1);
    assert.equal(await textOf(page, '.rows .review-tag'), '待核对');
    await page.screenshot({ path: path.join(SHOTS, 'library_tcm267_tag_390.png') });
    await page.click('.rows .row-open');
    await page.waitForSelector('.reader');
    assert.equal(await textOf(page, '.counter'), '1 / 1');
    // 作答前：简短提示，不暴露答案字母
    let alertText = await page.locator('.review-alert').innerText();
    assert.equal(await page.locator('.review-alert.brief').count(), 1);
    assert.match(alertText, /原题待核对：答案字母与解析不一致/);
    assert.match(alertText, /并不存在选项 F/);
    assert.ok(!/原答案标注为 B/.test(alertText));
    assert.equal(await page.locator('#feedback').count(), 0);
    await page.screenshot({ path: path.join(SHOTS, 'review_267_before_390.png') });
    // 作答（选原答案 B）后：完整说明
    await answerCurrent(page, 'B');
    alertText = await page.locator('.review-alert').innerText();
    assert.equal(await page.locator('.review-alert.brief').count(), 0);
    assert.match(alertText, /原答案标注为 B（腹泻）/);
    assert.match(alertText, /并不存在选项 F/);
    assert.match(alertText, /原题号 267、原答案 B 及原解析均按原文保留/);
    assert.match(await textOf(page, '#feedback .verdict'), /回答正确/);
    assert.equal(await textOf(page, '.answer-key'), 'B');
    assert.equal(await textOf(page, '.explain p'), '胃失和降，胃气上逆则见呃逆、嗳气、呕吐；气滞中焦则见脘腹胀满、食欲不振。胃气不降也可致便秘，但腹泻多与脾虚湿盛或肠道传导失常相关。题干问“不出现”，故选F（腹泻更常见于脾气不升或肠道湿热等）。');
    await page.screenshot({ path: path.join(SHOTS, 'review_267_after_390.png'), fullPage: true });
    // 返回 → 搜 402
    await page.click('.read-head [data-do="back"]');
    await page.waitForSelector('.library');
    await page.fill('#query', '402');
    await page.click('.rows .row-open');
    await page.waitForSelector('.reader');
    alertText = await page.locator('.review-alert').innerText();
    assert.equal(await page.locator('.review-alert.brief').count(), 1);
    assert.match(alertText, /原题待核对：解析提到的证型不在选项中/);
    assert.match(alertText, /血热妄行/);
    assert.ok(!/原答案标注为 C/.test(alertText));
    await page.screenshot({ path: path.join(SHOTS, 'review_402_before_390.png') });
    await answerCurrent(page, 'A');             // 故意答错
    alertText = await page.locator('.review-alert').innerText();
    assert.match(alertText, /原答案标注为 C（气不摄血）/);
    assert.match(alertText, /血热妄行/);
    assert.match(alertText, /气血两虚、气滞血瘀、气不摄血、气随血脱/);
    assert.match(await textOf(page, '#feedback .verdict'), /回答错误/);
    assert.equal(await textOf(page, '.answer-key'), 'C');
    assert.equal(await textOf(page, '.option.yes .letter'), 'C');
    assert.equal(await textOf(page, '.option.no .letter'), 'A');
    assert.equal(await textOf(page, '.explain p'), '血热妄行属血分证，非气血同病特有证型。');
    await page.screenshot({ path: path.join(SHOTS, 'review_402_after_390.png'), fullPage: true });
    const s = await state(page);
    assert.equal(s.records.tcm267.last, 'B');
    assert.equal(s.records.tcm402.last, 'A');
    await page.click('.read-head [data-do="back"]');
    await page.waitForSelector('.library');
    // 医师题库不显示提示条
    await page.click('.title-line [data-do="banks"]');
    await page.waitForSelector('#overlay .modal');
    await page.click('#overlay .bank-choice[data-id="med"]');
    await page.waitForFunction(() => document.querySelector('.title-line .switch')?.textContent.includes('医师'));
    assert.equal(await page.locator('.catalog-note').count(), 0);
    assert.deepEqual(logs.errors, []);
  } finally { await ctx.close(); }
});
await step('考试中只显示简短待核对提示（不泄露答案），交卷回顾显示完整说明', async () => {
  const { ctx, page } = await newSession({ bank: 'tcm' });
  // 把考试固定包含 tcm267
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('sanjisanyan.qbank.v1'));
    s.exam = { bank: 'tcm', ids: ['tcm267'], picks: { tcm267: 'B' }, pos: 0, start: Date.now(), end: 0 };
    localStorage.setItem('sanjisanyan.qbank.v1', JSON.stringify(s));
  });
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('.hero');
  try {
    await page.click('.quick-item[data-do="exam"]');
    await page.waitForSelector('#overlay .modal');
    await page.click('#overlay [data-do="resume"]');
    await page.waitForSelector('.reader');
    const alertText = await page.locator('.review-alert').innerText();
    assert.equal(await page.locator('.review-alert.brief').count(), 1);
    assert.match(alertText, /答案字母与解析不一致/);
    assert.ok(!/原答案标注为 B/.test(alertText));
    assert.ok(!/原答案 B/.test(alertText));
    await page.click('.read-tools [data-do="submit"]');
    await page.waitForSelector('#overlay .modal');
    await page.click('#overlay [data-do="finish-exam"]');
    await page.waitForSelector('.summary');
    assert.equal(await textOf(page, '.score b'), '100');
    await page.click('.summary [data-do="review"]');
    await page.waitForSelector('.reader');
    const full = await page.locator('.review-alert').innerText();
    assert.match(full, /原答案标注为 B（腹泻）/);
    assert.match(full, /原题号 267、原答案 B/);
  } finally { await ctx.close(); }
});

console.log('\n[E2E 11] 窄屏布局回归（280–1280px × 两题库）');
await step('首页插图与切换题库按钮/标题/统计/进度/操作按钮无重叠、无横向滚动', async () => {
  const widths = [280, 300, 320, 340, 360, 375, 390, 414, 480, 560, 561, 600, 640, 700, 740, 741, 768, 800, 900, 920, 921, 1024, 1280];
  const ctx = await browser.newContext({ viewport: { width: 390, height: 820 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const logs = watch(page);
  await page.goto(BASE, { waitUntil: 'load' });
  await page.evaluate(() => localStorage.setItem('sanjisanyan.qbank.v1', JSON.stringify({ version: 1, bank: 'med', records: {}, stars: {}, positions: {}, recent: null, exam: null, history: [], large: false, auto: false })));
  try {
    for (const bank of ['med', 'tcm']) {
      await page.evaluate((b) => { const s = JSON.parse(localStorage.getItem('sanjisanyan.qbank.v1')); s.bank = b; localStorage.setItem('sanjisanyan.qbank.v1', JSON.stringify(s)); }, bank);
      for (const w of widths) {
        await page.setViewportSize({ width: w, height: 820 });
        await page.reload({ waitUntil: 'load' });
        await page.waitForSelector('.hero');
        const m = await page.evaluate(() => {
          const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
          const inter = (a, b) => a && b ? Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t)) : 0;
          const art = r('.hero-art'), h1 = r('.bank-line h1'), sw = r('.bank-line .switch'), st = r('.stat-line'), pr = r('.hero .progress'), ac = r('.hero .actions'), hero = r('.hero');
          const brand = r('.brand'), tabs = r('.tabs'), tools = r('.tools');
          const inlineNav = getComputedStyle(document.querySelector('.tabs')).position !== 'fixed';
          return {
            overlaps: { h1: inter(art, h1), sw: inter(art, sw), st: inter(art, st), pr: inter(art, pr), ac: inter(art, ac), swH1: inter(sw, h1) },
            artInside: art.l >= hero.l - 0.5 && art.r <= hero.r + 0.5 && art.t >= hero.t - 0.5 && art.b <= hero.b + 0.5,
            headOk: inlineNav ? (brand.r <= tabs.l + 0.5 && tabs.r <= tools.l + 0.5) : (brand.r <= tools.l + 0.5),
            heroH: hero.h,
            docW: document.documentElement.scrollWidth, cliW: document.documentElement.clientWidth,
          };
        });
        const bad = Object.entries(m.overlaps).filter(([, v]) => v > 0.5);
        assert.ok(m.artInside, `${bank}@${w}: 插图超出 hero 边界`);
        assert.ok(m.headOk, `${bank}@${w}: 顶栏重叠`);
        assert.ok(m.docW <= m.cliW, `${bank}@${w}: 横向滚动 ${m.docW}>${m.cliW}`);
        assert.ok(m.heroH >= 180, `${bank}@${w}: hero 高度异常 ${m.heroH}`);
        assert.deepEqual(bad, [], `${bank}@${w}: 重叠 ${JSON.stringify(bad)}`);
        if ((bank === 'med' && w === 360) || (bank === 'tcm' && (w === 360 || w === 320))) {
          await page.screenshot({ path: path.join(SHOTS, `home_${bank}_${w}.png`) });
        }
      }
    }
    assert.deepEqual(logs.errors, []);
  } finally { await ctx.close(); }
});
await step('题库页 / 待核对答题页 / 考试结果页在 320px 下无横向滚动，标注在视口内', async () => {
  const { ctx, page, logs } = await newSession({ bank: 'tcm', viewport: { width: 320, height: 720 } });
  try {
    await page.click('nav.tabs [data-id="library"]');
    await page.waitForSelector('.library');
    let dims = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    assert.ok(dims.sw <= dims.cw, `题库页横向滚动 ${dims.sw}>${dims.cw}`);
    await page.screenshot({ path: path.join(SHOTS, 'library_tcm_320.png') });
    await page.fill('#query', '267');
    await page.click('.rows .row-open');
    await page.waitForSelector('.reader');
    assert.equal(await page.locator('.review-alert.brief').count(), 1);
    await page.screenshot({ path: path.join(SHOTS, 'review_267_brief_320.png'), fullPage: true });
    await answerCurrent(page, 'B');
    dims = await page.evaluate(() => {
      const a = document.querySelector('.review-alert').getBoundingClientRect();
      return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, l: a.left, r: a.right, w: innerWidth, h: a.height };
    });
    assert.ok(dims.sw <= dims.cw, `答题页横向滚动 ${dims.sw}>${dims.cw}`);
    assert.ok(dims.l >= 0 && dims.r <= dims.w + 0.5, `待核对提示超出视口 ${dims.l}-${dims.r}/${dims.w}`);
    assert.ok(dims.h > 60);
    await page.screenshot({ path: path.join(SHOTS, 'review_267_full_320.png'), fullPage: true });
    assert.deepEqual(logs.errors, []);
  } finally { await ctx.close(); }
});

console.log('\n[E2E 12] 扫码刷题弹窗与二维码解码');
await step('在线页面弹窗二维码可解码且等于当前网址', async () => {
  const { ctx, page, logs } = await newSession({ bank: 'med', viewport: { width: 390, height: 844 } });
  try {
    await page.click('.tools [data-do="qr"]');
    await page.waitForSelector('#overlay .modal.share');
    await page.waitForFunction(() => { const i = document.querySelector('.qr-code'); return i && i.complete && i.naturalWidth > 0; });
    assert.equal(await page.inputValue('#public-link'), BASE);
    assert.match(await textOf(page, '.share-center'), /扫描或长按识别二维码，无需注册/);
    assert.equal(await page.getAttribute('.share-center a[download]', 'download'), '三基三严刷题二维码.png');
    const decoded = await decodeQrFromLocator(page, page.locator('.qr-code'), path.join(SHOTS, 'qr_modal_390.png'));
    assert.equal(decoded, BASE);
    assert.deepEqual(logs.errors, []);
  } finally { await ctx.close(); }
});

console.log('\n[E2E 13] 离线单文件 HTML（file:// 直接打开）');
await step('复制到新目录改名后 file:// 打开：零网络请求、功能可用、数据可保存、二维码指向发布地址', async () => {
  const offlineSrc = path.join(ROOT, 'offline', 'sanji-sanyan-offline.html');
  assert.ok(fs.existsSync(offlineSrc), 'offline html missing');
  const html = fs.readFileSync(offlineSrc, 'utf8');
  assert.ok(!/<script[^>]+src=/.test(html), '离线版不应含外链脚本');
  assert.ok(!/<link[^>]+rel=["']stylesheet/.test(html), '离线版不应含外链样式');
  const urlMatch = html.match(/window\.QUIZ_PUBLIC_URL=("(?:[^"\\]|\\.)*")/);
  assert.ok(urlMatch, '离线版缺少 QUIZ_PUBLIC_URL');
  const publishedUrl = JSON.parse(urlMatch[1]);
  const copyDir = path.join(tmpDir, '复制到别处');
  fs.mkdirSync(copyDir, { recursive: true });
  const copyFile = path.join(copyDir, '离线-三基三严.html');
  fs.copyFileSync(offlineSrc, copyFile);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, offline: true });
  const page = await ctx.newPage();
  const logs = watch(page);
  try {
    await page.goto(pathToFileURL(copyFile).href, { waitUntil: 'load' });
    await page.waitForSelector('.hero');
    assert.equal(await textOf(page, '.bank-line h1'), '医师题库');
    assert.match(await textOf(page, '.stat-line'), /已练 0 \/ 429 题/);
    assert.ok(!/题库未加载成功/.test(await page.locator('#app').innerText()));
    // 无任何网络请求（离线上下文，只有 file:// 文档与 data: 图片）
    assert.deepEqual(logs.requests.filter(u => u.startsWith('http')), []);
    assert.deepEqual(logs.errors, []);
    assert.equal(await page.locator('.warning').count(), 0, 'file:// 下应能使用 localStorage');
    // 切换题库 → 搜索 267 → 作答 → 待核对完整说明
    await page.click('.hero [data-do="banks"]');
    await page.waitForSelector('#overlay .modal');
    await page.click('#overlay .bank-choice[data-id="tcm"]');
    await page.waitForFunction(() => document.querySelector('.bank-line h1')?.textContent.includes('中医'));
    assert.match(await textOf(page, '.stat-line'), /已练 0 \/ 402 题/);
    await page.screenshot({ path: path.join(SHOTS, 'offline_home_390.png') });
    await page.fill('#query', '267');
    await page.click('.index-panel .rows .row-open');
    await page.waitForSelector('.reader');
    assert.equal(await page.locator('.review-alert.brief').count(), 1);
    await answerCurrent(page, 'B');
    assert.match(await page.locator('.review-alert').innerText(), /原答案标注为 B（腹泻）/);
    assert.match(await page.locator('.explain p').innerText(), /故选F/);
    await page.screenshot({ path: path.join(SHOTS, 'offline_review_267_390.png'), fullPage: true });
    // 刷新后进度仍在
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('.hero');
    assert.match(await textOf(page, '.bank-line h1'), /中医/);
    assert.match(await textOf(page, '.stat-line'), /已练 1 \/ 402 题/);
    // 离线版扫码弹窗：二维码内容指向已发布地址
    await page.click('.tools [data-do="qr"]');
    await page.waitForSelector('#overlay .modal.share');
    await page.waitForFunction(() => { const i = document.querySelector('.qr-code'); return i && i.complete && i.naturalWidth > 0; });
    const pub = await page.inputValue('#public-link');
    assert.equal(pub, publishedUrl);
    const decoded = await decodeQrFromLocator(page, page.locator('.qr-code'), path.join(SHOTS, 'offline_qr_modal.png'));
    assert.equal(decoded, pub);
    await closeModal(page);
    // 离线版模拟考试可用
    await page.click('nav.tabs [data-id="home"]');
    await page.waitForSelector('.hero');
    await page.click('.quick-item[data-do="exam"]');
    await page.waitForSelector('#overlay .modal');
    await page.click('#overlay [data-do="amount"][data-id="10"]');
    await page.click('#overlay [data-do="start-exam"]');
    await page.waitForSelector('.reader');
    assert.equal(await textOf(page, '.counter'), '1 / 10');
    await page.click('.option[data-do="pick"] >> nth=0');
    await page.click('.read-tools [data-do="submit"]');
    await page.waitForSelector('#overlay .modal');
    await page.click('#overlay [data-do="finish-exam"]');
    await page.waitForSelector('.summary');
    assert.match(await textOf(page, '.score-totals'), /共 10 题/);
    assert.deepEqual(logs.errors, []);
    assert.deepEqual(logs.requests.filter(u => u.startsWith('http')), []);
  } finally { await ctx.close(); }
});

await browser.close();
server.close();
fs.rmSync(tmpDir, { recursive: true, force: true });
console.log(`\n==== e2e.test.mjs: ${passed} passed, ${failures.length} failed ====`);
if (failures.length) { for (const f of failures) console.log('FAILED:', f.name, '\n', f.error?.stack || f.error); process.exit(1); }
