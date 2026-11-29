# Videos — what to make, and how

There are two videos here, and they have different jobs. Treating them as one is how you
end up with something too slick for a reviewer and too long for the store.

| | **Review recording** | **App Preview** |
|---|---|---|
| Who watches it | One Apple reviewer, once | Everyone who opens the store page |
| Required? | **Yes** — the 2.1 message asks for it | Optional |
| Length | 60–120 s | **15–30 s**, enforced |
| Must be | A physical device, current iOS, **starting from launch** | Footage of the app itself |
| Music | No. It adds nothing for a reviewer | Yes, quietly — but see *Sound* below |
| Captions | Plain labels: what is being shown | Short claims: why it matters |
| Where it goes | App Review Information (link or attachment) | Version page → App Previews |

**One recording session feeds both.** Record the long take for the reviewer first, then
record the six short takes for the preview on the demo board while the phone is set up.

Put the effort into the App Preview. It is the one a prospective user sees, it plays before
the screenshots, and it is where music and captions earn their place. The review recording
should look like what it is: the real app, on a real phone, doing what the notes say.

---

## 1. Capture

There is no Mac here, so capture is the iPhone's own screen recorder. That is also exactly
what Apple means by "captured on a physical device".

**Before recording**

- Install **1.0.7** from TestFlight. Check the bottom toolbar: all nine buttons should be
  fully on screen. (Before 1.0.7 the first and last were cut off on every iPhone.)
- Turn on a Focus / Do Not Disturb so no banner lands mid-take. Charge the phone, connect
  to Wi-Fi, lock rotation.
- Settings → Control Centre → add **Screen Recording**. Long-press the record button and
  make sure the **microphone is off**.
- For the **review recording**: delete and reinstall the app first, so it opens on the
  welcome board exactly as the reviewer's copy will.
- For the **App Preview**: load the demo board the store screenshots use. Send
  `tools/demo-board.json` to the phone (iCloud Drive or AirDrop to Files), then share menu
  → **Import backup…**. The preview then matches the screenshots beside it.

**While recording**

- Rehearse the route twice before recording it once.
- Move slowly and **hold still for a full second after every action**. Those pauses are
  where the cuts and the captions go. A take that feels too slow is the right speed.
- iOS does not draw your touches into a recording. Don't fight it — the captions say what
  was tapped.
- Start recording on the **home screen**, then tap the icon. Apple asks for the launch.

**Getting it to the PC**: plug in by USB and import with the Windows Photos app, or let
iCloud Photos / OneDrive carry it. Don't send it through a chat app — they recompress.

---

## 2. Edit

**Use DaVinci Resolve (free).** It is the only free editor on Windows that will give you a
timeline in the phone's own shape — **886 × 1920**, which is what App Store Connect accepts
for every current iPhone — plus real title tools, audio fades, and an export with no
watermark and no account. It is more program than this job needs; budget an hour to find
your way around it, and you will only use four things: cut, text, audio fade, export.

Not recommended, and why:

- **Clipchamp** (already on Windows 11) and most "easy" editors only offer preset shapes
  such as 9:16. A phone screen is 9:19.5, so they either crop the app or add bars, and
  App Store Connect rejects files that are not exactly an accepted size.
- **iMovie on the iPhone/iPad** only makes 16:9 films. Same problem, worse.
- **CapCut** is fast and its auto-captions are good, but read its current terms before
  using its music or templates for a commercial listing, and check the export is the
  size you need before investing an evening in it.

**In Resolve**

1. *File → Project Settings → Master Settings*: timeline resolution **Custom, 886 × 1920**,
   timeline frame rate **30**. Set this **before** importing anything; the frame rate
   locks once footage is on the timeline.
2. iPhone recordings have a variable frame rate, which Resolve handles badly (stutter,
   drifting audio). If playback looks uneven, convert the clip first with the *Conform*
   command in section 4.
3. Cut on the pauses. Speed up typing 2–3× (right-click → *Change Clip Speed*); nobody
   needs to watch a keyboard.
4. Captions: *Effects → Titles → Text*. One typeface, one size, one position — the lower
   third, clear of the bottom toolbar. White on a 60% black rounded bar reads over
   anything. Keep each on screen at least two seconds.
5. Music on its own track, faded in and out over one second, low enough that you would
   not notice it stop.
6. *Deliver*: MP4, H.264, 886 × 1920, 30 fps, quality restricted to about **10,000 Kb/s**,
   audio AAC. Then run the *Conform for Apple* command in section 4 regardless — it costs
   ten seconds and guarantees the file is to spec.

---

## 3. Sound

- **The App Store plays previews muted until the viewer taps.** Most people never hear
  the music. The captions have to carry the whole message on their own; the music is for
  the minority who unmute. Edit with the sound off at least once.
- Use music you can prove you may use commercially. **Pixabay Music** is free and needs
  no credit; **Artlist** and **Epidemic Sound** are paid and broader. Save the licence
  page or receipt next to the project — Apple can ask.
- Something ambient and steady, no vocals, no build-up. A 30-second preview has no room
  for a drop.
- **No music on the review recording.** No narration needed either.

---

## 4. Commands

