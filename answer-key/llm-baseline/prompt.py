"""Builds the prompt. It takes only the seven things the chatbot may see. `python3 answer-key/llm-baseline/prompt.py` draws questions.json from the key, without any answer."""
import json, pathlib
HERE = pathlib.Path(__file__).resolve().parent
SYSTEM = "You answer questions about places in the United States. Follow the answer format exactly."
SEEN = ("name", "city", "state", "school_lat", "school_lon", "start_lat", "start_lon")

def fill(walk):
    text = (HERE / "PROMPT.md").read_text()
    for f in SEEN: text = text.replace("{" + f + "}", str(walk[f]))
    return text

if __name__ == "__main__":
    rows = [{f: r[f] for f in ("case", *SEEN)} for r in json.loads((HERE.parent / "key.json").read_text())]
    (HERE / "questions.json").write_text(json.dumps(rows, indent=1, ensure_ascii=False) + "\n"); print(len(rows), "questions")
