// Core rule / data-integrity tests for 三基三严刷题 (runs in plain Node, no browser needed).
// Usage: node tests/core.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
globalThis.window = globalThis;
vm.runInThisContext(fs.readFileSync(path.join(root, 'questions.js'), 'utf8'), { filename: 'questions.js' });
vm.runInThisContext(fs.readFileSync(path.join(root, 'core.js'), 'utf8'), { filename: 'core.js' });
const Q = globalThis.QUESTION_BANKS;
const Core = globalThis.QuizCore;
const { get, list, clean, status, mark, stats, query, shuffle, nextIndex, newExam, grade, submit, sanitize, valid, names } = Core;

let passed = 0;
const failures = [];
function test(name, fn) {
  try { fn(); passed++; console.log(`  ok   ${name}`); }
  catch (e) { failures.push({ name, error: e }); console.log(`  FAIL ${name}\n       ${String(e.message).split('\n')[0]}`); }
}

const sortObj = (v) => Array.isArray(v) ? v.map(sortObj)
  : (v && typeof v === 'object') ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sortObj(v[k])])) : v;
const stripped = (bank) => Q[bank].map(({ review, ...rest }) => rest);
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

console.log('\n[1] 题库数据完整性（831 题，题号 / 原答案 / 原解析逐字段保留）');
test('医师 429 题 + 中医类 402 题 = 831 题', () => {
  assert.equal(Q.med.length, 429);
  assert.equal(Q.tcm.length, 402);
  assert.equal(Core.all.length, 831);
  assert.equal(list('all').length, 831);
  assert.equal(list('med').length, 429);
  assert.equal(list('tcm').length, 402);
});
test('题号连续且唯一，id 全局唯一', () => {
  for (const b of ['med', 'tcm']) {
    assert.deepEqual(Q[b].map(q => q.n), Array.from({ length: Q[b].length }, (_, i) => i + 1));
    assert.equal(new Set(Q[b].map(q => q.id)).size, Q[b].length);
    Q[b].forEach(q => { assert.equal(q.bank, b); assert.equal(q.id, b + q.n); });
  }
  assert.equal(new Set(Core.all.map(q => q.id)).size, 831);
});
test('每题都有题干、选项、合法答案（4 或 6 个选项）', () => {
  for (const q of Core.all) {
    assert.ok(q.text && q.text.trim().length > 0);
    assert.ok([4, 6].includes(q.choices.length));
    assert.ok(q.choices.every(c => typeof c === 'string' && c.trim().length > 0));
    assert.ok(valid(q, q.correct), `${q.id} correct=${q.correct}`);
  }
});
test('原题库内容与原始网页逐字段一致（去掉新增 review 字段后的规范哈希）', () => {
  assert.equal(sha256(JSON.stringify(sortObj(stripped('med')))), '51780f20d30499c1d103959d323be64e13dc12bd21d45501881c966f1e10e328');
  assert.equal(sha256(JSON.stringify(sortObj(stripped('tcm')))), '839c2282374830f2b132dafee9248b87a2ea746c9e99f39fa98f6cf985a04343');
});
test('仅有 tcm267、tcm402 带 review 标注，其余 829 题无 review 字段', () => {
  const flagged = Core.all.filter(q => q.review);
  assert.deepEqual(flagged.map(q => q.id), ['tcm267', 'tcm402']);
  assert.equal(Core.all.filter(q => !q.review).length, 829);
});
test('tcm267 原文保留：原答案 B，原解析含“故选F”且不含选项 F', () => {
  const q = get('tcm267');
  assert.equal(q.n, 267);
  assert.equal(q.correct, 'B');
  assert.equal(q.choices.length, 4);
  assert.deepEqual(q.choices, ['呃逆嗳气', '腹泻', '食欲不振', '脘腹胀满']);
  assert.ok(q.explanation.includes('故选F（腹泻更常见于脾气不升或肠道湿热等）'));
  assert.equal(q.explanation, '胃失和降，胃气上逆则见呃逆、嗳气、呕吐；气滞中焦则见脘腹胀满、食欲不振。胃气不降也可致便秘，但腹泻多与脾虚湿盛或肠道传导失常相关。题干问“不出现”，故选F（腹泻更常见于脾气不升或肠道湿热等）。');
  assert.ok(q.review && q.review.title.includes('待核对') && q.review.note.includes('不存在选项 F'));
});
test('tcm402 原文保留：原答案 C，原解析提到“血热妄行”但选项中没有', () => {
  const q = get('tcm402');
  assert.equal(q.n, 402);
  assert.equal(q.correct, 'C');
  assert.equal(q.choices.length, 4);
  assert.deepEqual(q.choices, ['气血两虚', '气滞血瘀', '气不摄血', '气随血脱']);
  assert.equal(q.explanation, '血热妄行属血分证，非气血同病特有证型。');
  assert.ok(!q.choices.join('').includes('血热妄行'));
  assert.ok(q.review && q.review.title.includes('待核对') && q.review.note.includes('血热妄行'));
});
test('中医类 402 题均带分类与原题解析；医师题保持原样（无解析字段）', () => {
  Q.tcm.forEach(q => {
    assert.ok(['基本技能', '基本理论', '基础知识'].includes(q.category), q.id);
    assert.ok(q.explanation && q.explanation.length > 0, q.id);
  });
  Q.med.forEach(q => { assert.ok(!('explanation' in q)); assert.ok(!('category' in q)); });
});
test('答案分布保留原样（医师含 A–F，中医类仅 A–D）', () => {
  const dist = (bank) => Q[bank].reduce((a, q) => (a[q.correct] = (a[q.correct] || 0) + 1, a), {});
  assert.deepEqual(dist('med'), { A: 69, B: 119, C: 115, D: 69, E: 38, F: 19 });
  assert.deepEqual(dist('tcm'), { A: 153, B: 90, C: 81, D: 78 });
});

