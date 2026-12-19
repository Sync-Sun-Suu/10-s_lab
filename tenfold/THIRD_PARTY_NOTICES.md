# Protocol reference and attribution

The X6h frame layout, CRC parameters, 4-bit raster packing, AE01 write characteristic, block height and feed command were adapted from [tinyprint-x6h](https://github.com/nazarovmi/tinyprint-x6h). Browser transport, rendering, and literal-only LZO encoder are implemented here. The source project is MIT licensed:

MIT License

Copyright (c) 2025 Maksim Nazarov

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Yomogi handwriting font

Copyright 2020 The Yomogi Project Authors (https://github.com/satsuyako/YomogiFont). SIL Open Font License 1.1.
Source: https://github.com/google/fonts/tree/main/ofl/yomogi
Unmodified font: fonts/Yomogi-Regular.ttf. Full license: fonts/OFL.txt.
Bundled for web and iOS so Japanese and Latin handwriting use the same font.

## Japanese web type samples

Shippori Mincho, Zen Maru Gothic, BIZ UDGothic, Zen Kurenaido and Klee One are bundled as WOFF2 files under fonts/letter, fonts/note, fonts/research, fonts/postscript and fonts/scribble. Each directory includes its complete OFL.txt copyright and SIL Open Font License 1.1. The WOFF2 files are lossless packaging of the original TTF fonts.

Sources: https://github.com/google/fonts/tree/main/ofl/shipporimincho , https://github.com/google/fonts/tree/main/ofl/zenmarugothic , https://github.com/google/fonts/tree/main/ofl/bizudgothic , https://github.com/google/fonts/tree/main/ofl/zenkurenaido , https://github.com/google/fonts/tree/main/ofl/kleeone

## Tenfold Ink — Dear Sumie (07)

TenfoldInk-Regular.ttf and TenfoldInk-Regular.woff2 in fonts/handletter/ are
modified versions of the bundled Yomogi Regular, under the SIL Open Font
License 1.1 (full terms and original copyright in fonts/OFL.txt and
fonts/Native-Font-Licenses.txt). The outlines for S, u, m, i, e, へ, 1 and 0
were drawn for this face. Other changes include pen angle, spacing, baseline
and naming. Rebuild with fonts/make_ink.py and fontTools[woff].
