# 10の郵便室 — X6h first print

A local Web Bluetooth print page for the Tiny Print X6h family. On iPhone, use Bluefy (Web BLE Browser); Safari does not expose Web Bluetooth. Close Tiny Print before connecting. Choose your own X6h, review the paper, and press the print button. Connecting alone sends no print bytes.

This is the first physical-print checkpoint, **not the completed automatic letter-delivery service**. Browser-based reception will require the page to remain open. No background-delivery promise, remote mailbox, or scheduled task is enabled in this version. Real iPhone/Bluefy/printer compatibility remains to be tested by the owner.

## Implementation

- 384 pixels across; Japanese/English grapheme wrapping; image generated locally.
- X6h AE01 write characteristic, normal `0xCF` 4-bit image blocks and `0xA1` paper feed. No firmware/configuration or heating commands.
- Valid literal-only LZO1X blocks avoid native compression dependencies. Twenty raster rows per block, 20-byte BLE chunks with an 8 ms gap.
- Leading white row and all final rows preserved. First-print length limited to 2400 rows (30 cm), plus short feed.
- Explicit print button, one active job, stop button, no automatic retry. If interrupted or disconnected, inspect the paper before resending.
- “Sent” means transport completed, not verified physical printing. No permanent printed/delivered status is recorded.
- Letter text and images are never uploaded. No credentials or remote API are used. Optional diagnostic downloads omit message text and device name.

Protocol reference: [Maksim Nazarov, tinyprint-x6h](https://github.com/nazarovmi/tinyprint-x6h). See [third-party notice](THIRD_PARTY_NOTICES.md). Do not substitute the Reddit post's unrelated YHK-13EB ESC/POS commands.

## Validation

```sh
node --test paper-post/tests/protocol.test.mjs
node --test paper-post/tests/connection.test.mjs
python paper-post/tests/lzo-reference.py
node paper-post/tests/browser.cjs
```

The Python cross-check uses the installed FFmpeg `libavutil` LZO1X decoder to verify 11 boundary lengths and the full final image row. Browser checks use a fake BLE device; they do not establish physical printer compatibility.

## Connection test 2

The connection now probes the known AE30/AE00 services and AE01 characteristic directly, with enumeration as a fallback. A failed unrelated service does not abort the search, and short UUIDs are normalized. Connection errors retain their stage and message even when cleanup causes a later disconnect event. A service-discovery NotFoundError is no longer mislabeled as cancelling device selection. The page displays “接続テスト 2” to identify this version. Physical Bluefy/X6h validation is still pending.
