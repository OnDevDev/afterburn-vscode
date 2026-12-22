const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { parseClaude, parsePlan } = require('../out/claude');
const { LOCALES, messages, UsageError } = require('../out/i18n');
const { parseAntigravity } = require('../out/antigravity');
const { parseCodex, readCodex } = require('../out/codex');
const { statusText, tooltip, worstPercent, duration, title } = require('../out/format');

const { en, ko } = LOCALES;
const failsWith = (key, fn) => assert.throws(fn, e => e instanceof UsageError && e.key === key);
const LOOK = { name: 'X', icon: 'claude', color: '#D97757', warn: 80, error: 95 };
const NOW = Date.parse('2026-12-23T00:00:00Z');
const jl = (...a) => a.map(x => JSON.stringify(x)).join('\n');
const codexLine = (ts, pct, id = 'codex') => ({ timestamp: ts, payload: { type: 'token_count', rate_limits: {
  limit_id: id, primary: { used_percent: pct, window_minutes: 10080, resets_at: NOW / 1000 + 86400 }, secondary: null, plan_type: 'pro' } } });

test('Claude: 세션·주간·모델별 한도', () => {
  const u = parseClaude(jl({ type: 'assistant', usage_report: { rate_limits: { limits: [
    { kind: 'session', percent: 12, resets_at: '2026-12-23T03:00:00Z' },
    { kind: 'weekly_all', percent: 36, resets_at: '2026-12-24T08:00:00Z' },
    { kind: 'weekly_scoped', percent: 66, resets_at: null, scope: { model: { display_name: 'Fable' } } }] } } },
    { type: 'result', num_turns: 0 }), NOW);
  assert.equal(statusText('claude', u, NOW), '$(claude) 66%');
  const tip = tooltip(LOOK, u, undefined, NOW, ko);
  for (const s of ['12%', '36%', '66%', 'Fable']) assert.ok(tip.includes(s), s);
});
test('Claude: 모델 호출로 처리되면 구분된 오류', () =>
  failsWith('billed', () => parseClaude(jl({ type: 'result', num_turns: 1 }), NOW)));
test('Claude: 한도 정보가 없으면 0%가 아니라 오류', () =>
  failsWith('claudeNoLimits', () => parseClaude(jl({ usage_report: { rate_limits: null } }), NOW)));
