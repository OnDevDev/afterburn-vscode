import { runCli } from './cli';
import { UsageError } from './i18n';
import { Limit, Usage } from './types';

const WINDOWS: Record<string, number> = { weekly: 10080, '5h': 300 };

/** `agy usage --json` 은 남은 비율을 준다. 다른 도구와 맞추려고 사용률로 뒤집는다. */
export function parseAntigravity(stdout: string, now: number): Usage {
  let m: any;
  try { m = JSON.parse(stdout); } catch { throw new UsageError('agyUnreadable'); }
  if (m?.num_turns > 0) throw new UsageError('billed');
  const limits: Limit[] = [];
  for (const group of m?.command?.data?.groups ?? []) {
    for (const b of group.buckets ?? []) {
      if (typeof b.remaining_fraction !== 'number') continue;
      const at = Date.parse(b.reset_time ?? '');
      limits.push({
        window: WINDOWS[b.window] ?? String(b.name),
        scope: String(group.name).replace(/ models$/i, '').replace(' and ', '·'),
        percent: (1 - b.remaining_fraction) * 100,
        resetsAt: Number.isNaN(at) ? undefined : at,
      });
    }
  }
  if (!limits.length) throw new UsageError('agyNoLimits');
  return { limits, measuredAt: now };
}

export const readAntigravity = (exe: string, cwd: string) => runCli(exe, ['usage', '--json'], cwd, parseAntigravity);