console.log('\n[2] 状态、作答与错题归档');
const fresh = () => clean();
test('clean() 初始状态结构', () => {
  assert.deepEqual(fresh(), { version: 1, bank: 'med', records: {}, stars: {}, positions: {}, recent: null, exam: null, history: [], large: false, auto: false });
});
test('valid() 只接受该题实际存在的选项字母', () => {
  const q4 = get('med1'); // 6 个选项
  assert.ok(valid(q4, 'A') && valid(q4, 'F'));
  assert.ok(!valid(q4, 'G') && !valid(q4, 'a') && !valid(q4, '') && !valid(q4, null));
  const q4t = get('tcm1'); // 4 个选项
  assert.ok(valid(q4t, 'D') && !valid(q4t, 'E'));
});
test('答对：tries+1，status=correct，不计错题', () => {
  const s = fresh();
  assert.equal(mark(s, 'med1', 'D', 1000), true);
  assert.equal(status(s, 'med1'), 'correct');
  assert.deepEqual(s.records.med1, { tries: 1, mistakes: 0, last: 'D', time: 1000 });
});
test('答错：记录 mistakes、missedChoice、missedAt，status=wrong', () => {
  const s = fresh();
  mark(s, 'med1', 'A', 1000);
  assert.equal(status(s, 'med1'), 'wrong');
  assert.equal(s.records.med1.mistakes, 1);
  assert.equal(s.records.med1.missedChoice, 'A');
  assert.equal(s.records.med1.missedAt, 1000);
  assert.equal(s.records.med1.tries, 1);
});
test('错题重答正确后归档：status=correct，保留历史错误次数，移出待复习', () => {
  const s = fresh();
  mark(s, 'med1', 'A', 1000);
  mark(s, 'med1', 'D', 2000);
  assert.equal(status(s, 'med1'), 'correct');
  assert.equal(s.records.med1.tries, 2);
  assert.equal(s.records.med1.mistakes, 1);
  assert.equal(s.records.med1.last, 'D');
  assert.equal(s.records.med1.time, 2000);
  // 待复习（错题本 wrong 页 + filter=wrong）不再包含
  assert.equal(query(s, { page: 'wrong', bank: 'med', filter: 'wrong' }).length, 0);
  // 已掌握（filter=correct）包含
  const archived = query(s, { page: 'wrong', bank: 'med', filter: 'correct' });
  assert.deepEqual(archived.map(q => q.id), ['med1']);
  // 全部错题仍包含（ever wrong）
  assert.equal(query(s, { page: 'wrong', bank: 'med', filter: 'all' }).length, 1);
  assert.equal(stats(s, Q.med).wrong, 0);
  assert.equal(stats(s, Q.med).ever, 1);
  assert.equal(stats(s, Q.med).right, 1);
});
test('再次答错会回到待复习，missedAt 更新', () => {
  const s = fresh();
  mark(s, 'med1', 'A', 1000);
  mark(s, 'med1', 'D', 2000);
  mark(s, 'med1', 'B', 3000);
  assert.equal(status(s, 'med1'), 'wrong');
  assert.equal(s.records.med1.mistakes, 2);
  assert.equal(s.records.med1.tries, 3);
  assert.equal(s.records.med1.missedAt, 3000);
  assert.equal(query(s, { page: 'wrong', bank: 'med', filter: 'wrong' }).length, 1);
});
test('mark() 拒绝非法答案与未知题号', () => {
  const s = fresh();
  assert.equal(mark(s, 'med1', 'Z'), false);
  assert.equal(mark(s, 'tcm1', 'F'), false);
  assert.equal(mark(s, 'nope', 'A'), false);
  assert.deepEqual(s.records, {});
});
test('stats()：已练/答对/答错/正确率/收藏/进度', () => {
  const s = fresh();
  mark(s, 'med1', 'D', 1000);
  mark(s, 'med2', 'A', 1000);
  s.stars.med3 = 1;
  const a = stats(s, list('med'));
  assert.equal(a.total, 429); assert.equal(a.done, 2); assert.equal(a.right, 1); assert.equal(a.wrong, 1);
  assert.equal(a.saved, 1); assert.equal(a.ever, 1); assert.equal(a.new, 427);
  assert.equal(a.rate, '50%');
  assert.equal(a.percent, 0);
  assert.equal(stats(fresh(), list('med')).rate, '—');
});
test('背题不计分：核心层无 study 计分入口，未作答的题目保持 new', () => {
  const s = fresh();
  // 背题模式只浏览不调用 mark()；检查不存在额外写入
  assert.equal(status(s, 'tcm1'), 'new');
  assert.equal(stats(s, list('tcm')).done, 0);
  assert.equal(typeof Core.study, 'undefined');
});

