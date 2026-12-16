# Claude Code setup for the Dekora redesign

Do this once, before pasting the prompt. Everything here goes into the **root of the repo**.

## 1. Copy these files into the repo root
From `design-handoff/claude-setup/` copy:
| File / folder | What it does |
|---|---|
| `CLAUDE.md` | Project guide Claude Code reads at the start of every session. If the repo already has a `CLAUDE.md`, paste this content at the top of it. |
| `.claude/skills/` (6 skills) | Dekora-specific skills Claude Code loads automatically when relevant (see table below) |
| `.claude/settings.json` | Turns on the TypeScript language-server plugin for this project. If you already have this file, merge the `enabledPlugins` entry |
| `.mcp.json` | Project MCP servers: Playwright (browser screenshots / checks) and the Angular CLI |

Terminal (from the repo root, macOS/Linux/Git Bash):
```bash
cp -r design-handoff/claude-setup/.claude design-handoff/claude-setup/.mcp.json .
cp design-handoff/claude-setup/CLAUDE.md ./CLAUDE.md   # or merge by hand if one exists
```
Windows PowerShell:
```powershell
Copy-Item -Recurse design-handoff\claude-setup\.claude .
Copy-Item design-handoff\claude-setup\.mcp.json .
Copy-Item design-handoff\claude-setup\CLAUDE.md .
```
Commit them on your `redesign` branch so they stay with the project.

## 2. Skills included (no install needed)
| Skill | Claude uses it for |
|---|---|
| `dekora-business-rules` | Delivery days, Tetovo pickup, cash only, prices and discounts, coins, lettering, DM orders + the tests to write |
| `dekora-design-system` | Tokens, components, phone minimums, the never list |
| `dekora-prototype-port` | Step-by-step porting of each prototype page to Angular + page map + `extract-page.mjs` helper |
| `dekora-animations` | Exact motion choreography and how to implement it |
| `dekora-owner-dashboard` | Admin shell, roles, orders workflow, product wizard, auto-translation |
| `dekora-visual-check` | Screenshot + pixel-diff of the build vs the preview (`compare.mjs`) |

Check they loaded: in Claude Code type `/` and you should see them, or ask "which skills do you have for this project?". The first time you open the project Claude Code asks you to trust the workspace; accept, or project skills and MCP servers won't load.

## 3. Plugins (inside Claude Code)
Recommended:
```
/plugin install typescript-lsp@claude-plugins-official
```
TypeScript diagnostics after every edit in the Angular apps (needs `typescript-language-server` on your PATH: `npm i -g typescript-language-server typescript`).

Optional:
- A **C# language server** plugin for the .NET API: open `/plugin` → Discover and search "csharp"; install the official one if listed.
- `/plugin install code-review@claude-plugins-official` to review each phase before you merge.

**Do not install `frontend-design`** for this project. It pushes Claude to invent its own distinctive look (it even discourages cream backgrounds), but here the design is already decided and must be copied exactly.

If a plugin isn't found: `/plugin marketplace update claude-plugins-official`, then retry.

## 4. MCP servers (from `.mcp.json`)
Claude Code asks you to approve project MCP servers the first time; approve both.
- **playwright**: lets Claude open the website previews and your running app, click through them and take screenshots. Used by the visual-check skill.
- **angular-cli**: Angular's own MCP server (build, test, dev server, official examples and docs for Angular 21 signals). Requires Node 20+.

Check with `/mcp` inside Claude Code.

## 5. One-time packages for the visual check
```bash
npm i -D playwright pixelmatch pngjs
npx playwright install chromium
```

## 6. Start
Paste `design-handoff/CLAUDE_CODE_PROMPT.md` into Claude Code.
