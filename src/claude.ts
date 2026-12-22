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

export const readClaude = (exe: string, cwd: string) => runCli(exe, ARGS, cwd, parseClaude);