console.log('\n[3] 搜索、筛选与排序');
test('按题干关键词、选项关键词搜索', () => {
  const s = fresh();
  assert.deepEqual(query(s, { bank: 'med', page: 'home', term: '卵巢癌' }).map(q => q.id), ['med2']);
  assert.deepEqual(query(s, { bank: 'med', page: 'home', term: 'HE4' }).map(q => q.id), ['med2']);
  assert.equal(query(s, { bank: 'med', page: 'home', term: '不存在的词组xyz' }).length, 0);
  assert.equal(query(s, { bank: 'all', page: 'library', term: '卵巢癌' }).length, 1);
});
test('按题号搜索：12 / 第12题 / #12 / 12题', () => {
  const s = fresh();
  for (const term of ['12', '第12题', '#12', '12题']) {
    assert.deepEqual(query(s, { bank: 'tcm', page: 'library', term }).map(q => q.n), [12], term);
  }
  assert.deepEqual(query(s, { bank: 'all', page: 'library', term: '12' }).map(q => q.id).sort(), ['med12', 'tcm12']);
});
test('搜索忽略空白、大小写与全半角标点', () => {
  const s = fresh();
  const a = query(s, { bank: 'med', page: 'home', term: 'ards' });
  assert.ok(a.length >= 1);
  const b = query(s, { bank: 'tcm', page: 'home', term: '胃失和降' });
  assert.deepEqual(b.map(q => q.id), ['tcm267']);
});
test('分类筛选（中医：基本技能/基本理论/基础知识）', () => {
  const s = fresh();
  for (const c of ['基本技能', '基本理论', '基础知识']) {
    const r = query(s, { bank: 'tcm', page: 'library', category: c });
    assert.equal(r.length, Q.tcm.filter(q => q.category === c).length);
    assert.ok(r.every(q => q.category === c));
  }
  assert.equal(query(s, { bank: 'tcm', page: 'library', category: '' }).length, 402);
});
test('状态筛选：未做 / 答对 / 答错', () => {
  const s = fresh();
  mark(s, 'med1', 'D');
  mark(s, 'med2', 'A');
  assert.equal(query(s, { bank: 'med', page: 'library', filter: 'new' }).length, 427);
  assert.deepEqual(query(s, { bank: 'med', page: 'library', filter: 'correct' }).map(q => q.id), ['med1']);
  assert.deepEqual(query(s, { bank: 'med', page: 'library', filter: 'wrong' }).map(q => q.id), ['med2']);
  assert.equal(query(s, { bank: 'med', page: 'library', filter: 'all' }).length, 429);
});
test('收藏页与错题页按时间倒序', () => {
  const s = fresh();
  s.stars.med1 = 500; s.stars.med3 = 900; s.stars.med2 = 700;
  assert.deepEqual(query(s, { bank: 'med', page: 'saved' }).map(q => q.id), ['med3', 'med2', 'med1']);
  mark(s, 'med1', 'A', 100);
  mark(s, 'med2', 'A', 300);
  mark(s, 'med3', 'A', 200);
  assert.deepEqual(query(s, { bank: 'med', page: 'wrong', filter: 'wrong' }).map(q => q.id), ['med2', 'med3', 'med1']);
});

