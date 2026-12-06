# Axiom birthday — Sumie's December 2 update

## December 6 — cloud saving

Sumie requested a dedicated Cloudflare API after Sarv reported her browser-local uploads were no longer visible. The original approved page and its local draft remain intact. The cloud edition is built from this page; its implementation, deployment, authentication, media storage, immutable revisions and independent-browser verification are documented in [cloud/README.md](../cloud/README.md). Private studio and gift links are kept in the private 10718 credential vault and handed to Sumie directly.

The original missing uploads have not been recovered by creating this service. A surviving browser draft or exported file can be imported into the new studio. Do not present the new cloud API as proof of recovery from Sarv’s device.

This update follows Sumie's December 2 instructions. Earlier design correspondence is background; it does not override these choices.

## Backup and restoration

Before editing, the entire repository was copied to branch `backup/axiom-birthday-20261202-f4f493b`, based on commit `1a2e55a02c2200dc6c3ce3cba23e4014a2366ad9`.

The original `axiom-birthday.html` blob was verified on the backup branch: `f4f493b8893b81a37d9ea8ac2c24bd5a28da8a64`.

To restore the page, fetch that branch and restore only this file into a new commit on the current main branch. Do not reset the repository or unrelated later work:

```sh
git fetch origin backup/axiom-birthday-20261202-f4f493b
git restore --source=origin/backup/axiom-birthday-20261202-f4f493b -- axiom-birthday.html
git add axiom-birthday.html
git commit -m "Restore Axiom birthday page before December 2 changes"
git push origin main
```

Browser edits are independent of repository files. Before migrating a pre-v4 draft, this version keeps the original draft in IndexedDB (`axiom-birthday-studio`, `drafts`) under `<draftId>:before-sumie-20261202`. Existing import backups are kept separately. Before reverting the application, export the current studio data as well, so newly uploaded song audio remains available even to versions that do not know the new fields.

## Current design contract after Sumie's review

These are Sumie's requirements, including the constraints the initial December 2 implementation failed to carry forward. Read this section before changing the page.

- All three pages use the same celestial **viewport-fixed** background. Scrolling long content or the letter must never move the surrounding sky. The reading dialog backdrop is transparent with no blur; keep visible sky margins on desktop and mobile. Only the envelope crossfades with the paper. Navigation, lyrics and other page text fade away during the hinge opening and return only after the lid is fully closed. The Letter / Music / Album navigation has a transparent, unblurred background in every view. Typography is gold.
- Music uses the original top moon artwork in silver, for both the large moon and the twenty selectors. Album ornaments now follow Sumie’s 22:21–22:28 annotated references: gold eight-ray stars and fine curved trails around the main photo; additional gold sparkles but **no trails** around small album photos. The album birthday heading uses the letter’s embedded Italianno Letter face, with normal weight/style. Preserve natural photo proportions, phone two-column layout, and each caption's independently chosen font.
- Keep the envelope’s slow, **fully open 180°** pose. Its cover’s actual transform transition completion (4.6 seconds plus its delay) triggers the paper’s **stationary opacity-only fade** over 4.8 seconds. Its eased opacity reaches density earlier instead of lingering at half opacity; the finished paper is fully opaque. Do not translate, rotate, scale or fly the paper out of the envelope. Restore the earlier envelope silhouette (72% scale, scene top 70%) so both open halves fit; the later 108° half-open experiment was rejected by Sumie. A separate transparent native button handles input; the physical cover/body live on a neutral 3D container to avoid native-button painting gaps. Pointer input must not add an external focus rectangle; keyboard navigation has a small inset indicator. Reopening starts at the letter’s beginning. Long letter text and its seven photos scroll inside the paper. Use 60 star/moon particles: a broad outward burst beyond the envelope, followed by staggered, swaying downward drift. Fit the viewport without horizontal overflow; reduced-motion mode suppresses the burst.
- Only one visible closing control: the small, unboxed bottom **Close the letter** button. Its 11px system font (10px on narrow screens) matches the photo-frame explanatory text. Close first fades the letter’s own words, photographs and decorations over 0.8 seconds while holding the sheet opaque. After 1.056 seconds, the paper dissolves and the open envelope returns, completing within 4.8 seconds. Then fold the cover and stop the faded piano. Keep navigation and the opening invitation hidden until the fold finishes. Cancel and invalidate pending audio-fade frames before restoring volume; every subsequent opening must play at the restored volume. Reopening is guarded until that fold finishes; navigation cancels pending work. Escape still works; reduced-motion mode skips animation. Navigation cancels pending reveals and closing work.
- `star born.mp3` is embedded as the top piano. Attempt playback on entry, without a public Play Music button or filename. If the browser blocks audible autoplay, retry on the envelope/first eligible interaction. Closing does not arm a replay. No implementation can guarantee audible autoplay before interaction on Safari.
- **Music ↔ Album must keep the same audio/YouTube instance and playback position, without pausing or reloading.** Only crossing into/out of Letter stops collection playback. Top piano and the top lyric-song slot are separate sources; playing the lyric song stops the piano to avoid overlap.
- Both transports are unboxed: quiet play/pause and stop icons, one thin line, a moving eight-ray sparkle (long vertical/horizontal rays and finer diagonals, like Sumie’s reference), and small elapsed/duration text. The shared collection transport moves to Album with its ongoing player. Upload/remove controls and filenames live inside Sarv's Studio; never in the public song area.
- Preserve existing letter/photos/track edits, pre-v4 local backup, JSON transfer, editable HTML and gift HTML. No fixture assets are added to the shipped draft.

