# Shipping Embedded to the App Store (no Mac required)

A start-to-finish checklist for a first-time App Store publisher.
Everything here is done from Windows, a browser, and an iPhone. The iOS build itself
runs on GitHub's rented macOS machines via `.github/workflows/ios-testflight.yml`.

Tick the boxes as you go. **Phases 1–5 are one-time setup.** After that, shipping an
update is just "push a tag, wait, release".

---

## Phase 0 — What you need before starting

- [ ] **Apple Developer Program membership**, active and paid ($99/year).
      Check at <https://developer.apple.com/account>. A free Apple ID is *not* enough
      to publish — paid membership is required for TestFlight and the App Store.
- [ ] **A GitHub account** (free).
- [ ] **An iPhone** to test on (iOS 16 or later — that's the app's deployment target).
- [ ] Decide on your **app name** (see [Naming](#naming) — it must be globally unique).

Bundle ID for this project is already set to **`com.embeddedapp.embedded`** in
`ios/project.yml`. Changing it later means a new app record, so keep it as is.

---

## Phase 1 — GitHub repo

The repo does three jobs: it stores the code, it runs the macOS build, and (because it's
public) it hosts the privacy-policy and support URLs Apple requires.

- [ ] Sign in to the GitHub CLI:
      `gh auth login` → GitHub.com → HTTPS → authenticate in browser.
- [ ] Create the repo and push:
      `gh repo create Embedded --public --source=. --remote=origin --push`
- [ ] Note the two URLs Apple will ask for. Both work the moment the repo is public,
      with no extra setup:
      - **Privacy policy:** `https://github.com/<you>/Embedded/blob/main/PRIVACY.md`
      - **Support URL:** `https://github.com/<you>/Embedded`

> GitHub renders `PRIVACY.md` as a normal web page at that URL, which is all Apple
> requires. Optional polish: **Settings → Pages** → Deploy from branch `main` `/ (root)`
> gives you a tidier `https://<you>.github.io/Embedded/` instead — but a plain `.md` file
> needs Jekyll front matter to render there, so the `blob` URL above is the safe default.

> Public repos get **unlimited free Actions minutes, including macOS runners**. Private
> repos bill macOS at a 10× multiplier against the free 2,000 minutes/month, which is
> roughly 10–13 builds a month. That's why public is the recommended choice here.

---

## Phase 2 — Apple identifiers and keys

Three values from Apple get stored in GitHub so the build can sign itself and upload.

### 2a. Team ID

- [ ] <https://developer.apple.com/account> → **Membership details** → copy **Team ID**
      (10 characters, e.g. `A1B2C3D4E5`).

### 2b. Register the App ID

- [ ] <https://developer.apple.com/account/resources/identifiers/list> → **+**
- [ ] **App IDs** → Continue → **App** → Continue
- [ ] Description: `Embedded`
- [ ] Bundle ID: **Explicit** → `com.embeddedapp.embedded`
- [ ] Leave all capabilities **off** (the app needs none) → Continue → Register

### 2c. App Store Connect API key

This is what lets the GitHub build upload without a Mac and without you handling
certificates by hand.

- [ ] <https://appstoreconnect.apple.com> → **Users and Access** → **Integrations** tab
      → **App Store Connect API** → **Team Keys** → **+**
- [ ] Name: `GitHub Actions`
- [ ] Access: **Admin**  ← required; "Developer" cannot create signing certificates
- [ ] Generate, then **Download the `.p8` file**.
      ⚠️ You can only download it **once**. Keep it somewhere safe and private.
- [ ] Copy the **Key ID** (10 chars) and the **Issuer ID** (a long UUID, shown above the key list).

> The `.p8` is a signing credential. Never commit it — `.gitignore` already blocks `*.p8`.

---

## Phase 3 — Put those values into GitHub

Base64-encode the key (PowerShell, from the folder holding the `.p8`):

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("AuthKey_XXXXXXXXXX.p8")) | Set-Clipboard
```

Then in the repo → **Settings → Secrets and variables → Actions**:

- [ ] **Variables** tab → New variable → `BUNDLE_ID` = `com.embeddedapp.embedded`
- [ ] **Secrets** tab → New secret → `TEAM_ID` = your 10-char Team ID
- [ ] `ASC_KEY_ID` = the Key ID
- [ ] `ASC_ISSUER_ID` = the Issuer ID
- [ ] `ASC_KEY_P8_BASE64` = the base64 blob from the command above

Names must match exactly — the workflow reads them verbatim.

---

## Phase 4 — Create the app record in App Store Connect

- [ ] <https://appstoreconnect.apple.com> → **Apps** → **+** → **New App**
- [ ] Platform: **iOS**
- [ ] Name: your chosen name (30 chars max, globally unique)
- [ ] Primary language, Bundle ID: pick `com.embeddedapp.embedded` from the list
      (it appears because of Phase 2b)
- [ ] SKU: any private string, e.g. `embedded-001`
- [ ] User Access: Full Access → Create
- [ ] **Pricing and Availability** → Price: **Free** → all territories
- [ ] **App Privacy** → Get Started → answer **"No, we do not collect data from this app"**
      → Publish. (This matches `PRIVACY.md`: no servers, no analytics, no tracking.)

---

## Phase 5 — First build → TestFlight

- [ ] Repo → **Actions** → **iOS → TestFlight** → **Run workflow** → Run.
- [ ] Watch it. ~10–20 minutes. If it fails, see [Troubleshooting](#troubleshooting).
- [ ] When it goes green, App Store Connect → your app → **TestFlight**. The build
      shows as **Processing** for another 5–30 minutes, then becomes available.
- [ ] If asked about **export compliance**, it should not ask — `ITSAppUsesNonExemptEncryption: false`
      is already in the Info.plist. If it does, answer that you use no encryption.
- [ ] Install **TestFlight** from the App Store on your iPhone, sign in with your Apple ID.
      As the account holder you're automatically an internal tester — **no review needed**.
- [ ] Install the build and test it.

### What to actually test on the device

These are the paths that have never run on real hardware:

- [ ] App launches to the map, no white screen
- [ ] Create topics, nest them, fold, drag — pinch-zoom and two-finger pan
- [ ] Long-press menus, double-tap to edit
- [ ] Share → **Link a sync folder…** → pick an iCloud Drive or OneDrive folder
- [ ] Edit on the phone, confirm `embedded.json` changes on the desktop
- [ ] Edit on the desktop, confirm the phone picks it up within a few seconds
- [ ] Share → **Copy this board for AI** (clipboard)
- [ ] Export PNG (the `shareFile` path) → share sheet appears, image saves
- [ ] Force-quit and relaunch: boards survive, folder stays linked
- [ ] Rotate the device; check both orientations
- [ ] Toggle light/dark theme; status bar stays readable

---

## Phase 6 — Store listing

All of this is in App Store Connect → your app → the **1.0 Prepare for Submission** page.

### Screenshots (the fiddly part)

Required, at these exact pixel sizes, portrait:

| Device family | Size | Pixels (portrait) |
|---|---|---|
| iPhone 6.9" | required | **1290 × 2796** or 1320 × 2868 |
| iPad 13" | required *only if the app supports iPad* | **2064 × 2752** or 2048 × 2732 |

Up to 10 each; 1 is the minimum but 3–5 tells a better story.

The app ships for **iPhone and iPad** (`TARGETED_DEVICE_FAMILY: "1,2"`), so both sets
are required.

**iPhone** — easy. A plain device screenshot (side button + volume up) taken from the
TestFlight build on a 6.9" iPhone is already the exact required size. On a smaller
iPhone, use the DevTools method below instead.

**iPad, without owning an iPad** — the app is a web app, so Chrome renders pixel-for-pixel
what an iPad renders. Chrome DevTools can capture at the exact device resolution:

1. Open `app/index.html` **directly in Chrome** (double-click it — not through any
   preview pane, which blocks storage; the app will tell you if it can't save).
2. Build a board worth showing — the `web` or `api` template is a good starting point.
   Screenshots are marketing: show a full, interesting map, not an empty canvas.
3. `F12` → click the **device toolbar** icon (`Ctrl+Shift+M`).
4. In the dimensions bar pick **Responsive**, then type the size and DPR:

   | Shot | Width × Height | DPR | Captured file |
   |---|---|---|---|
   | iPad 13" portrait | `1032` × `1376` | `2` | 2064 × 2752 ✓ |
   | iPhone 6.9" portrait | `440` × `956` | `3` | 1320 × 2868 ✓ |

5. `⋮` (in the device toolbar, right side) → **Capture screenshot**. The PNG lands in
   Downloads at full resolution — DevTools multiplies by the DPR for you.
6. Check the pixel dimensions in Explorer before uploading. App Store Connect rejects
   anything off by even one pixel.

Repeat for 3–5 views (a full map, a folded branch, the AI export, the node editor).

### Text fields

→ **[LISTING.md](LISTING.md)** has every field written out and checked against Apple's
character limits, plus the App Review notes. Copy from there rather than retyping.

- [ ] **Name** (30 chars) — see [Naming](#naming)
- [ ] **Subtitle** (30 chars) — e.g. `Plan software visually`
- [ ] **Promotional text** (170 chars, editable without review)
- [ ] **Description** (4,000 chars) — what it does, who it's for, the sync and AI story.
      Don't name other companies' trademarks in a way that implies endorsement.
- [ ] **Keywords** (100 chars total, comma-separated, no spaces after commas)
- [ ] **Support URL** — your repo URL
- [ ] **Privacy Policy URL** — your GitHub Pages URL from Phase 1
- [ ] **Category** — Primary: *Productivity*. Secondary optional (*Developer Tools*).
- [ ] **Age rating** — answer the questionnaire; all "none" here gives 4+.
- [ ] **App Review Information** — no sign-in needed, so leave demo account blank.
      Use the notes field: explain it's an offline mind-map tool, that folder sync is
      user-initiated through the Files picker, and that there are no accounts or servers.
- [ ] **Version Release** — "Automatically release this version" is fine for a first app.

---

## Phase 7 — Submit and release

- [ ] On the version page, pick the **Build** you tested in TestFlight.
- [ ] **Add for Review** → **Submit to App Review**.
- [ ] Status goes *Waiting for Review* → *In Review* → *Ready for Distribution*.
      Usually 24–48 hours, often faster.
- [ ] If rejected, Apple explains why in **App Review** messages. Fix, bump the build,
      re-submit. Rejection on a first submission is common and not a problem.
- [ ] Once approved it appears on the App Store within a few hours.

---

## Shipping the Windows app

The Windows side is independent of Apple and has no approval step — you control when a
version goes out.

**One tag ships both platforms.** Pushing `v1.0.0` triggers the iOS build *and* the
Windows build.

1. Bump `version` in `desktop/package.json` (and `MARKETING_VERSION` in `ios/project.yml`
   to match, so the two platforms stay in step).
2. Commit, then `git tag v1.0.1 && git push --tags`.
3. **Actions → Windows → Release** produces `Embedded-Setup-1.0.1.exe` and creates a
   **draft** release.
4. Go to **Releases**, write a short note about what changed, and click
   **Publish release**.

> Step 4 is not optional. `electron-updater` only sees *published* releases, so a draft
> ships to nobody. The draft is deliberate: it gives you a moment to check the installer
> before anyone's app offers to update itself.

Installed copies check the Releases page on launch, download a newer version in the
background, and offer to restart. Nothing touches the user's boards.

### Code signing (optional, costs money)

The installer is unsigned, so Windows SmartScreen shows a "Windows protected your PC"
warning on first run until the file builds reputation. Users click **More info → Run
anyway**. To remove it you need an OV or EV code-signing certificate (roughly
$200–400/year from a CA). With one, add `CSC_LINK` and `CSC_KEY_PASSWORD` as repo
secrets and electron-builder signs automatically — no other change needed.

For a free tool, shipping unsigned is a normal and reasonable choice.

---

## Shipping updates after 1.0

Both platforms ride on one tag. The routine:

1. Make your changes, commit.
2. Bump the version in **both** places so they stay in step:
   - `ios/project.yml` → `MARKETING_VERSION: "1.0.1"`
   - `desktop/package.json` → `"version": "1.0.1"`

   The iOS *build number* comes from the Actions run number automatically — don't touch it.
3. `git tag v1.0.1 && git push --tags` — this fires both workflows.
4. **Windows:** publish the draft release (see above). Done; users update themselves.
5. **iOS:** the new build appears in TestFlight. Test it, then in App Store Connect
   create the new version, select the build, and submit for review.

---

## Naming

The **App Store name must be unique across the entire App Store**, so a common word may
already be taken. You find out when you try to create the app record in Phase 4 — if it's
taken, App Store Connect refuses the name.

Useful to know:
- The **App Store name** (what shoppers see), the **display name** under the icon on the
  home screen (`CFBundleDisplayName` in `ios/project.yml`), and the **bundle ID** are
  three separate things. Only the bundle ID is permanent.
- If `Embedded` is taken, something like `Embedded — Mind Map` or `Embedded Maps` usually
  clears it while keeping `Embedded` as the home-screen name.
- Creating the app record **reserves** the name for you.

---

## Troubleshooting

**Workflow fails at "Install XcodeGen" / `brew install`** — transient Homebrew hiccup;
re-run the job.

**"No signing certificate" / provisioning errors** — the API key almost certainly isn't
**Admin**. A Developer-role key cannot create certificates. Make a new Admin key and
update `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8_BASE64`.

**"No profiles for 'com.embeddedapp.embedded' were found"** — the App ID in Phase 2b
wasn't registered, or `BUNDLE_ID` doesn't match it character for character.

**"Your team has no devices from which to generate a provisioning profile"** — this one
is worded misleadingly: it is *not* asking you to register an iPhone. Look at the error
beside it, which will say *iOS App **Development*** profiles. Automatic signing has chosen
a development identity, and development profiles can only be issued for devices registered
to the team — which a CI runner never has. Telling it `CODE_SIGN_IDENTITY="Apple
Distribution"` instead fails with *"automatically signed for development, but a conflicting
code signing identity has been manually specified"*, because automatic signing will not be
overruled. The fix is to not sign the archive at all: build it with `CODE_SIGNING_ALLOWED=NO`
and let the export step sign it, where `method: app-store-connect` already states the
distribution intent. This is how the workflow is written, and why.

**TestFlight only offers to "Redeem" a code** — nothing is assigned to you. Being the
account holder does *not* make you a tester automatically. In App Store Connect → TestFlight,
create an **Internal Testing** group, add yourself to it, and assign the build. Each new
build must be assigned to the group too; it does not inherit.

**Build shows "Build is not assignable"** — it is still `PROCESSING`. Wait for `VALID`.

**Swift compile errors** — the error text names the file and line; fix, commit, re-run.

**Upload rejected: "bundle version must be higher"** — a build with that number already
exists. Just re-run the workflow; the run number increments.

**Invalid binary / missing icon** — the 1024×1024 icon must have **no alpha channel**.
The bundled `icon-1024.png` is already RGB without alpha.

**Build never leaves "Processing"** — normal up to about an hour. Longer than that,
check email for an Apple rejection notice.

---

## Known review risk: guideline 4.2

Apple rejects apps that are "just a repackaged website". Embedded is a web app in a
`WKWebView`, so this is the one guideline worth preparing for.

What's on your side: the whole app is **bundled in the binary and works fully offline**
(no remote URL is loaded), and it uses genuine native integrations — the Files picker with
security-scoped bookmarks, `NSFileCoordinator` folder sync, the iOS share sheet, the
clipboard, and native alerts.

Put exactly that in the **App Review Information** notes field. It's a straightforward
case, but saying it up front saves a round trip.