console.log('\n[4] 顺序 / 随机 / 模拟考试');
test('shuffle() 返回同元素随机排列且不修改原数组', () => {
  const src = list('med').slice(0, 20);
  const before = src.map(q => q.id);
  const out = shuffle(src);
  assert.notEqual(out, src);
  assert.deepEqual(src.map(q => q.id), before);
  assert.deepEqual(out.map(q => q.id).sort(), before.slice().sort());
});
test('nextIndex()：顺序练习从首个未做题继续；全部做完回到保存位置；背题按保存位置', () => {
  const s = fresh();
  assert.equal(nextIndex(s, 'med'), 0);
  mark(s, 'med1', 'D'); mark(s, 'med2', 'E'); mark(s, 'med3', 'B');
  assert.equal(nextIndex(s, 'med'), 3);
  s.positions.medStudy = 17;
  assert.equal(nextIndex(s, 'med', true), 17);
  assert.equal(nextIndex(fresh(), 'med', true), 0);
  Q.med.forEach(q => mark(s, q.id, q.correct));
  s.positions.medPractice = 5;
  assert.equal(nextIndex(s, 'med'), 5);
});
test('newExam()：按题库抽题、数量正确、id 唯一、计时结束时间', () => {
  const ex = newExam('tcm', 20, 30, 1_000_000);
  assert.equal(ex.bank, 'tcm');
  assert.equal(ex.ids.length, 20);
  assert.equal(new Set(ex.ids).size, 20);
  assert.ok(ex.ids.every(id => get(id).bank === 'tcm'));
  assert.equal(ex.start, 1_000_000);
  assert.equal(ex.end, 1_000_000 + 30 * 60000);
  assert.deepEqual(ex.picks, {});
  assert.equal(ex.pos, 0);
  const untimed = newExam('med', 10, 0, 5000);
  assert.equal(untimed.end, 0);
  const all = newExam('med', 100, 60, 0);
  assert.equal(all.ids.length, 100);
  assert.equal(new Set(all.ids).size, 100);
});
test('grade()：答对/答错/未答/得分', () => {
  const ex = { ids: ['med1', 'med2', 'med3', 'med4'], picks: { med1: 'D', med2: 'A', med4: 'C' } };
  assert.deepEqual(grade(ex), { right: 2, wrong: 1, blank: 1, score: 50 });
  assert.deepEqual(grade({ ids: ['med1'], picks: {} }), { right: 0, wrong: 0, blank: 1, score: 0 });
});
test('submit()：只记录已作答题目、清空当前考试、写入历史记录', () => {
  const s = fresh();
  s.exam = { bank: 'med', ids: ['med1', 'med2', 'med3'], picks: { med1: 'D', med2: 'A' }, pos: 2, start: 1000, end: 1000 + 600000 };
  const entry = submit(s, 5000);
  assert.equal(s.exam, null);
  assert.equal(entry.finish, 5000);
  assert.equal(s.history.length, 1);
  assert.equal(s.history[0].ids.length, 3);
  assert.equal(status(s, 'med1'), 'correct');
  assert.equal(status(s, 'med2'), 'wrong');
  assert.equal(status(s, 'med3'), 'new'); // 未答不计入练习记录
  assert.equal(s.records.med1.time, 5000);
});
test('submit()：超时按考试截止时间计分（finish 不超过 end）', () => {
  const s = fresh();
  s.exam = { bank: 'tcm', ids: ['tcm1', 'tcm2'], picks: { tcm1: get('tcm1').correct }, pos: 1, start: 0, end: 60000 };
  const entry = submit(s, 999999);
  assert.equal(entry.finish, 60000);
  assert.equal(s.records.tcm1.time, 60000);
});
test('submit()：无考试返回 null；历史最多保留 20 场', () => {
  const s = fresh();
  assert.equal(submit(s), null);
  for (let i = 0; i < 25; i++) {
    s.exam = { bank: 'med', ids: ['med1'], picks: {}, pos: 0, start: i, end: 0 };
    submit(s, i + 1);
  }
  assert.equal(s.history.length, 20);
  assert.equal(s.history[0].finish, 25);
});

