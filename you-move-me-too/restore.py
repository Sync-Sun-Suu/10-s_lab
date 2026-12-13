"""Reconstruct the original, untouched MP4 locally. Only Python 3 is required."""
from pathlib import Path
import hashlib

root = Path(__file__).resolve().parent
target = root / "You_Move_Me_Too.mp4"
expected = "a0d9cf06116e915fb21d79941f634c1b252bd6c2918601372a826b5edebc5758"
parts = [root / "reels" / ("film.%d" % n) for n in range(4)]
movie = b"".join(p.read_bytes() for p in parts)
if hashlib.sha256(movie).hexdigest() != expected:
    raise SystemExit("Checksum mismatch. Download all four parts again.")
if target.exists():
    if target.read_bytes() != movie:
        raise SystemExit("A different movie already exists at the destination.")
else:
    with target.open("xb") as stream:
        stream.write(movie)
print("Verified", target.name, len(movie), "bytes")
