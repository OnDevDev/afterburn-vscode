import { promises as fs } from 'fs';
import * as os from 'os';
import * as path from 'path';
import { Limit, Usage } from './types';

const CHUNK = 1024 * 1024;
const MAX_FILES = 20;

function windowLabel(minutes: number): string {
  if (minutes % 1440 === 0) return `${minutes / 1440}일`;
  if (minutes % 60 === 0) return `${minutes / 60}시간`;
  return `${minutes}분`;
}

function toLimit(raw: any): Limit | undefined {
  if (typeof raw?.used_percent !== 'number') return undefined;
  return {
    title: raw.window_minutes ? `${windowLabel(raw.window_minutes)} 한도` : '한도',
    percent: raw.used_percent,
    resetsAt: typeof raw.resets_at === 'number' ? raw.resets_at * 1000 : undefined,
  };
}

/** 로그 조각에서 가장 마지막 한도 기록을 찾는다. */
export function parseCodex(text: string): Usage | undefined {
  const lines = text.split('\n');
  for (let i = lines.length - 1; i >= 0; i--) {
    if (!lines[i].includes('"rate_limits"')) continue;
    let m: any;
    try { m = JSON.parse(lines[i]); } catch { continue; }
    const r = m.payload?.rate_limits;
    if (!r || (r.limit_id && r.limit_id !== 'codex')) continue;
    const limits = [r.primary, r.secondary].map(toLimit).filter((l): l is Limit => !!l);
    const measuredAt = Date.parse(m.timestamp);
    if (limits.length && !Number.isNaN(measuredAt)) {
      return { limits, measuredAt, plan: r.plan_type ?? undefined };
    }
  }
  return undefined;
}

/** 로그가 클 수 있으므로 끝부분부터 읽고, 없으면 범위를 넓힌다. */
async function readTail(file: string, size: number): Promise<Usage | undefined> {
  const handle = await fs.open(file, 'r');
  try {
    for (let want = CHUNK; ; want *= 4) {
      const length = Math.min(want, size);
      const buffer = Buffer.alloc(length);
      const { bytesRead } = await handle.read(buffer, 0, length, size - length);
      const found = parseCodex(buffer.toString('utf8', 0, bytesRead));
      if (found || length === size || want >= 64 * CHUNK) return found;
    }
  } finally {
    await handle.close();
  }
}

export async function readCodex(home = process.env.CODEX_HOME || path.join(os.homedir(), '.codex')): Promise<Usage> {
  const root = path.join(home, 'sessions');
  let names: string[];
  try {
    names = await fs.readdir(root, { recursive: true });
  } catch {
    throw new Error('Codex 세션 기록이 없습니다.');
  }
  const files: { file: string; mtime: number; size: number }[] = [];
  for (const name of names) {
    if (!name.endsWith('.jsonl')) continue;
    const file = path.join(root, name);
    try {
      const s = await fs.stat(file);
      files.push({ file, mtime: s.mtimeMs, size: s.size });
    } catch { /* 그 사이 지워진 파일 */ }
  }
  files.sort((a, b) => b.mtime - a.mtime);

  let best: Usage | undefined;
  for (const f of files.slice(0, MAX_FILES)) {
    // 이보다 오래된 파일에는 더 새로운 기록이 있을 수 없다.
    if (best && f.mtime < best.measuredAt) break;
    const found = await readTail(f.file, f.size);
    if (found && (!best || found.measuredAt > best.measuredAt)) best = found;
  }
  if (!best) throw new Error('최근 Codex 기록에 한도 정보가 없습니다. Codex를 한 번 사용하면 나타납니다.');
  return best;
}
