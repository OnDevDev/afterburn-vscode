import { existsSync, promises as fs } from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import { readAntigravity } from './antigravity';
import { readClaude } from './claude';
import { isBilled } from './cli';
import { readCodex } from './codex';
import { statusText, tooltip, worstPercent } from './format';
import { messages, UsageError } from './i18n';
import { Usage } from './types';

interface Source {
  name: string;
  icon: string;
  setting: string;
  item: vscode.StatusBarItem;
  read(force: boolean): Promise<Usage>;
  /** 이 PC에 없는 도구는 표시하지 않는다. */
  available?(): boolean;
  usage?: Usage;
  error?: unknown;
  /** 자동 조회 중지 (수동 새로고침은 가능) */
  halted?: boolean;
}

/** 도구별 색. openai 는 ChatGPT 아이콘에 쓰이던 녹색이다. */
const COLORS: Record<string, string> = { claude: '#D97757', openai: '#10A37F', rocket: '#4285F4' };

const config = () => vscode.workspace.getConfiguration('afterburn');
const intervalMs = () => Math.max(1, config().get<number>('refreshMinutes', 5)) * 60_000;

function claudeExe(): string {
  const custom = config().get<string>('claudePath', '').trim();
  if (custom) return custom;
  const ext = vscode.extensions.getExtension('anthropic.claude-code');
  if (!ext) throw new UsageError('claudeNotFound');
  return path.join(ext.extensionPath, 'resources', 'native-binary', process.platform === 'win32' ? 'claude.exe' : 'claude');
}

function agyExe(): string {
  return config().get<string>('antigravityPath', '').trim()
    || path.join(os.homedir(), '.gemini', 'bin', process.platform === 'win32' ? 'agy.exe' : 'agy');
}

export function activate(context: vscode.ExtensionContext): void {
  const storage = context.globalStorageUri.fsPath;

  // VS Code 창이 여러 개여도 CLI 는 간격마다 한 번만 실행되도록 결과를 파일로 나눠 쓴다.
  const cached = (key: string, minMs: number, read: () => Promise<Usage>) => async (force: boolean): Promise<Usage> => {
    const file = path.join(storage, `${key}-v2.json`);
    await fs.mkdir(storage, { recursive: true });
    if (!force) {
      try {
        const saved: Usage = JSON.parse(await fs.readFile(file, 'utf8'));
        if (Array.isArray(saved.limits) && Date.now() - saved.measuredAt < Math.max(minMs, intervalMs()) - 5_000) return saved;
      } catch { /* 캐시 없음 */ }
    }
    const usage = await read();
    await fs.writeFile(file, JSON.stringify(usage));
    return usage;
  };

  const source = (name: string, icon: string, setting: string, priority: number, read: Source['read'], available?: Source['available']): Source => {
    const item = vscode.window.createStatusBarItem(`afterburn.${icon}`, vscode.StatusBarAlignment.Right, priority);
    item.command = 'afterburn.refresh';
    context.subscriptions.push(item);
    return { name, icon, setting, item, read, available };
  };
  const sources = [
    source('Claude Code', 'claude', 'showClaude', 99.99, cached('claude', 0, () => readClaude(claudeExe(), storage))),
    source('Codex', 'openai', 'showCodex', 99.98, () => readCodex()),
    // 공식 권장 간격이 없어 최소 15분으로 여유 있게 잡는다.
    source('Antigravity', 'rocket', 'showAntigravity', 99.97,
      cached('antigravity', 15 * 60_000, () => readAntigravity(agyExe(), storage)), () => existsSync(agyExe())),
  ];

  const visible = (s: Source) => config().get<boolean>(s.setting, true) && (s.available?.() ?? true);

  function render(s: Source): void {
    if (!visible(s)) return s.item.hide();
    const now = Date.now();
    const m = messages(config().get<string>('language', 'en'), vscode.env.language);
    const failure = s.error === undefined ? undefined
      : s.error instanceof UsageError ? s.error.text(m)
      : s.error instanceof Error ? s.error.message : String(s.error);
    s.item.name = m.usage(s.name);
    const worst = worstPercent(s.usage, now) ?? 0;
    s.item.text = statusText(s.icon, s.usage, now);
    const color = config().get<boolean>('colorIcons', true) ? COLORS[s.icon] : undefined;
    const warn = config().get<number>('warnPercent', 80), error = config().get<number>('errorPercent', 95);
    const md = new vscode.MarkdownString(tooltip({ name: s.name, icon: s.icon, color, warn, error }, s.usage, failure, now, m), true);
    md.supportHtml = true;
    md.isTrusted = { enabledCommands: ['afterburn.refresh', 'workbench.action.openSettings'] };
    s.item.tooltip = md;
    s.item.backgroundColor =
      worst >= error ? new vscode.ThemeColor('statusBarItem.errorBackground')
      : worst >= warn ? new vscode.ThemeColor('statusBarItem.warningBackground')
      : undefined;
    // 경고 배경 위에서는 글자가 묻히지 않게 테마가 정한 색에 맡긴다.
    s.item.color = s.item.backgroundColor ? undefined : color;
    s.item.show();
  }

  async function update(s: Source, force: boolean): Promise<void> {
    if (visible(s) && (force || !s.halted)) {
      try {
        s.usage = await s.read(force);
        s.error = undefined;
        s.halted = false;
      } catch (e) {
        // 실패해도 마지막 값은 남긴다. 툴팁에 측정 시각과 오류가 함께 보인다.
        s.error = e;
        s.halted = isBilled(e);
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
      sources.forEach(render);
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
