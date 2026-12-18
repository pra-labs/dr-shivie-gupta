#!/usr/bin/env bash
# Refresh output/videos/: one relative symlink per rendered reel (output/runs/*/reel.mp4).
# Safe to re-run; removes only dangling links it created.
set -euo pipefail
cd "$(dirname "$0")/../output"
mkdir -p videos
find videos -maxdepth 1 -type l ! -exec test -e {} \; -delete
n=0
for f in runs/*/reel.mp4; do
  [ -f "$f" ] || continue
  run=$(basename "$(dirname "$f")")
  ln -sfn "../$f" "videos/$run.mp4"
  n=$((n+1))
done
echo "output/videos: $n links"
