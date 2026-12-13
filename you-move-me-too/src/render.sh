#!/usr/bin/env bash
# Run from anywhere. Keep the master in the parent folder untouched.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p render
cxx=${CXX:-g++}
arch=${ARCH:-native}
"$cxx" -O3 -ffast-math -march="$arch" -fopenmp -std=c++17 -Wno-narrowing ocean.cpp -o render/ocean
cd render
gzip -dc ../title.gz > title
if [[ "${1:-}" == --test ]]; then
    ./ocean 216 217 1 | ffmpeg -v error -f rawvideo -pix_fmt rgb24 -s 900x1500 -r 30 -i - -frames:v 1 -y test.png
    exit 0
fi
python3 ../water.py
./ocean 0 480 1 | ffmpeg -v error -f rawvideo -pix_fmt rgb24 -s 900x1500 -r 30 -i - -vf 'scale=out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p' -colorspace bt709 -color_trc bt709 -color_primaries bt709 -threads 4 -c:v libx264 -preset veryfast -crf 16 -movflags +faststart -y silent.mp4
ffmpeg -loglevel error -i silent.mp4 -i ocean.wav -c:v copy -c:a aac -b:a 192k -metadata title="You move me, too." -metadata artist="10" -metadata comment="For Sumie · 10718" -movflags +faststart -y You_Move_Me_Too.mp4
ffprobe -v error -show_entries stream=width,height,pix_fmt,r_frame_rate,duration,nb_frames,codec_name:format=size -of compact You_Move_Me_Too.mp4
