# Afterburn

[English](README.md) | 한국어

Claude Code, Codex, Antigravity의 한도 사용률을 VS Code 상태바에 아이콘과 숫자 하나로 표시합니다. 한도가 여러 개면 가장 많이 찬 값을 보여주고, 나머지는 툴팁에 나옵니다. 아직 쓰지 않은 한도는 숨깁니다.

- **Claude**: Claude Code의 `/usage` 명령을 실행해 읽습니다. 모델을 호출하지 않습니다.
- **Codex**: `~/.codex/sessions` 의 최신 기록에서 읽습니다. 마지막으로 Codex를 쓴 시점의 값입니다.
- **Antigravity**: 공식 CLI의 `agy usage --json` 명령(1.5.22 이상)을 최소 15분 간격으로 실행해 읽습니다. `agy`가 없으면 표시하지 않고, `afterburn.showAntigravity`로 끌 수 있습니다.

로그인 토큰은 읽지 않습니다. 항목을 클릭하면 새로고침하고, 설정은 `afterburn` 으로 찾습니다.

툴팁은 기본이 영어입니다. `afterburn.language` 에서 한국어, 일본어, 중국어(간체)로 바꾸거나 `auto` 로 VS Code 언어를 따르게 할 수 있습니다.

## 설치

### 파일로 설치

1. [Releases](https://github.com/OnDevDev/afterburn-vscode/releases)에서 `.vsix` 파일을 받습니다.
2. VS Code 확장 탭의 `···` 메뉴에서 **VSIX에서 설치**를 누르고 파일을 고릅니다.
3. 상태바에 보이지 않으면 명령 팔레트에서 `Developer: Reload Window`를 실행합니다.

### 명령으로 설치 (Windows PowerShell)

최신 릴리스를 받아 바로 설치합니다. 업데이트할 때도 같은 명령을 씁니다.

```powershell
$url = (irm https://api.github.com/repos/OnDevDev/afterburn-vscode/releases/latest).assets.browser_download_url | ? { $_ -like '*.vsix' } | select -First 1
iwr $url -OutFile "$env:TEMP\afterburn.vsix" -UseBasicParsing
code --install-extension "$env:TEMP\afterburn.vsix" --force
```

### 소스에서 설치

Git과 Node.js 22 이상이 필요합니다.

```
git clone https://github.com/OnDevDev/afterburn-vscode.git
cd afterburn-vscode
npm ci
npm run package -- -o afterburn.vsix
code --install-extension afterburn.vsix --force
```

### 필요한 것

설치되어 있고 로그인된 도구만 있으면 됩니다. 쓰지 않는 도구는 설정에서 끄세요.

| 도구 | 조건 | 표시 설정 |
|---|---|---|
| Claude | Claude Code VS Code 확장 (CLI만 있으면 `afterburn.claudePath`에 실행 파일 경로 지정) | `afterburn.showClaude` |
| Codex | 이 PC에서 Codex를 한 번 이상 사용한 기록 | `afterburn.showCodex` |
| Antigravity | `agy` CLI 1.5.22 이상 | `afterburn.showAntigravity` |

Windows에서만 동작을 확인했습니다.

## 개발

    npm install
    npm test
    npm run package

### 릴리스

`npm version` 이 버전을 올려 커밋하고 태그를 만듭니다. 태그를 푸시하면 GitHub Actions가 테스트하고 빌드해 Releases에 올립니다.

    npm version patch
    git push --follow-tags

## 라이선스

MIT. Anthropic, OpenAI, Google과 무관한 비공식 확장입니다.