console.log('\n[5] 进度 JSON 备份 / 导入导出校验');
function sampleState() {
  const s = fresh();
  s.bank = 'tcm';
  mark(s, 'med1', 'D', 1000); mark(s, 'tcm267', 'A', 2000);
  s.stars.med2 = 3000; s.stars.tcm402 = 4000;
  s.positions.medPractice = 10; s.positions.tcmStudy = 266;
  s.recent = 'tcm267';
  s.large = true; s.auto = true;
  s.exam = { bank: 'med', ids: ['med1', 'med2'], picks: { med1: 'D' }, pos: 1, start: 100, end: 0 };
  s.history = [{ bank: 'tcm', ids: ['tcm1', 'tcm2'], picks: { tcm1: get('tcm1').correct }, pos: 1, start: 10, end: 0, finish: 20 }];
  return s;
}
test('导出 JSON 再导入（sanitize）完整往返，不丢字段', () => {
  const s = sampleState();
  const exported = JSON.parse(JSON.stringify(s));
  const back = sanitize(exported);
  assert.deepEqual(back, s);
});
test('sanitize() 拒绝非法备份格式', () => {
  for (const bad of [null, {}, { version: 2, records: {}, stars: {} }, { version: 1, records: null, stars: {} }, { version: 1, records: {}, stars: null }, { version: 1, records: [], stars: {} }]) {
    assert.throws(() => sanitize(bad), /不支持的备份格式/);
  }
});
test('sanitize() 丢弃非法题号、非法选项、非法时间、越界位置与未知字段', () => {
  const dirty = {
    version: 1, bank: 'hacker', large: 'yes', auto: 1,
    records: {
      med1: { tries: 2, mistakes: 1, last: 'D', time: 100, missedChoice: 'A', missedAt: 50, extra: 'x' },
      med2: { tries: 1, mistakes: 0, last: 'Z', time: 100 },      // 非法答案
      med3: { tries: 1, mistakes: 2, last: 'A', time: 100 },      // mistakes > tries
      med4: { tries: 1, mistakes: 1, last: 'C', time: 100, missedChoice: 'A' }, // 缺 missedAt
      tcm1: { tries: 1, mistakes: 0, last: 'F', time: 100 },      // F 不存在于中医题
      nope: { tries: 1, mistakes: 0, last: 'A', time: 100 },
      __proto__x: { tries: 1, mistakes: 0, last: 'A', time: 100 }
    },
    stars: { med1: 111, med2: 0, med3: 'x', med4: -5, tcm1: 999, nope: 123 },
    positions: { medPractice: 428, medStudy: 429, tcmPractice: 0, tcmStudy: '5', evil: 3 },
    recent: 'nope',
    exam: { bank: 'med', ids: ['med1', 'med2'], picks: { med1: 'D', med2: 'Q' }, pos: 0, start: 1, end: 0 },
    history: [
      { bank: 'med', ids: ['med1', 'med1'], picks: {}, pos: 0, start: 1, end: 0, finish: 2 }, // 重复 id
      { bank: 'tcm', ids: ['med1'], picks: {}, pos: 0, start: 1, end: 0, finish: 2 },          // 题库不匹配
      { bank: 'med', ids: ['med2'], picks: {}, pos: 0, start: 1, end: 0 },                    // 缺 finish
      { bank: 'med', ids: ['med2'], picks: {}, pos: 0, start: 1, end: 0, finish: 2 }
    ]
  };
  const out = sanitize(dirty);
  assert.equal(out.bank, 'med');
  assert.equal(out.large, false);
  assert.equal(out.auto, false);
  assert.deepEqual(Object.keys(out.records), ['med1']);
  assert.deepEqual(out.records.med1, { tries: 2, mistakes: 1, last: 'D', time: 100, missedChoice: 'A', missedAt: 50 });
  assert.deepEqual(Object.keys(out.stars).sort(), ['med1', 'tcm1']);
  assert.deepEqual(out.positions, { medPractice: 428, tcmPractice: 0 });
  assert.equal(out.recent, null);
  assert.deepEqual(out.exam, { bank: 'med', ids: ['med1', 'med2'], picks: { med1: 'D' }, pos: 0, start: 1, end: 0 });
  assert.equal(out.history.length, 1);
  assert.deepEqual(out.history[0], { bank: 'med', ids: ['med2'], picks: {}, pos: 0, start: 1, end: 0, finish: 2 });
  assert.equal(out.records.__proto__x, undefined);
  assert.equal(({}).tcm1, undefined);
});
test('sanitize() 拒绝非法进行中考试（重复题号、越界位置、错误题库）', () => {
  const base = { version: 1, records: {}, stars: {} };
  assert.equal(sanitize({ ...base, exam: { bank: 'med', ids: ['med1', 'med1'], picks: {}, pos: 0, start: 1, end: 0 } }).exam, null);
  assert.equal(sanitize({ ...base, exam: { bank: 'med', ids: ['med1'], picks: {}, pos: 1, start: 1, end: 0 } }).exam, null);
  assert.equal(sanitize({ ...base, exam: { bank: 'all', ids: ['med1'], picks: {}, pos: 0, start: 1, end: 0 } }).exam, null);
  assert.equal(sanitize({ ...base, exam: { bank: 'med', ids: ['tcm1'], picks: {}, pos: 0, start: 1, end: 0 } }).exam, null);
  assert.equal(sanitize({ ...base, exam: { bank: 'med', ids: [], picks: {}, pos: 0, start: 1, end: 0 } }).exam, null);
});
test('导入后的状态可继续正常作答与统计', () => {
  const s = sanitize(sampleState());
  mark(s, 'tcm267', 'B', 9000);
  assert.equal(status(s, 'tcm267'), 'correct');
  assert.equal(stats(s, list('tcm')).ever, 1);
  assert.equal(s.records.tcm267.mistakes, 1);
});
test('题库名称映射保持原样', () => {
  assert.deepEqual(names, { med: '医师', tcm: '中医、中西医、针推', all: '全部' });
  assert.equal(Core.letters, 'ABCDEF');
});

console.log(`\n==== core.test.mjs: ${passed} passed, ${failures.length} failed ====`);
if (failures.length) process.exit(1);
