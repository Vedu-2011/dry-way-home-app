"""python3 answer-key/llm-baseline/test_prompt.py   No answer or hint from the key reaches the prompt, and replies are read the way the plan says."""
import json, pathlib, re, sys, unittest
sys.dont_write_bytecode = True
import ask, prompt, score
HERE = pathlib.Path(__file__).resolve().parent; KEY = json.loads((HERE.parent / "key.json").read_text()); Q = json.loads((HERE / "questions.json").read_text())
class Prompt(unittest.TestCase):
    def test_questions_hold_only_allowed_fields(self):
        self.assertEqual(len(Q), 60)
        for q, k in zip(Q, KEY):
            self.assertEqual(set(q), {"case", *prompt.SEEN})
            for f in q: self.assertEqual(q[f], k[f])
    def test_nothing_else_reaches_the_prompt(self):
        """Every key field that isn't allowed is swapped for a marker. The prompt must stay the same and hold no marker."""
        for k in KEY:
            p = prompt.fill({f: k[f] for f in prompt.SEEN}); marked = {f: v if f in prompt.SEEN else "LEAK-" + f for f, v in k.items()}
            self.assertEqual(prompt.fill(marked), p); self.assertNotIn("LEAK", p)
            self.assertNotIn(k["id"], p)
    def test_only_the_seven_blanks_change(self):
        t = (HERE / "PROMPT.md").read_text(); self.assertEqual(sorted(re.findall(r"\{(\w+)\}", t)), sorted(prompt.SEEN))
        parts = re.split(r"\{\w+\}", t); order = re.findall(r"\{(\w+)\}", t)
        for q in Q: self.assertEqual(prompt.fill(q), "".join(a + b for a, b in zip(parts, [str(q[f]) for f in order] + [""])))
    def test_meanings_are_copied_from_the_method(self):
        method, p = (HERE.parent / "METHOD.md").read_text(), (HERE / "PROMPT.md").read_text()
        rows = [l for l in p.splitlines() if l.startswith("| ")]; self.assertEqual(len(rows), 5)
        for l in rows: self.assertIn(l, method)
        self.assertIn(next(l for l in p.splitlines() if l.startswith("High-risk zone =")), method)
class Setup(unittest.TestCase):
    def test_runner_never_opens_the_key(self):
        for word in ("key.json", "key.csv", "engine-answers"): self.assertNotIn(word, (HERE / "ask.py").read_text())
    def test_no_key_no_tools(self):
        self.assertFalse([k for k in ask.ENV if k.startswith(("ANTHROPIC", "CLAUDE"))]); self.assertEqual(ask.FLAGS[ask.FLAGS.index("--tools") + 1], "")
class Reading(unittest.TestCase):
    def test_answers(self):
        F, N, C = score.FOUND, score.NONE, score.CANT
        for r, want in {"Hm.\nANSWER: dry way found": F, "**ANSWER: no dry way found on this map**": N, "**ANSWER:** can’t tell.": C, "ANSWER: dry way found\nWait.\nANSWER: can't tell": C, "ANSWER: <Dry way found>": F,
            "ANSWER: no dry way": None, "ANSWER: dry way found or can't tell": None, "dry way found": None, "": None}.items(): self.assertEqual(score.read(r), want, r)
    def test_gap(self): self.assertEqual(score.gap([1] * 50, [0] * 50), dict(points=100.0, low=100.0, high=100.0, says="ahead")); self.assertEqual(score.gap([1, 0] * 25, [0, 1] * 25)["says"], "too close to call")
if __name__ == "__main__": unittest.main()
