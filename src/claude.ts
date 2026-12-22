import { execFile } from 'child_process';
import { runCli } from './cli';
import { UsageError } from './i18n';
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
    case 'session': return { ...base, window: 300 };
    case 'weekly_all': return { ...base, window: 10080, all: true };
    default: {
      const name = raw.scope?.model?.display_name ?? raw.scope?.surface ?? raw.kind;
      return { ...base, window: 10080, scope: String(name) };
    }
  }
}

export function parseClaude(stdout: string, now: number): Usage {
  let report: any;
  for (const line of stdout.split('\n')) {
    let m: any;
    try { m = JSON.parse(line); } catch { continue; }
    if (m.type === 'result' && m.num_turns > 0) {
      throw new UsageError('billed');
    }
    if (m.usage_report) report = m.usage_report;
  }
  if (!Array.isArray(report?.rate_limits?.limits)) {
    throw new UsageError('claudeNoLimits');
  }
  const limits = report.rate_limits.limits.map(toLimit).filter((l: Limit | undefined): l is Limit => !!l);
  return { limits, measuredAt: now };
}

/** `claude auth status` 에는 이메일과 조직도 들어 있다. 요금제만 꺼내고 나머지는 버린다. */
export function parsePlan(stdout: string): string | undefined {
  try {
    const { planTier, subscriptionType } = JSON.parse(stdout);
    const plan = planTier || subscriptionType;
    return typeof plan === 'string' ? plan.replace(/_/g, ' ') : undefined;
  } catch {
    return undefined;
  }
}

/** 요금제는 부가 정보라 실패해도 사용량 표시를 막지 않는다. */
function readPlan(exe: string, cwd: string): Promise<string | undefined> {
  return new Promise(resolve => {
    const child = execFile(exe, ['auth', 'status', '--json'], { cwd, timeout: 10_000, windowsHide: true },
      (_err, stdout) => resolve(parsePlan(stdout)));
    child.stdin?.on('error', () => undefined);
    child.stdin?.end();
  });
}

export async function readClaude(exe: string, cwd: string): Promise<Usage> {
  const [usage, plan] = await Promise.all([runCli(exe, ARGS, cwd, parseClaude), readPlan(exe, cwd)]);
  return { ...usage, plan };
}
