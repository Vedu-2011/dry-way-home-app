"""The small jobs around the low aerial pictures. air.sh runs it.
usage: python -I air.py cameras aerial.json <work dir> steps-walk.json    one file for each picture: its camera and its walks
       python -I air.py pictures <work dir> <public dir>                  the renders as web pictures"""
import json, sys
from PIL import Image
if sys.argv[1] == "cameras":
    cams, W, steps = json.load(open(sys.argv[2])), sys.argv[3], json.load(open(sys.argv[4]))
    ways = json.load(open(f"{W}/ways.json"))
    for name, cam in cams.items():
        json.dump({**({"desk": ways, "phone": ways, "steps": steps}.get(name, {})), **cam}, open(f"{W}/air-{name}.json", "w"))
else:
    R, P = sys.argv[2:4]
    save = lambda im, name: im.save(f"{P}/{name}.webp", quality=66, method=6)
    read = lambda name: Image.open(f"{R}/air-{name}.png").convert("RGB")
    for name, out in (("desk", "aerial"), ("phone", "aerial-phone"), ("steps", "steps"), ("try", "try"), ("try-phone", "try-phone")):
        save(read(name), out)
    # The phone gets the middle of the steps picture, closer.
    im = read("steps"); w, h = im.size
    im = im.crop((round(w * 0.14), 0, round(w * 0.8), h))
    save(im.resize((1000, round(h * 1000 / im.width)), Image.LANCZOS), "steps-phone")
