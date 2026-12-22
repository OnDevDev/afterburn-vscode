import { Limit, Usage } from './types';

/** 초기화 시각이 지났으면 저장된 사용률은 더 이상 맞지 않는다. */
export function isExpired(limit: Limit, now: number): boolean {
  return limit.resetsAt !== undefined && limit.resetsAt <= now;
}

export function duration(ms: number): string {
  const min = Math.max(0, Math.floor(ms / 60_000));
  const d = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60), m = min % 60;
  if (d) return `${d}일 ${h}시간`;
  if (h) return `${h}시간 ${m}분`;
  return `${m}분`;
}

/** 가장 많이 찬 한도의 사용률. 유효한 값이 없으면 undefined. */
export function worstPercent(usage: Usage | undefined, now: number): number | undefined {
  const live = (usage?.limits ?? []).filter(l => !isExpired(l, now)).map(l => l.percent);
  return live.length ? Math.max(...live) : undefined;
}

export function statusText(icon: string, usage: Usage | undefined, now: number): string {
  const worst = worstPercent(usage, now);
  return `$(${icon}) ${worst === undefined ? '–' : Math.round(worst) + '%'}`;
}

function bar(percent: number): string {
  const n = Math.min(10, Math.max(0, Math.round(percent / 10)));
  return '█'.repeat(n) + '░'.repeat(10 - n);
}

const escape = (s: string) => s.replace(/[\\`*_{}[\]()#+\-.!|<>$]/g, '\\$&');

export function tooltip(name: string, usage: Usage | undefined, error: string | undefined, now: number): string {
  const out = [`**${name}**${usage?.plan ? ` (${escape(usage.plan.toUpperCase())})` : ''}`];
  for (const l of usage?.limits ?? []) {
    out.push(isExpired(l, now)
      ? `${escape(l.title)}  \n초기화됨, 새 값 대기 중`
      : `${escape(l.title)}  \n\`${bar(l.percent)}\` **${Math.round(l.percent)}%**`
        + (l.resetsAt ? `  \n${duration(l.resetsAt - now)} 뒤 초기화` : ''));
  }
  if (usage && !usage.limits.length) out.push('현재 표시할 한도가 없습니다.');
  if (error) out.push(`$(warning) ${escape(error)}`);
  if (usage) {
    const age = now - usage.measuredAt;
    out.push(`${age < 60_000 ? '방금' : duration(age) + ' 전'} 기준`);
  }
  out.push('[새로고침](command:afterburn.refresh) · [설정](command:workbench.action.openSettings?%22afterburn%22)');
  return out.join('\n\n');
}
