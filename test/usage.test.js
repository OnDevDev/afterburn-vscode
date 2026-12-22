const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { parseClaude } = require('../out/claude');
const { BilledCallError } = require('../out/cli');
const { parseAntigravity } = require('../out/antigravity');
const { parseCodex, readCodex } = require('../out/codex');
const { statusText, tooltip, worstPercent, duration } = require('../out/format');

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
  const tip = tooltip('Claude Code', u, undefined, NOW);
  for (const s of ['12%', '36%', '66%', 'Fable']) assert.ok(tip.includes(s), s);
});
test('Claude: 모델 호출로 처리되면 구분된 오류', () =>
  assert.throws(() => parseClaude(jl({ type: 'result', num_turns: 1 }), NOW), BilledCallError));
test('Claude: 한도 정보가 없으면 0%가 아니라 오류', () =>
  assert.throws(() => parseClaude(jl({ usage_report: { rate_limits: null } }), NOW), /한도 정보/));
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
  assert.equal(u.limits[0].title, 'Gemini Models 주간 한도');
  assert.equal(u.limits[1].percent, 0);
});
test('Antigravity: 값이 없거나 모델 호출이면 오류', () => {
  assert.throws(() => parseAntigravity(agy([]), NOW), /한도 정보/);
  assert.throws(() => parseAntigravity('', NOW), /읽지 못했습니다/);
  assert.throws(() => parseAntigravity(agy([], 1), NOW), BilledCallError);
});
test('초기화 시각이 지난 값은 표시하지 않는다', () => {
  const u = { measuredAt: NOW - 1, limits: [{ label: '7d', title: 't', percent: 99, resetsAt: NOW - 1 }] };
  assert.equal(statusText('openai', u, NOW), '$(openai) –');
  assert.equal(worstPercent(u, NOW), undefined);
  assert.match(tooltip('Codex', u, undefined, NOW), /초기화됨/);
});
test('남은 시간', () => assert.equal(duration((4 * 1440 + 8 * 60) * 60000), '4일 8시간'));
