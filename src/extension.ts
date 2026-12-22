import { promises as fs } from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { BilledCallError, readClaude } from './claude';
import { readCodex } from './codex';
import { statusText, tooltip, worstPercent } from './format';
import { Usage } from './types';

interface Source {
  name: string;
  icon: string;
  setting: string;
  item: vscode.StatusBarItem;
  read(force: boolean): Promise<Usage>;
  usage?: Usage;
  error?: string;
  /** 자동 조회 중지 (수동 새로고침은 가능) */
  halted?: boolean;
}

const config = () => vscode.workspace.getConfiguration('afterburn');
const intervalMs = () => Math.max(1, config().get<number>('refreshMinutes', 5)) * 60_000;

function claudeExe(): string {
  const custom = config().get<string>('claudePath', '').trim();
  if (custom) return custom;
  const ext = vscode.extensions.getExtension('anthropic.claude-code');
  if (!ext) throw new Error('Claude Code 확장을 찾지 못했습니다. claudePath 설정에 실행 파일 경로를 넣어 주세요.');
  return path.join(ext.extensionPath, 'resources', 'native-binary', process.platform === 'win32' ? 'claude.exe' : 'claude');
}

export function activate(context: vscode.ExtensionContext): void {
  const storage = context.globalStorageUri.fsPath;
  const cacheFile = path.join(storage, 'claude.json');

  // VS Code 창이 여러 개여도 claude 는 간격마다 한 번만 실행되도록 결과를 파일로 나눠 쓴다.
  async function claudeUsage(force: boolean): Promise<Usage> {
    await fs.mkdir(storage, { recursive: true });
    if (!force) {
      try {
        const cached: Usage = JSON.parse(await fs.readFile(cacheFile, 'utf8'));
        if (Array.isArray(cached.limits) && Date.now() - cached.measuredAt < intervalMs() - 5_000) return cached;
      } catch { /* 캐시 없음 */ }
    }
    const usage = await readClaude(claudeExe(), storage);
    await fs.writeFile(cacheFile, JSON.stringify(usage));
    return usage;
  }

  const source = (name: string, icon: string, setting: string, priority: number, read: Source['read']): Source => {
    const item = vscode.window.createStatusBarItem(`afterburn.${icon}`, vscode.StatusBarAlignment.Right, priority);
    item.name = `${name} 사용량`;
    item.command = 'afterburn.refresh';
    context.subscriptions.push(item);
    return { name, icon, setting, item, read };
  };
  const sources = [
    source('Claude Code', 'claude', 'showClaude', 99.99, claudeUsage),
    source('Codex', 'openai', 'showCodex', 99.98, () => readCodex()),
  ];

  function render(s: Source): void {
    if (!config().get<boolean>(s.setting, true)) return s.item.hide();
    const now = Date.now();
    const worst = worstPercent(s.usage, now) ?? 0;
    s.item.text = statusText(s.icon, s.usage, now);
    const md = new vscode.MarkdownString(tooltip(s.name, s.usage, s.error, now), true);
    md.isTrusted = { enabledCommands: ['afterburn.refresh', 'workbench.action.openSettings'] };
    s.item.tooltip = md;
    s.item.backgroundColor =
      worst >= config().get<number>('errorPercent', 95) ? new vscode.ThemeColor('statusBarItem.errorBackground')
      : worst >= config().get<number>('warnPercent', 80) ? new vscode.ThemeColor('statusBarItem.warningBackground')
      : undefined;
    s.item.show();
  }

  async function update(s: Source, force: boolean): Promise<void> {
    if (config().get<boolean>(s.setting, true) && (force || !s.halted)) {
      try {
        s.usage = await s.read(force);
        s.error = undefined;
        s.halted = false;
      } catch (e) {
        // 실패해도 마지막 값은 남긴다. 툴팁에 측정 시각과 오류가 함께 보인다.
        s.error = e instanceof Error ? e.message : String(e);
        s.halted = e instanceof BilledCallError;
      }
    }
    render(s);
  }

  let running: Promise<unknown> | undefined;
  const refresh = (force: boolean) =>
    running ??= Promise.all(sources.map(s => update(s, force))).finally(() => { running = undefined; });

  let timer: NodeJS.Timeout | undefined;
  const schedule = () => {
    clearInterval(timer);
    timer = setInterval(() => void refresh(false), intervalMs());
  };
  const clock = setInterval(() => sources.forEach(render), 60_000);

  context.subscriptions.push(
    vscode.commands.registerCommand('afterburn.refresh', () => refresh(true)),
    vscode.workspace.onDidChangeConfiguration(e => {
      if (!e.affectsConfiguration('afterburn')) return;
      schedule();
      void refresh(false);
    }),
    { dispose: () => { clearInterval(timer); clearInterval(clock); } },
  );
  sources.forEach(render);
  schedule();
  void refresh(false);
}

export function deactivate(): void {}