These need **ffmpeg**, which is not installed on this PC yet:

```powershell
winget install Gyan.FFmpeg
```

**Conform** an iPhone recording to a steady 30 fps before editing:

```powershell
ffmpeg -i recording.mp4 -vf "fps=30" -c:v libx264 -crf 14 -preset slow -pix_fmt yuv420p -an conformed.mp4
```

**Conform for Apple — iPhone App Preview** (886 × 1920, H.264 High 4.0, 30 fps, about
10 Mb/s, AAC stereo 256 kb/s):

```powershell
ffmpeg -i edit.mp4 -vf "scale=886:1920:force_original_aspect_ratio=decrease,pad=886:1920:(ow-iw)/2:(oh-ih)/2,fps=30,format=yuv420p" -c:v libx264 -profile:v high -level 4.0 -b:v 10M -maxrate 12M -bufsize 20M -c:a aac -b:a 256k -ar 48000 -ac 2 -movflags +faststart preview-iphone.mp4
```

**iPad App Preview** is the same with `1200:1600` (portrait) or `1600:1200` (landscape) in
both places. Only needed if you record a separate iPad take; it is optional.

**Check the result** — it must report 886×1920, 30 fps, and a duration between 15 and 30:

```powershell
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate:format=duration -of default=nw=1 preview-iphone.mp4
```

> These commands are written from Apple's published specification
> (`developer.apple.com/help/app-store-connect/reference/app-information/app-preview-specifications`,
> read 2026-11-29) and have **not been run on this machine**, because ffmpeg is not
> installed here. Run the check command before uploading.

---

## 5. Scripts

### Review recording — about 90 seconds, welcome board, no music

Captions are labels. Their job is to let the reviewer match what they see to the numbered
notes without stopping the video.

| # | On screen | Caption |
|---|---|---|
| 1 | Home screen → tap the icon → the board appears | Launching Embedded — no sign-in, no setup |
| 2 | Pinch out, pinch in, drag to pan | The canvas: pinch to zoom, drag to move |
| 3 | Tap a topic, tap **+**, type a title | Adding a topic |
| 4 | Drag that topic onto another | Nesting: drag one topic onto another |
| 5 | Double-tap it → add a line of description, set P1 and "In progress" → Done | Topic details: notes, priority, status |
| 6 | Link button → tap two topics → double-tap the line → label it | Connecting two topics, and saying why |
| 7 | Outline button → scroll → close | The same board as an outline |
| 8 | Status-board button → close | And as status columns |
| 9 | View & layout → switch to logic chart | Automatic layouts |
| 10 | Up-arrow menu → **Copy this board for AI** → "Copied" | The whole board, as Markdown, for any AI assistant |
| 11 | Same menu → Image (PNG) → share sheet → cancel | Exporting |
| 12 | Same menu, scrolled to **Help & support**, held for two seconds | Guide, privacy policy and problem reporting |

Do **not** show the sync-folder picker unless you have an iCloud Drive folder ready. It is
optional, the notes already explain it, and a picker full of greyed-out providers is not a
good ten seconds.

### App Preview — 30 seconds, demo board, music

Captions are claims. Seven beats; if one has to go, cut the fifth.

| Time | On screen | Caption |
|---|---|---|
| 0–3 | The full Habit Tracker board, slow pinch in | Plan software as a map. |
| 3–8 | **+**, a title typed at 3× speed, dragged under a branch | Add a thought. Put it where it belongs. |
| 8–13 | Link tool, two topics, the label "depends on" | Draw what depends on what. |
| 13–17 | Double-tap a topic: P1, In progress, a note | Priorities, status and the reasons why. |
| 17–20 | Outline view opening | The same plan as an outline. |
| 20–27 | Up-arrow → Copy this board for AI → "Copied" | Then hand the whole plan to the AI you already use. |
| 27–30 | Back to the full board, held | Embedded. No account. No servers. |

**Apple's rules for previews, in brief**: only footage of the app itself — no hands, no
device frames, no stock footage; nothing the app does not do; you must hold the rights to
the audio; and the poster frame (the still shown before it plays) defaults to the 5-second
mark, so make sure something worth seeing is on screen then. Full guidance:
`developer.apple.com/app-store/app-previews/`.

---

## 6. Uploading

**Review recording.** Under *App Review Information*, directly below the Notes box, there
is an **Attachment** field (confirmed 2026-11-29; it took a 288 MB file). Three things it
does not tell you:

- Rename the file to a lowercase `.mp4` first. The iPhone's `.MP4` is refused as an
  unsupported type.
- It shows *Processing* for several minutes after you choose the file. Stay on the page.
- Save stays greyed out for an attachment alone. Change any other field and it wakes up.

Then write "attached" in item 1 of the notes. A link is only the fallback if the upload
fails; test any link in a private window first, since one that asks for a sign-in is the
same as no video.

**App Preview.** Version page → the media area → *App Previews*. Apple's specification
page still lists **Safari on a Mac** as the requirement for uploading previews. Try it in
Edge first; if App Store Connect refuses, the preview can be uploaded through the App Store
Connect API from the same GitHub workflow that already delivers the TestFlight builds —
ask, and it can be added.
