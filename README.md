# Embedded

A neon, touch-friendly mind map for planning software, built to hand off to AI.
One web app (`app/index.html`) runs on **Windows desktop** (Chrome/Edge) and inside a thin **iOS/iPadOS** app.
Phone ↔ desktop sharing uses **a folder you already sync** (OneDrive, iCloud Drive, …). There are no servers and no exporting.
**Any AI** you already pay for can read and edit maps through that folder or the included MCP server.

```
Embedded/
  app/index.html                 the whole app (desktop + iOS share this file)
  ios/                           iOS wrapper: SwiftUI + WKWebView + native folder bridge (XcodeGen spec)
  mcp/embedded-mcp.mjs            MCP server for Claude / Codex / Cursor / VS Code …  (Node 18+, no dependencies)
  .github/workflows/ios-testflight.yml   builds + uploads to TestFlight on GitHub's Macs (no Mac needed)
  PRIVACY.md                     privacy policy (App Store requires a URL to one)
  HANDOFF.md                     status + next steps for whoever (or whichever Claude) picks this up
```

## Desktop (Windows)

Double-click `app/index.html`, which opens it in Edge or Chrome. Pin the tab, or use Edge's **⋯ → Apps → Install this site as an app** for a window of its own.
Everything autosaves in the browser. **⋯ → Wipe all data** clears it.

## Sync phone ↔ desktop (no servers)

1. **Desktop:** Share icon (top right) → **Link a sync folder…** → pick or create a folder inside OneDrive or iCloud Drive (for example `OneDrive\Embedded`).
2. **iPhone/iPad:** same menu → **Link a sync folder…** → pick the same folder in the Files picker (OneDrive appears there once the OneDrive iOS app is installed).
3. Both sides now read and write `embedded.json` in that folder. Changes show up on the other device as soon as the provider syncs the file, usually seconds.

Notes: boards merge per board, and the most recently edited board wins. Avoid editing the *same board* on two devices at the same moment. After a browser restart, desktop may ask you to click **Reconnect** once (a browser security rule).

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

## iOS without a Mac (GitHub Actions → TestFlight)

1. **Put this folder in a GitHub repo** (private is fine; macOS build minutes count against your free allowance). If you publish `PRIVACY.md`, a public repo or GitHub Pages gives you the privacy-policy URL Apple requires.
2. **Apple Developer → Identifiers:** register an App ID with your bundle ID (for example `com.yourname.embedded`).
3. **App Store Connect → Apps → +:** create the app with that bundle ID. Set it as free, available in all territories.
4. **App Store Connect → Users and Access → Integrations → App Store Connect API:** create a key with the **Admin** role (needed for cloud-managed signing). Download the `.p8` and note the Key ID and Issuer ID.
5. **GitHub repo → Settings → Secrets and variables → Actions:**
   - Variable `BUNDLE_ID`: your bundle ID
   - Secrets `TEAM_ID`, `ASC_KEY_ID`, `ASC_ISSUER_ID`, and `ASC_KEY_P8_BASE64` (PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("AuthKey_XXXX.p8"))`)
6. **Actions → "iOS → TestFlight" → Run workflow.** It takes about 10–20 minutes. Apple then processes the build for another 5–30 minutes, and it appears in TestFlight.
7. Install the **TestFlight** app on your iPhone and test. Internal testers need no review.
8. **Submit for review** in App Store Connect. You'll need:
   - screenshots (6.9" iPhone and 13" iPad)
   - description and keywords
   - privacy policy URL
   - App Privacy answer: **"Data Not Collected"**
   - age rating
   Review usually takes about 24–48 hours.

Also change `PRODUCT_BUNDLE_IDENTIFIER` in `ios/project.yml` to match, so local builds agree with CI.
(`ios/ci_scripts/ci_post_clone.sh` is there if you ever set up Xcode Cloud from a Mac instead.)

## Moving to another PC

```
git clone <your repo>    # or copy the Embedded folder
```
Then open `HANDOFF.md`. It tells Claude (or you) what's done, what's untested and what's next.
