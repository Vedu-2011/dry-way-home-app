"""The scripts here must give the first test's own key when they get the first test's seed and saved replies. Usage: test_same_as_first.py <folder with the first test's cache/>"""
import json, os, sys, tempfile
from common200 import *
common.CACHE = os.path.join(sys.argv[1], "cache"); starts.SEED = common.SEED = 20261228; use(offline); starts.HERE = tempfile.mkdtemp(); os.makedirs(os.path.join(starts.HERE, "inputs"))
S, K = json.load(open(os.path.join(FIRST, "sample.json")))["schools"], json.load(open(os.path.join(FIRST, "key.json")))
for i in (0, 1, 2, 3, 4, 31): r = starts.case(S[i]); assert json.loads(json.dumps(r)) == K[i], (r, K[i]); print("case", i + 1, "same")
