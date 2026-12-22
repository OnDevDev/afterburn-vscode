import { Messages } from './i18n';
import { Limit, Usage } from './types';

/** 초기화 시각이 지났으면 저장된 사용률은 더 이상 맞지 않는다. */
export function isExpired(limit: Limit, now: number): boolean {
  return limit.resetsAt !== undefined && limit.resetsAt <= now;
}

export function duration(ms: number, m: Messages): string {
  const min = Math.max(0, Math.floor(ms / 60_000));
  const d = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60);
  if (d) return `${m.days(d)} ${m.hours(h)}`;
  if (h) return `${m.hours(h)} ${m.minutes(min % 60)}`;
  return m.minutes(min);
}

export function title(l: Limit, m: Messages): string {
  const w = l.window;
  const period = typeof w === 'string' ? w
    : w === 10080 ? m.weekly
    : w % 1440 === 0 ? m.days(w / 1440)
    : w % 60 === 0 ? m.hours(w / 60)
    : m.minutes(w);
  const scope = l.scope ?? (l.all ? m.all : '');
  return scope ? `${period} ${scope}` : period;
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

export interface Look {
  name: string;
  icon: string;
  /** 도구 색 (#rrggbb). 없으면 무채색. */
  color?: string;
  warn: number;
  error: number;
}

const WIDTH = 140, HEIGHT = 8;

/** 밝은 테마와 어두운 테마 어디서나 보이도록 바탕은 반투명 회색으로 그린다. */
function bar(percent: number, color: string): string {
  const p = Math.min(100, Math.max(0, percent));
  // 조금이라도 썼으면 둥근 점 하나는 보이게 한다.
  const fill = p > 0 ? Math.max(HEIGHT, (WIDTH * p) / 100) : 0;
  const rect = (w: number, paint: string) => `<rect width="${w}" height="${HEIGHT}" rx="${HEIGHT / 2}" ${paint}/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">`
    + rect(WIDTH, 'fill="#808080" fill-opacity="0.25"') + (fill ? rect(fill, `fill="${color}"`) : '') + '</svg>';
  return `![](data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')})`;
}

const escape = (s: string) => s.replace(/[\\`*_{}[\]()#+\-.!|<>$~&]/g, '\\$&');
// VS Code 는 style 이 정확히 이 형태(끝의 세미콜론 포함)일 때만 색을 허용한다.
const paint = (s: string, color?: string) => color ? `<span style="color:${color};">${s}</span>` : s;

/** 한 번도 안 써서 기간이 시작되지 않은 한도는 뺀다. 전부 그렇다면 빈 툴팁 대신 모두 보여준다. */
function inUse(limits: Limit[]): Limit[] {
  const used = limits.filter(l => l.percent > 0 || l.resetsAt !== undefined);
  return used.length ? used : limits;
}

export function tooltip(look: Look, usage: Usage | undefined, error: string | undefined, now: number, m: Messages): string {
  const plan = usage?.plan ? ` &nbsp;\`${usage.plan.toUpperCase().replace(/`/g, '')}\`` : '';
  const out = [`#### ${paint(`$(${look.icon})`, look.color)} ${escape(look.name)}${plan}`];
  if (usage?.limits.length) {
    const rows = inUse(usage.limits).map(l => {
      if (isExpired(l, now)) return `| ${escape(title(l, m))} | ${bar(0, '')} | – | ${m.reset} |`;
      const alert = l.percent >= look.error ? '#E5484D' : l.percent >= look.warn ? '#E2A336' : undefined;
      const percent = paint(`**${Math.round(l.percent)}%**`, alert);
      const reset = l.resetsAt ? `$(history) ${duration(l.resetsAt - now, m)}` : '';
      return `| ${escape(title(l, m))} | ${bar(l.percent, alert ?? look.color ?? '#8A8A8A')} | ${percent} | ${reset} |`;
    });
    out.push(['| | | | |', '|:--|:--|--:|:--|', ...rows].join('\n'));
  } else if (usage) {
    out.push(m.noLimits);
  }
  if (error) out.push(`$(warning) ${escape(error)}`);
  const age = usage ? now - usage.measuredAt : 0;
  const measured = usage ? `$(clock) ${age < 60_000 ? m.updatedNow : m.updatedAgo(duration(age, m))} &nbsp;&nbsp; ` : '';
  out.push('---', measured
    + `[$(refresh) ${m.refresh}](command:afterburn.refresh) &nbsp;&nbsp; [$(gear) ${m.settings}](command:workbench.action.openSettings?%22afterburn%22)`);
  return out.join('\n\n');
}
