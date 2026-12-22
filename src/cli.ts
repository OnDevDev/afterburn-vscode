import { execFile } from 'child_process';
import { UsageError } from './i18n';
import { Usage } from './types';

/** 사용량 조회가 로컬 명령이 아니라 모델 호출로 처리됐다. 한도를 쓰므로 반복하면 안 된다. */
export const isBilled = (e: unknown) => e instanceof UsageError && e.key === 'billed';

export function runCli(exe: string, args: string[], cwd: string, parse: (stdout: string, now: number) => Usage): Promise<Usage> {
  return new Promise((resolve, reject) => {
    const child = execFile(exe, args,
      { cwd, timeout: 60_000, windowsHide: true, maxBuffer: 20 * 1024 * 1024 },
      (err, stdout) => {
        try {
          resolve(parse(stdout, Date.now()));
        } catch (e) {
          reject(err && !isBilled(e) ? new UsageError('runFailed', err.message.split('\n')[0]) : e);
        }
      });
    child.stdin?.on('error', () => undefined);
    child.stdin?.end();
  });
}
