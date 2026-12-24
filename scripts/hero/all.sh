#!/bin/bash
# bash scripts/hero/all.sh <python with bpy, shapely, pillow> <osm.json> <work dir>
set -e
H="$(cd "$(dirname "$0")" && pwd)"; A="$H/../../data/sample-area.json"; mkdir -p "$3" "$H/../../public/model"
r() { "$1" -I "$H/render.py" "$A" "$2" "$3/$4.png" "$5" $6 2>&1 | grep -E "rror|Saved" | grep -v Warn; }
r "$1" "$2" "$3" wide-wet wet "-1060 -1060 1060 1060 0.75 64"
for m in wet dry; do
  r "$1" "$2" "$3" desk-$m $m "-950 -750 650 450 2 ${SAMPLES:-96}"
  r "$1" "$2" "$3" phone-$m $m "-420 -720 480 330 1.7 ${SAMPLES:-96}"
done
"$1" -I "$H/finish.py" "$3" "$H/../../public/model"
