#!/bin/bash
# bash scripts/hero/osm.sh <lat> <lon> <out.json>    building outlines, trees and fields within about 1.1 km, for render.py
B="$(python3 -c "import math,sys;a,o=map(float,sys.argv[1:]);d=1100/111195;e=d/math.cos(math.radians(a));print(f'{a-d:.5f},{o-e:.5f},{a+d:.5f},{o+e:.5f}')" "$1" "$2")"
curl -sS -m 100 -A "map-model-script" --data-urlencode "data=[out:json][timeout:90][bbox:$B];(way[building];relation[building];node[natural=tree];way[natural];way[leisure];way[landuse];way[amenity];relation[leisure];relation[landuse];);out geom;" https://overpass-api.de/api/interpreter -o "$3"