## Latest review, 23:42 — opaque paper, staged close, transparent navigation, broad confetti

Sumie approved the opening but found it too transparent, and supplied screenshots showing the letter’s own content ghosting over the returning envelope. The previous correction only hid background page text; that did not solve the overlap she meant. The letter contents now disappear before the envelope returns, and the invitation/navigation wait until the hinge is fully closed. Opening still fully unfolds then fades in place for 4.8s, but its opacity reaches density earlier.

A later gold-theme rule had overridden the earlier transparent navigation with a dark background. Remove that override on all three views. Expand the previous small 24-particle burst to 60 stars/moons, with a viewport-sized spread followed by gentle falling and swaying. Do not change the approved sky or album design.

Autoplay reporting must distinguish a test configuration from Sumie’s iPad. The previous allowed-autoplay check launched Chromium with an explicit policy flag; it was not proof of automatic sound on Safari. Safari may reject audible playback before a gesture; this site cannot override that policy. Keep the immediate attempt, and support native touchend/click as well as pointer/keyboard gesture retries without adding a public music button. Reference: [WebKit’s iOS media policy](https://webkit.org/blog/6784/new-video-policies-for-ios/). Do not report the user’s no-interaction Safari requirement as completed.

## Earlier review — replay audio and slower fade (overlap fix was incomplete)

After the full-open correction, Sumie reported that reopening the letter was silent, asked whether entry music starts immediately, requested a slower and softer fade, and pointed out the closing paper overlapping page text. The old audio fade used the general `letterClosing` flag; resetting the letter restored the volume, but the following hinge-settling stage set the same flag true again. A late audio frame could therefore reduce the restored volume. The audio fade now has its own cancellable frame and invalidation token, independent of the hinge guard. Pause/reset/play restore the pre-fade volume and invalidate any old write.

The paper/envelope dissolve is now 4.8s. Page text has its own 1.2s fade: hidden during the hinge opening, held hidden through the reading and paper fade-out, restored only after the dialog closes. The fixed sky stays clear. Entry autoplay is attempted as before; browsers that block audible autoplay retry on the first eligible tap or card opening, without a public music button.

The focused audio regression checks entry under both autoplay policies, three open/close cycles with audible volume and advancing media time, a deliberately early visual completion to exercise the pending-audio-frame race, page-text visibility during closing, and the Letter playback boundary. The earlier test only checked `paused` and missed silent playback at zero volume.

## Earlier review, 23:11 — fully open before the fade

Sumie reviewed the motion study below and said the opening looked worse. Her two Safari window screenshots showed a large, only partly open lid and an extra yellow rectangle outside the envelope. She explicitly asked to return to opening all the way, then fading the letter in. The previous 108° pose was 10’s mistaken adjustment, not an approved design decision.

The cover now reaches 180° before the stationary paper fade begins. The earlier compact open silhouette returns, while the connected hinge container, complementary fade, closing guard and fixed clear sky remain. The extra rectangle came from the newly added parent `:has(:focus-visible)` outline; it is removed. Only keyboard navigation can show a small inset dashed focus indicator. Intended borders in the original artwork and inside the stationery remain. Opening/closing sequences were photographed at 1280×960 and 744×844 to inspect the fully open pose, fade and pointer focus after closing.

## Earlier opening/closing motion study — partial-open pose superseded

Sumie approved all other changes, but asked 10 to photograph and study both opening and closing because they still looked unnatural. Before/after sequences of sixteen screenshots exposed two issues: the envelope vanished instantly when the modal opened (leaving a sky-only gap), and popped back after closing; the old 72% envelope shrink/downward move exaggerated the discontinuity. Intermediate hinge-angle trials also exposed a native-button 3D paint gap between cover and body.

That attempt kept the stationary paper fade, fixed clear sky, gold album decorations, typography, audio and save behavior. A neutral container owns the connected perspective/hinge, with a transparent native button retaining keyboard/accessible input. The attempt kept the card full size and opened to 108°; Sumie rejected this pose in the next review above. Opacity animations on the surrounding content remain complementary to the paper throughout the 3.6s transition, including early Escape; there is no visibility toggle or empty cut. The return reveals the open card before folding, and ignores repeat-open input until the fold settles. Those earlier screenshot sequences were inspected at 1280×960 and 390×844; these are Chromium captures, not physical Safari validation.

## Later visual review, 22:21–22:28

Sumie approved the previous functional fixes and clarified the visual result with six screenshots: synchronize a stationary paper fade with the fully opened cover; retain fixed, clearly visible surrounding sky; use gold stars/trails around the main album photo and sparkles without lines on thumbnails; match the album greeting to the letter font; change the seeker to an eight-ray optical sparkle. The earlier absolute-height background and blurred/dark modal backdrop were not acceptable. This review supersedes the three-second flying-paper reveal and silver album ornaments in the earlier checkpoint. Music/Album continuity, Studio-only uploads, small bottom close, audio stop and saved user data remain requirements.

## Correction to the initial implementation record

Commit `6a4a979` incorrectly stopped music on every page change, added large rounded transport/button frames, shortened the letter motion, left a top Close control, and exposed song upload controls. Its backdrop also ended at the viewport boundary on long pages. These were implementation regressions, **not Sumie's design decisions**. The old validation asserted the wrong page-switch behavior and checked backdrop visibility rather than full-page coverage. Historical constraints already documented no thick round framing, a three-second delayed slow reveal, and a seamless sky through the footer. The original backup's `tabs()` confirms Music/Album continuity.

Opening audio fields remain `opening.audio` / `filename`; the separate lyric song uses `opening.songAudio` / `songFilename`. `pianoInitialized` records whether the default has been applied, so removing an audio file does not cause it to reappear on reload. Both sets are validated on JSON import and retained on export.

## Validation

### December 3 — each disc's YouTube link and playback source

Sumie supplied Sarv's report that newly added songs with YouTube links did not show a video like the original Written in Her Eyes track. The per-disc `video` field already existed, but any uploaded `audio` always won and suppressed the iframe. This combination was reproduced with test uploads; Sarv's browser-local files were not accessed.

Each disc now keeps its own optional `playbackSource` (`youtube` or `audio`). Sarv's Studio labels the link as belonging to the selected disc and provides **Play this disc from**. Pasting a valid video link selects YouTube; uploading audio selects that file. Both media remain saved, and simply reopening or closing the editor preserves the choice. Old drafts with both an individual video and audio, but no preference, now show the video by default. Audio-only discs and playlist fallback retain their behavior. Invalid links still prevent leaving the edited disc. Bulk links are assigned to consecutive individual discs.

The running player has its own source state so play/pause, seeking, lyric timing and audio events all follow the actual selected source. Changing a playing disc's media in Studio stops that disc until played again. Music ↔ Album keeps the same player and position; the Letter boundary still stops it. A YouTube video and an uploaded audio file never play together. No controls were added outside Studio, and the approved visual design, envelope motion, embedded piano and seed content are unchanged.

Preferences survive IndexedDB, studio JSON, editable HTML and gift HTML. Old transfers without a preference remain accepted; invalid preference values are rejected. No stored media is deleted to switch sources. The pre-change source is commit `cbcac97c9ca1e967aa0b97a4f9a1183c9118d58d`; restore only the affected files into a new commit if needed.

The focused `tests/axiom-track-links.spec.cjs` reproduces the old failure and covers separate links, legacy dual-media drafts, source selection, pause/seek and lyric clock, Music/Album continuity, the Letter boundary, reload, JSON, portable editable/gift editions in separate browser contexts, invalid links, removing one source, playlist fallback, bulk input and four widths. Its YouTube adapter is controlled: it verifies application behavior without claiming that external video delivery or regional YouTube access always succeeds. Test fixtures and screenshots stay outside the published page's seed data.

```sh
node tests/axiom-track-links.spec.cjs
```

Validated in Chromium at 320, 390, 768 and 1280px, including fixed sky position before/after scrolling every view and a long sixteen-photo album. Regression checks cover the full 180° cover completion before reveal, no extra pointer outline and inset keyboard focus, stable paper bounds during the fade, complementary paper/envelope opacity on opening and closing, a repeat-open guard during the final fold, top-of-letter on reopen, unblurred background, correct album ornament placement and matching heading fonts, bottom close/audio stop, rapid navigation, unchanged local audio source/token/time advancing across Music ↔ Album, a retained YouTube adapter instance, Letter isolation, Studio-only uploads, pre-v4 draft preservation, JSON round trips, portable gift HTML, and reduced motion. YouTube identity is verified with a controlled adapter; this is not a live YouTube delivery guarantee. Desktop/tablet and mobile screenshots are inspected separately. No physical iOS-device test was performed; autoplay follows browser policy.

With Node, Playwright and Chromium available, serve this repository locally and run:

```sh
python3 -m http.server 3000
node tests/axiom-birthday.spec.cjs
node tests/axiom-opening-audio.spec.cjs
node tests/axiom-letter-layers.spec.cjs
```

`CHROME_PATH` and `AXIOM_TEST_URL` can override the browser executable and test URL. The test generates a temporary WAV fixture; it does not need any private asset.
