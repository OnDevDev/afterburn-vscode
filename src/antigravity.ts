import { BilledCallError, runCli } from './cli';
import { Limit, Usage } from './types';

const WINDOWS: Record<string, string> = { weekly: '주간 한도', '5h': '5시간 한도' };

/** `agy usage --json` 은 남은 비율을 준다. 다른 도구와 맞추려고 사용률로 뒤집는다. */
export function parseAntigravity(stdout: string, now: number): Usage {
  let m: any;
  try { m = JSON.parse(stdout); } catch { throw new Error('Antigravity 응답을 읽지 못했습니다. agy 1.5.22 이상인지 확인하세요.'); }
  if (m?.num_turns > 0) throw new BilledCallError('agy usage 가 모델 호출로 처리되어 자동 조회를 멈췄습니다.');
  const limits: Limit[] = [];
  for (const group of m?.command?.data?.groups ?? []) {
    for (const b of group.buckets ?? []) {
      if (typeof b.remaining_fraction !== 'number') continue;
      const at = Date.parse(b.reset_time ?? '');
      limits.push({
        title: `${group.name} ${WINDOWS[b.window] ?? b.name}`,
        percent: (1 - b.remaining_fraction) * 100,
        resetsAt: Number.isNaN(at) ? undefined : at,
      });
    }
  }
  if (!limits.length) throw new Error('Antigravity가 한도 정보를 주지 않았습니다. 로그인 상태를 확인하세요.');
  return { limits, measuredAt: now };
}

export const readAntigravity = (exe: string, cwd: string) => runCli(exe, ['usage', '--json'], cwd, parseAntigravity);
