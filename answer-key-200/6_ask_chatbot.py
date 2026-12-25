"""Ask the chatbot of ../answer-key/llm-baseline once per walk, with its prompt and its code unchanged. Refuses unless the key and the prompt are committed and pushed.
Each reply is saved as it lands and never asked for again."""
import json, os, pathlib, subprocess, sys
from common200 import *
sys.path.insert(0, os.path.join(FIRST, "llm-baseline"))
import ask, prompt
ask.HERE = pathlib.Path(HERE)
git = lambda *a: subprocess.run(["git", "-C", REPO, *a], capture_output=True, text=True, check=True).stdout.strip()
SAME = ["answer-key/llm-baseline/" + f for f in ("PROMPT.md", "prompt.py", "ask.py")]; FROZEN = [*SAME, "answer-key-200/key.json", "answer-key-200/METHOD.md", "answer-key-200/6_ask_chatbot.py"]
assert not git("status", "--porcelain", "--", *FROZEN) and not git("diff", "25c8042", "HEAD", "--", *SAME), "the prompt, the key or the code changed"
plan = git("log", "-1", "--format=%H", "--", *FROZEN); git("merge-base", "--is-ancestor", plan, "origin/fresh-200")
Q = [k for k in json.load(open(os.path.join(HERE, "key.json"))) if k.get("start_lat") is not None]
for k in Q: room(); ask.ask(f"{k['case']:03d}", prompt.fill(k), "chatbot", plan_commit=plan)
print(len(Q), "walks done")
