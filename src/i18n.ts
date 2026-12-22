const en = {
  weekly: 'Weekly', all: 'all models',
  days: (n: number) => `${n}d`, hours: (n: number) => `${n}h`, minutes: (n: number) => `${n}m`,
  reset: 'reset', noLimits: 'No limits to show right now.',
  updatedNow: 'Updated just now', updatedAgo: (t: string) => `Updated ${t} ago`,
  refresh: 'Refresh', settings: 'Settings', usage: (name: string) => `${name} usage`,
  billed: 'The usage command was handled as a model call, so automatic refresh has stopped.',
  runFailed: 'Could not run the command',
  claudeNotFound: 'Claude Code extension not found. Set the executable path in afterburn.claudePath.',
  claudeNoLimits: 'Claude Code returned no limits. Check that you are signed in and up to date.',
  codexNoSessions: 'No Codex session history found.',
  codexNoLimits: 'No limits in recent Codex history. They appear after you use Codex once.',
  agyUnreadable: 'Could not read the Antigravity response. Check that agy is 1.5.22 or later.',
  agyNoLimits: 'Antigravity returned no limits. Check that you are signed in.',
};
export type Messages = typeof en;

const ko: Messages = {
  weekly: '주간', all: '전체',
  days: n => `${n}일`, hours: n => `${n}시간`, minutes: n => `${n}분`,
  reset: '초기화됨', noLimits: '현재 표시할 한도가 없습니다.',
  updatedNow: '방금 기준', updatedAgo: t => `${t} 전 기준`,
  refresh: '새로고침', settings: '설정', usage: name => `${name} 사용량`,
  billed: '사용량 조회가 모델 호출로 처리되어 자동 새로고침을 멈췄습니다.',
  runFailed: '명령을 실행하지 못했습니다',
  claudeNotFound: 'Claude Code 확장을 찾지 못했습니다. afterburn.claudePath에 실행 파일 경로를 넣어 주세요.',
  claudeNoLimits: 'Claude Code가 한도 정보를 주지 않았습니다. 로그인 상태와 버전을 확인하세요.',
  codexNoSessions: 'Codex 세션 기록이 없습니다.',
  codexNoLimits: '최근 Codex 기록에 한도 정보가 없습니다. Codex를 한 번 사용하면 나타납니다.',
  agyUnreadable: 'Antigravity 응답을 읽지 못했습니다. agy가 1.5.22 이상인지 확인하세요.',
  agyNoLimits: 'Antigravity가 한도 정보를 주지 않았습니다. 로그인 상태를 확인하세요.',
};

const ja: Messages = {
  weekly: '週間', all: '全体',
  days: n => `${n}日`, hours: n => `${n}時間`, minutes: n => `${n}分`,
  reset: 'リセット済み', noLimits: '現在表示できる上限はありません。',
  updatedNow: 'たった今更新', updatedAgo: t => `${t}前に更新`,
  refresh: '更新', settings: '設定', usage: name => `${name} 使用量`,
  billed: '使用量の取得がモデル呼び出しとして処理されたため、自動更新を停止しました。',
  runFailed: 'コマンドを実行できませんでした',
  claudeNotFound: 'Claude Code 拡張機能が見つかりません。afterburn.claudePath に実行ファイルのパスを設定してください。',
  claudeNoLimits: 'Claude Code から上限情報を取得できませんでした。ログイン状態とバージョンを確認してください。',
  codexNoSessions: 'Codex のセッション履歴がありません。',
  codexNoLimits: '最近の Codex 履歴に上限情報がありません。Codex を一度使用すると表示されます。',
  agyUnreadable: 'Antigravity の応答を読み取れませんでした。agy が 1.5.22 以降か確認してください。',
  agyNoLimits: 'Antigravity から上限情報を取得できませんでした。ログイン状態を確認してください。',
};

const zhCn: Messages = {
  weekly: '每周', all: '全部',
  days: n => `${n}天`, hours: n => `${n}小时`, minutes: n => `${n}分钟`,
  reset: '已重置', noLimits: '目前没有可显示的限额。',
  updatedNow: '刚刚更新', updatedAgo: t => `${t}前更新`,
  refresh: '刷新', settings: '设置', usage: name => `${name} 用量`,
  billed: '用量查询被当作模型调用处理，已停止自动刷新。',
  runFailed: '无法运行命令',
  claudeNotFound: '未找到 Claude Code 扩展。请在 afterburn.claudePath 中设置可执行文件路径。',
  claudeNoLimits: 'Claude Code 未返回限额信息。请检查登录状态和版本。',
  codexNoSessions: '没有 Codex 会话记录。',
  codexNoLimits: '最近的 Codex 记录中没有限额信息。使用一次 Codex 后即可显示。',
  agyUnreadable: '无法读取 Antigravity 的响应。请确认 agy 为 1.5.22 或更高版本。',
  agyNoLimits: 'Antigravity 未返回限额信息。请检查登录状态。',
};

export const LOCALES: Record<string, Messages> = { en, ko, ja, 'zh-cn': zhCn };

/** `auto` 는 VS Code 표시 언어를 따르고, 번역이 없으면 영어를 쓴다. */
export function messages(setting: string, vscodeLanguage: string): Messages {
  const lang = (setting === 'auto' ? vscodeLanguage : setting).toLowerCase();
  return LOCALES[lang] ?? LOCALES[lang.split('-')[0]] ?? en;
}

type ErrorKey = { [K in keyof Messages]: Messages[K] extends string ? K : never }[keyof Messages];

/** 문구 대신 키를 들고 다녀서, 언어를 바꾸면 이미 난 오류도 새 언어로 보인다. */
export class UsageError extends Error {
  constructor(readonly key: ErrorKey, readonly detail?: string) {
    super(en[key] + (detail ? `: ${detail}` : ''));
  }
  text(m: Messages): string {
    return m[this.key] + (this.detail ? `: ${this.detail}` : '');
  }
}
