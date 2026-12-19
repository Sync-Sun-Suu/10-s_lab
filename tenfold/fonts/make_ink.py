"""Build Tenfold Ink, a derivative of the bundled OFL Yomogi Regular.
Run with Python 3 and fontTools[woff] from tenfold/fonts. Source paths use 1000 units/em.
The new pen outlines are drawn in y-up type coordinates before the final lean.
"""
from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.svgLib.path import parse_path
from pathlib import Path

DRAWINGS = {
    "へ": (965, """M 51 278 C 135 279 276 606 392 578
    C 519 548 654 286 901 222 Q 926 204 885 199
    C 658 195 478 495 394 513 C 325 532 154 242 83 219
    C 45 207 15 276 51 278 Z"""),
    "S": (685, """M 553 587 C 581 664 554 727 487 733
    C 337 747 115 589 131 483 C 144 396 504 354 561 218
    C 619 79 354 -46 160 -32 C 60 -25 -5 26 28 96
    C 55 150 160 179 228 178 Q 249 174 231 165
    C 107 143 49 96 57 59 C 72 -11 400 8 491 140
    C 575 261 203 312 100 414 C -24 538 266 796 473 786
    C 592 780 627 661 570 580 Q 544 555 553 587 Z"""),
    "u": (484, """M 62 400 Q 79 449 113 426 Q 128 415 112 368
    C 59 216 47 42 108 52 C 192 60 313 296 341 401
    C 352 444 405 440 399 393 C 382 268 325 51 391 65
    Q 424 71 484 153 Q 498 161 493 136
    C 377 -65 281 7 307 189 C 239 80 157 -29 76 0
    C -28 36 33 312 62 400 Z"""),
    "m": (718, """M 52 414 C 52 449 102 454 108 420 L 101 230
    C 260 565 369 471 335 195 C 464 488 563 471 574 338
    C 587 178 542 -34 724 143 Q 745 155 732 126
    C 540 -122 499 69 510 264 C 524 495 374 243 315 42
    C 305 9 261 15 261 53 C 267 208 315 515 184 280
    C 145 210 108 91 87 22 Q 77 -15 43 -1 Q 22 9 31 68 Z"""),
    "i": (253, """M 70 372 C 79 436 137 426 131 379
    C 105 168 45 -45 260 158 Q 281 174 273 142
    C 25 -158 23 82 70 372 Z
    M 103 640 C 124 711 205 673 162 606 C 134 567 89 592 103 640 Z"""),
    "e": (447, """M 76 173 C 256 217 326 406 241 386
    C 162 370 82 256 76 173 Z
    M 76 140 C 95 3 275 39 441 191 Q 466 209 454 180
    C 312 -27 52 -64 17 117 C -9 252 174 499 301 430
    C 414 367 250 173 76 140 Z"""),
    "1": (393, """M 31 520 C 101 573 156 651 208 716
    C 236 749 263 729 258 684 L 217 132
    C 212 64 226 10 198 0 Q 149 -18 154 82 L 193 613
    Q 86 499 36 492 Q 13 496 31 520 Z"""),
    "0": (538, """M 275 710 C 58 636 -72 7 202 -10
    C 478 -28 579 722 332 734 Q 299 736 275 710 Z
    M 294 658 C 506 734 416 36 206 45
    C 40 52 103 542 294 658 Z"""),
}

def draw(d):
    pen = TTGlyphPen(None)
    parse_path(d, Cu2QuPen(pen, max_err=0.8))
    return pen.glyph()

font = TTFont("Yomogi-Regular.ttf", recalcTimestamp=False)
assert font["head"].unitsPerEm == 1000
glyphs = font["glyf"]
cmap = font.getBestCmap()
metrics = font["hmtx"].metrics
for ch, (width, d) in DRAWINGS.items():
    name = cmap[ord(ch)]
    glyphs[name] = draw(d)
    metrics[name] = (width, 0)

for cp, name in sorted(cmap.items()):
    glyph = glyphs[name]
    if glyph.numberOfContours <= 0:
        continue
    width, _ = metrics[name]
    if 33 <= cp <= 126:
        shear, rise, lift, scale = .215, .025, 16, 1.0
    elif 0x3041 <= cp <= 0x30fa or 0x3400 <= cp <= 0x9fff:
        shear, rise, lift, scale = .105, .054, 0, .945
        if cp < 0x3100:
            scale = .91
            lift = (cp % 7 - 3) * 6
    else:
        continue
    for j, (x, y) in enumerate(glyph.coordinates):
        cx, cy = x-width/2, y-350
        glyph.coordinates[j] = (round(width/2 + scale*cx + shear*cy),
                                round(350 + lift + scale*cy + rise*cx))
    glyph.recalcBounds(glyphs)
    metrics[name] = (width, glyph.xMin)
    glyph.removeHinting()

names = {1:"Tenfold Ink", 2:"Regular", 3:"TenfoldInk-Regular-1.000",
         4:"Tenfold Ink Regular", 5:"Version 1.000", 6:"TenfoldInk-Regular",
         8:"Tenfold", 9:"satsuyako, Tenfold", 10:"Custom pen lettering for Dear Sumie, based on Yomogi Regular."}
for record in font["name"].names:
    if record.nameID in names:
        record.string = names[record.nameID].encode(record.getEncoding())
font["head"].fontRevision = 1.0
out = Path("handletter/TenfoldInk-Regular.ttf")
out.parent.mkdir(exist_ok=True)
font.save(out)
assert TTFont(out).getBestCmap() == cmap
font = TTFont(out, recalcTimestamp=False)
font.flavor = "woff2"
font.save(out.with_suffix(".woff2"))
assert TTFont(out.with_suffix(".woff2")).getBestCmap() == cmap
