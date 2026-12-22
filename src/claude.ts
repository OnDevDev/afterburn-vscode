import { BilledCallError, runCli } from './cli';
import { Limit, Usage } from './types';

const ARGS = [
  '-p', '/usage', '--output-format', 'stream-json', '--verbose',
  '--no-session-persistence', '--strict-mcp-config',
  '--settings', '{"disableAllHooks":true}',
];

function toLimit(raw: any): Limit | undefined {
  if (typeof raw?.percent !== 'number') return undefined;
  const at = Date.parse(raw.resets_at ?? '');
  const base = { percent: raw.percent, resetsAt: Number.isNaN(at) ? undefined : at };
  switch (raw.kind) {
    case 'session': return { ...base, title: '5시간 한도' };
    case 'weekly_all': return { ...base, title: '주간 한도 (전체)' };
    default: {
      const name = raw.scope?.model?.display_name ?? raw.scope?.surface ?? raw.kind;
      return { ...base, title: `주간 한도 (${name})` };
    }
  }
}

export function parseClaude(stdout: string, now: number): Usage {
  let report: any;
  for (const line of stdout.split('\n')) {
    let m: any;
    try { m = JSON.parse(line); } catch { continue; }
    if (m.type === 'result' && m.num_turns > 0) {
      throw new BilledCallError('/usage 가 모델 호출로 처리되어 자동 조회를 멈췄습니다.');
    }
    if (m.usage_report) report = m.usage_report;
  }
  if (!Array.isArray(report?.rate_limits?.limits)) {
    throw new Error('Claude Code가 한도 정보를 주지 않았습니다. 로그인 상태와 버전을 확인하세요.');
  }
  const limits = report.rate_limits.limits.map(toLimit).filter((l: Limit | undefined): l is Limit => !!l);
  return { limits, measuredAt: now };
}

export const readClaude = (exe: string, cwd: string) => runCli(exe, ARGS, cwd, parseClaude);
