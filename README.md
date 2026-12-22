# Afterburn

Claude Code, Codex, Antigravity의 한도 사용률을 VS Code 상태바에 아이콘과 숫자 하나로 표시합니다. 한도가 여러 개면 가장 많이 찬 값을 보여주고, 나머지는 툴팁에 나옵니다.

- **Claude**: Claude Code의 `/usage` 명령을 실행해 읽습니다. 모델을 호출하지 않습니다.
- **Codex**: `~/.codex/sessions` 의 최신 기록에서 읽습니다. 마지막으로 Codex를 쓴 시점의 값입니다.
- **Antigravity**: 공식 CLI의 `agy usage --json` 명령(1.5.22 이상)을 최소 15분 간격으로 실행해 읽습니다. `agy`가 없으면 표시하지 않고, `afterburn.showAntigravity`로 끌 수 있습니다.

로그인 토큰은 읽지 않습니다. 항목을 클릭하면 새로고침하고, 설정은 `afterburn` 로 찾습니다.

## 설치

1. [Releases](https://github.com/OnDevDev/afterburn-vscode/releases) 페이지에서 `.vsix` 파일을 받습니다.
2. VS Code 확장 탭의 `···` 메뉴에서 **VSIX에서 설치**를 누르고 파일을 고릅니다.

Claude 사용량에는 로그인된 Claude Code 확장이, Codex 사용량에는 이 PC에서 Codex를 쓴 기록이 필요합니다.
Windows에서만 동작을 확인했습니다.

## 개발

    npm install
    npm test
    npm run package

## 라이선스

MIT. Anthropic, OpenAI, Google과 무관한 비공식 확장입니다.
