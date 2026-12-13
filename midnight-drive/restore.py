"""Reconstruct the original, untouched MP4 locally. Only Python 3 is required."""
from pathlib import Path
import hashlib

root = Path(__file__).resolve().parent
target = root / "Midnight_Drive.mp4"
expected = "f9f64b07b12ed874f2308d7ba22319bed6a1a97e93ffa0374850edba52f8f02b"
parts = [root / "reels" / ("film.%d" % n) for n in range(2)]
movie = b"".join(p.read_bytes() for p in parts)
if hashlib.sha256(movie).hexdigest() != expected:
    raise SystemExit("Checksum mismatch. Download both parts again.")
if target.exists():
    if target.read_bytes() != movie:
        raise SystemExit("A different movie already exists at the destination.")
else:
    with target.open("xb") as stream:
        stream.write(movie)
print("Verified", target.name, len(movie), "bytes")
