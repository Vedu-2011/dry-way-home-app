#!/bin/bash
# The low aerial pictures on the front page (city, steps, try). Run from the repo folder.
# bash scripts/hero/air.sh <python with bpy, shapely, pillow> <boulder osm.json> <boise osm.json> <boise area.json> <work dir>
# Both osm.json files come from osm.sh. The Boise area.json is the answer of /api/area/160036000076 on a running copy of the site.
# RENDER=no only makes the web pictures again from the renders in the work dir.
set -e
P="$1"; W="$5"; H="$(cd "$(dirname "$0")" && pwd)"; C=data/sample-area.json; N=public/areas/062664004012.json
mkdir -p "$W" public/model
if [ "$RENDER" != no ]; then
  npx tsx "$H/ways.ts" "$W/ways.json"
  npx tsx "$H/steps.ts" "$W/osm-steps.json"
  "$P" -I "$H/air.py" cameras "$H/aerial.json" "$W" data/steps-walk.json
  shot() { "$P" -I "$H/render.py" "$1" "$2" "$W/air-$3.png" wet -1060 -1060 1060 1060 1 "${SAMPLES:-72}" "$W/air-$3.json"; }
  shot "$C" "$2" desk; shot "$C" "$2" phone; shot "$N" "$W/osm-steps.json" steps; shot "$4" "$3" try; shot "$4" "$3" try-phone
fi
"$P" -I "$H/air.py" pictures "$W" public/model
