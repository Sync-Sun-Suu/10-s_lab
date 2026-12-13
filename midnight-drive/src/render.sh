#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
python3 water.py
python3 sfx.py
for ((i=0;i<660;i+=30)); do node capture.cjs "$i" "$((i+30))" || exit 1; done | ffmpeg -threads 2 -loglevel error -nostdin -y -f rawvideo -pix_fmt rgba -s 720x1280 -r 30 -i - -i ambience.wav -c:v libx264 -crf 16 -preset veryfast -threads 2 -pix_fmt yuv420p -c:a aac -b:a 160k -movflags +faststart -t 22 rerender.mp4
test "$(ffprobe -v error -select_streams v:0 -show_entries stream=nb_frames -of csv=p=0 rerender.mp4)" = 660
