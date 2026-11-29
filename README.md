# Embedded

A neon, touch-friendly mind map for planning software, built to hand off to AI.
One app, two platforms: an **installable Windows app** and an **iPhone/iPad** app, both
running the same single-file web app (`app/index.html`).
Phone ↔ desktop sharing uses **a folder you already sync** (OneDrive, iCloud Drive, …). There are no servers and no exporting.
**Any AI** you already pay for can read and edit maps through that folder or the included MCP server.

→ **[How to use Embedded](https://justinlevi-dev.github.io/Embedded/tutorial.html)** — the full guide to every
tool in the app, on Windows and on iPhone or iPad. It's also in the app itself, under the share icon → Help.

```
Embedded/
  app/index.html                 the whole app (Windows + iOS share this file)
  desktop/                       Windows app: Electron shell, installer, auto-update
  ios/                           iOS wrapper: SwiftUI + WKWebView + native folder bridge (XcodeGen spec)
  mcp/embedded-mcp.mjs            MCP server for Claude / Codex / Cursor / VS Code …  (Node 18+, no dependencies)
  docs/index.html                privacy policy page served by GitHub Pages
  docs/tutorial.html             the full how-to guide, also served by GitHub Pages
  .github/workflows/ios-testflight.yml    builds + uploads to TestFlight on GitHub's Macs (no Mac needed)
  .github/workflows/windows-release.yml   builds the Windows installer + publishes it to Releases
  PRIVACY.md                     privacy policy (App Store requires a URL to one)
  RELEASE.md                     step-by-step App Store publishing walkthrough
```

## Desktop (Windows)

Embedded installs as a normal Windows application.

1. Download **`Embedded-Setup-<version>.exe`** from the
   [Releases page](https://github.com/justinlevi-dev/Embedded/releases).
2. Run it. The installer lets you choose the folder, and creates Start menu and
   desktop shortcuts. It installs for the current user, so **no administrator prompt**.
3. Uninstall any time from **Settings → Apps → Installed apps → Embedded**, or from the
   Start menu entry.

**Updates install themselves.** On launch the app checks the Releases page; a new version
downloads in the background and offers to restart. Your boards are never touched by an
update. Check manually with **Help → Check for Updates…**.

> Windows SmartScreen will warn the first time you run the installer, because it isn't
> code-signed (a certificate costs a few hundred dollars a year). Click **More info →
> Run anyway**. Signing can be added later without changing anything else.

Uninstalling leaves your boards in place, so reinstalling picks up where you left off. To
remove everything, use **⋯ → Wipe all data** in the app before uninstalling.

### Running from source, or building the installer yourself

```powershell
cd desktop
npm install
npm start          # run the app from source
npm run dist       # build dist/Embedded-Setup-<version>.exe
```

## Sync phone ↔ desktop (no servers)

1. **Desktop:** Share icon (top right) → **Link a sync folder…** → pick or create a folder inside OneDrive or iCloud Drive (for example `OneDrive\Embedded`).
2. **iPhone/iPad:** same menu → **Link a sync folder…** → pick the same folder in the Files picker (OneDrive appears there once the OneDrive iOS app is installed).
3. Both sides now read and write `embedded.json` in that folder. Changes show up on the other device as soon as the provider syncs the file, usually seconds.

Notes: boards merge per board, and the most recently edited board wins. Avoid editing the *same board* on two devices at the same moment.

In the **installed Windows app** the folder stays linked across restarts. If you instead open `app/index.html` in a browser tab, the browser forgets the permission each restart and the app asks you to click **Reconnect** once — a browser security rule the installed app isn't subject to.

## AI access (uses each person's own AI subscription)

When a folder is linked, the app also writes **`embedded-for-ai.md`**, a structured description of every board with a reading guide for AI agents. Three routes:

| Route | Works with | How |
|---|---|---|
| **MCP server** (read + edit, live) | Claude Desktop, Claude Code, Codex CLI, Cursor, VS Code Copilot, any MCP client | see below |
| **Folder access** (read + edit) | Any coding agent that can open files: Claude Code, Codex, Cursor, Copilot, Windsurf… | point it at the sync folder; it reads the `.md` and edits `embedded.json`, and the app reloads live |
| **Copy / paste** | ChatGPT, Grok, Gemini, any chat app | Share → **Copy this board for AI**, then paste |

### MCP setup

Needs Node.js 18+ (`winget install OpenJS.NodeJS.LTS`).

**Claude Desktop:** Settings → Developer → Edit config, add:
```json
{
  "mcpServers": {
    "embedded": {
      "command": "node",
      "args": ["C:\\path\\to\\Embedded\\mcp\\embedded-mcp.mjs", "C:\\Users\\you\\OneDrive\\Embedded"]
    }
  }
}
```
**Claude Code:**
```
claude mcp add embedded -- node "C:\path\to\Embedded\mcp\embedded-mcp.mjs" "C:\Users\you\OneDrive\Embedded"
```
**Codex CLI / Cursor / VS Code:** add the same `node <server> <folder>` command as a stdio MCP server in their MCP settings.

Tools: `list_boards`, `read_board`, `create_board`, `add_topic`, `add_outline`, `update_topic`, `delete_topic`, `connect`, `update_connection`, `delete_connection`, `add_summary`.

ChatGPT's and Grok's consumer apps don't launch local MCP servers, so use copy/paste with them, or an agent that has folder access.

## iOS (iPhone and iPad)

The iOS app is the same `app/index.html` inside a thin SwiftUI + WKWebView wrapper, with a
native bridge for the Files picker, folder sync, the share sheet and the clipboard.

It is built on GitHub's macOS runners by `.github/workflows/ios-testflight.yml` and uploaded
straight to TestFlight, so **no Mac is needed** at any point.

→ **[RELEASE.md](RELEASE.md)** is the full walkthrough: Apple identifiers, the App Store
Connect API key, the repo secrets, TestFlight, screenshots and submitting for review.

(`ios/ci_scripts/ci_post_clone.sh` is there if you ever set up Xcode Cloud from a Mac instead.)
