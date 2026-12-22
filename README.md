# Afterburn

English | [한국어](https://github.com/OnDevDev/afterburn-vscode/blob/main/README.ko.md)

Shows how much of your Claude Code, Codex and Antigravity limits you have used, as one icon and one number per tool in the VS Code status bar. When a tool has several limits, the number is the fullest one and the tooltip lists the rest, leaving out limits you have not started using.

- **Claude**: runs Claude Code's `/usage` command. It does not call a model.
- **Codex**: reads the latest records in `~/.codex/sessions`, so the value is from the last time you used Codex on this PC.
- **Antigravity**: runs the official CLI command `agy usage --json` (1.5.22 or later) at most every 15 minutes, plus when you refresh by hand. Hidden when `agy` is not installed. Turn it off with `afterburn.showAntigravity`.

Afterburn does not read your login tokens. Click an item to refresh it. Search for `afterburn` in Settings to configure it.

The tooltip is in English by default. Set `afterburn.language` to Korean, Japanese or Simplified Chinese, or to `auto` to follow VS Code.

## Install

### From a file

1. Download the `.vsix` file from [Releases](https://github.com/OnDevDev/afterburn-vscode/releases).
2. In the VS Code Extensions view, open the `···` menu, choose **Install from VSIX**, and pick the file.
3. If nothing appears in the status bar, run `Developer: Reload Window` from the Command Palette.

### From the command line (Windows PowerShell)

Downloads and installs the latest release. Run it again to update.

```powershell
$url = (irm https://api.github.com/repos/OnDevDev/afterburn-vscode/releases/latest).assets.browser_download_url | ? { $_ -like '*.vsix' } | select -First 1
iwr $url -OutFile "$env:TEMP\afterburn.vsix" -UseBasicParsing
code --install-extension "$env:TEMP\afterburn.vsix" --force
```

### From source

Requires Git and Node.js 22 or later.

```
git clone https://github.com/OnDevDev/afterburn-vscode.git
cd afterburn-vscode
npm ci
npm run package -- -o afterburn.vsix
code --install-extension afterburn.vsix --force
```

### Requirements

You only need the tools you use, installed and signed in. Turn the others off in Settings.

| Tool | Needs | Setting |
|---|---|---|
| Claude | The Claude Code VS Code extension (with only the CLI, set `afterburn.claudePath` to the executable) | `afterburn.showClaude` |
| Codex | Codex used at least once on this PC | `afterburn.showCodex` |
| Antigravity | `agy` CLI 1.5.22 or later | `afterburn.showAntigravity` |

Only tested on Windows.

## Development

    npm install
    npm test
    npm run package

### Releasing

`npm version` bumps the version, commits, and tags. Pushing the tag makes GitHub Actions test, build and publish to Releases.

    npm version patch
    git push --follow-tags

## License

MIT. Unofficial, and not affiliated with Anthropic, OpenAI or Google.
