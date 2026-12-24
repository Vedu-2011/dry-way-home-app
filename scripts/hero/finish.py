"""Stretch the renders back to a true plan, add a little paper grain, and save the web pictures.
usage: python -I finish.py <render dir> <public dir>"""
import sys
import numpy as np
from PIL import Image, ImageFilter
R, P = sys.argv[1:3]
rng = np.random.default_rng(7)
def plan(name, w, h):
    im = Image.open(f"{R}/{name}.png").convert("RGB").resize((w, h), Image.LANCZOS)
    return np.asarray(im.filter(ImageFilter.UnsharpMask(1.1, 60, 2))).astype(float)
def save(a, name, q):
    a = np.clip(a + rng.normal(0, 2.0, a.shape[:2])[..., None], 0, 255).astype("uint8")
    Image.fromarray(a).save(f"{P}/{name}.webp", quality=q, method=6)
# The phone's picture is the middle of the desk one: x -420 to 570, the full height, 1.5 pixels a meter.
def view(n, kind):
    if n == "wide": return plan("wide-" + kind, 1590, 1590)
    if n == "desk": return plan("desk-" + kind, 3200, 2400)
    return plan("desk-" + kind, 2400, 1800)[:, 795:2280]
for n, q in (("wide", 60), ("desk", 66), ("phone", 60)):
    wet = view(n, "wet"); save(wet, n, q)
    if n == "wide": continue
    dry = view(n, "dry"); h, w = dry.shape[:2]
    m = Image.fromarray(((np.abs(wet - dry).max(2) > 14) * 255).astype("uint8")).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(2))
    a = np.dstack([np.where(np.asarray(m)[..., None] > 0, dry, 200), np.asarray(m)]).astype("uint8")
    Image.fromarray(a, "RGBA").resize((w // 2, h // 2)).save(f"{P}/{n}-dry.webp", quality=60, method=6)
