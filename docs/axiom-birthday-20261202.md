# Axiom birthday — Sumie's December 2 update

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

## Changes

- Use the top-page celestial background on Letter, Music and Album, with gold typography throughout.
- Reuse the top moon artwork for the large and small music selections, rendered in silver.
- Lift the real letter from the envelope into a reading dialog. Long text and photos scroll within it. The bottom **Close the letter** button returns it into the envelope, fading and stopping the opening audio; Close and Escape also provide an exit. Reduced-motion mode avoids the animation.
- Embed `star born.mp3` directly in the standalone HTML as the default opening music. Attempt playback on entry; browsers that block autoplay can start it using the envelope or visible music button.
- Keep the opening audio, independent lyric-song upload, and Music collection tracks separate. Switching pages stops the previous player's audio. Album starts quietly; no unrequested album soundtrack is added.
- Add gold play/pause, stop and seek bars above the lyrics, supporting local music and the existing YouTube player.
- Preserve photos, letter content, per-track edits, local drafts, JSON transfer, editable HTML and portable gift HTML. Complete the previously truncated default song lyrics; preserve custom lyric edits.

Opening audio fields remain `opening.audio` / `filename`; the separate lyric song uses `opening.songAudio` / `songFilename`. `pianoInitialized` records whether the default has been applied, so removing an audio file does not cause it to reappear on reload. Both sets are validated on JSON import and retained on export.

## Validation

Tested Chromium at widths 320, 390, 768 and 1280, with normal and reduced motion. Verified pre-v4 draft preservation and backup, rapid tab switching during opening, bottom-button close and audio stop, independent audio uploads, playback isolation across all three pages, JSON round trips, and a standalone gift export. No physical iOS-device test was performed; autoplay still follows browser policy.

With Node, Playwright and Chromium available, serve this repository locally and run:

```sh
python3 -m http.server 3000
node tests/axiom-birthday.spec.cjs
```

`CHROME_PATH` and `AXIOM_TEST_URL` can override the browser executable and test URL. The test generates a temporary WAV fixture; it does not need any private asset.