test('Codex: 마지막 codex 기록을 쓰고 잘린 줄은 건너뛴다', () => {
  const u = parseCodex('잘린"rate_limits"\n' + jl(codexLine('2026-12-22T01:00:00Z', 50), codexLine('2026-12-22T02:00:00Z', 59), codexLine('2026-12-22T03:00:00Z', 1, 'other')));
  assert.equal(statusText('openai', u, NOW), '$(openai) 59%');
});
test('Codex: 큰 로그의 앞쪽 기록도 찾고, 기록 시각이 가장 새로운 것을 쓴다', async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-'));
  try {
    const dir = path.join(home, 'sessions', '2026'); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'a.jsonl'), jl(codexLine('2026-12-22T05:00:00Z', 70)) + '\n' + ('x'.repeat(999) + '\n').repeat(3000));
    fs.writeFileSync(path.join(dir, 'b.jsonl'), jl(codexLine('2026-12-22T04:00:00Z', 60)));
    assert.equal((await readCodex(home)).limits[0].percent, 70);
  } finally { fs.rmSync(home, { recursive: true }); }
});
const agy = (buckets, num_turns = 0) => JSON.stringify({ num_turns, command: { data: { groups: [{ name: 'Gemini Models', buckets }] } } });
test('Antigravity: 남은 비율을 사용률로 뒤집는다', () => {
  const u = parseAntigravity(agy([{ window: 'weekly', remaining_fraction: 0.75, reset_time: '2026-12-29T00:00:00Z' }, { window: '5h', remaining_fraction: 1 }]), NOW);
  assert.equal(statusText('rocket', u, NOW), '$(rocket) 25%');
  assert.equal(title(u.limits[0], ko), '주간 Gemini');
  assert.equal(u.limits[1].percent, 0);
});
test('Antigravity: 값이 없거나 모델 호출이면 오류', () => {
  failsWith('agyNoLimits', () => parseAntigravity(agy([]), NOW));
  failsWith('agyUnreadable', () => parseAntigravity('', NOW));
  failsWith('billed', () => parseAntigravity(agy([], 1), NOW));
});
test('초기화 시각이 지난 값은 표시하지 않는다', () => {
  const u = { measuredAt: NOW - 1, limits: [{ window: 10080, percent: 99, resetsAt: NOW - 1 }] };
  assert.equal(statusText('openai', u, NOW), '$(openai) –');
  assert.equal(worstPercent(u, NOW), undefined);
  assert.match(tooltip(LOOK, u, undefined, NOW, ko), /초기화됨/);
});
test('남은 시간', () => {
  assert.equal(duration((4 * 1440 + 8 * 60) * 60000, ko), '4일 8시간');
  assert.equal(duration((4 * 1440 + 8 * 60) * 60000, en), '4d 8h');
});
test('툴팁: 막대 길이와 색이 사용률을 따른다', () => {
  const svg = pct => Buffer.from(tooltip(LOOK, { measuredAt: NOW, limits: [{ window: 300, percent: pct }] }, undefined, NOW, ko).match(/base64,([^)]+)/)[1], 'base64').toString();
  assert.match(svg(50), /width="70" [^>]*#D97757/);
  assert.match(svg(85), /#E2A336/);
  assert.match(svg(97), /#E5484D/);
  assert.equal(svg(0).match(/<rect/g).length, 1);
});
test('언어: 기본은 영어, auto 는 VS Code 언어, 모르는 언어는 영어', () => {
  assert.equal(messages('en', 'ko'), en);
  assert.equal(messages('ja', 'ko'), LOCALES.ja);
  assert.equal(messages('auto', 'ko'), ko);
  assert.equal(messages('auto', 'zh-cn'), LOCALES['zh-cn']);
  assert.equal(messages('auto', 'fr'), en);
});
test('언어: 영어 툴팁에 한글이 섞이지 않는다', () => {
  const u = { measuredAt: NOW - 3e6, plan: 'pro', limits: [{ window: 10080, all: true, percent: 1, resetsAt: NOW + 1e8 }, { window: 300, percent: 1, resetsAt: NOW - 1 }] };
  assert.doesNotMatch(tooltip(LOOK, u, new UsageError('billed').text(en), NOW, en), /[가-힣]/);
});
test('언어: package.json 문구가 모든 언어에 있다', () => {
  const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
  const used = [...read('package.json').matchAll(/"%([^%"]+)%"/g)].map(m => m[1]).sort();
  for (const l of ['', 'ko.', 'ja.', 'zh-cn.']) assert.deepEqual(Object.keys(JSON.parse(read(`package.nls.${l}json`))).sort(), used);
});
test('툴팁: 안 쓰는 한도는 숨기고, 쓰기 시작하면 보인다', () => {
  const tip = (...limits) => tooltip(LOOK, { measuredAt: NOW, limits }, undefined, NOW, en);
  const gemini = { window: 10080, scope: 'Gemini', percent: 0, resetsAt: NOW + 1e8 }, other = { window: 10080, scope: 'Other', percent: 0 };
  assert.match(tip(gemini, other), /Gemini/);
  assert.doesNotMatch(tip(gemini, other), /Other/);
  assert.match(tip(gemini, { ...other, percent: 1 }), /Other/);
  assert.match(tip(other), /Other/);
});
test('Claude: 요금제만 꺼내고, 못 읽으면 비워 둔다', () => {
  assert.equal(parsePlan(JSON.stringify({ email: 'a@b.c', subscriptionType: 'max', planTier: 'max_20x' })), 'max 20x');
  assert.equal(parsePlan(JSON.stringify({ subscriptionType: 'pro' })), 'pro');
  assert.equal(parsePlan(JSON.stringify({ loggedIn: false })), undefined);
  assert.equal(parsePlan('error'), undefined);
});
