# Why not just ask a chatbot?
Written Dec 25, 2026 by Claude Code, before the chatbot was asked anything. This file, the prompt, the questions and the scripts are committed and pushed first. `ask.py` refuses to run if any of them changed after that.

One plain chatbot prompt takes the same 60 walks the app was scored on. Each walk is asked once and scored once, and the result is published whichever way it goes.

## What I already knew
The key and the app's scores are from Dec 23. On the 53 settled walks the app matched the key on 41 at first try and on 49 after asking failed map servers again. "Is the school in the zone?" matched on 31. The key says "dry way found" on 28 of the 53, "no dry way" on 23 and "can't tell" on 2, so always saying "dry way found" will score 28. The chatbot has seen none of these walks from me.

## The chatbot
- **Model:** `claude-sonnet-5-6`, thinking effort high, through Claude Code's `claude -p`. No paid key, so $0.
- A fresh session for every walk, in an empty folder, with no tools, no web, no project files and no memory. One reply.
- **What it is given** (`PROMPT.md`, filled in from `questions.json`): the school's name, city, state and map point, the start's map point, and the meaning of the three answers, copied from `../METHOD.md`. Nothing else about the walk.
- **What it is not given:** the key's answer, whether the walk is settled, plain or across, the look-up of the school's zone, or any walk length. `test_prompt.py` checks this.
- The prompt says that "can't tell" is about what the maps show, not about how sure the chatbot is. Without that line it could fairly answer "can't tell" every time, because it has no maps, and it would get 2 of 53.
- **A bad reply is a miss.** That means no answer line, or an answer that isn't one of the three. Any reply that arrives is final. Only a call that brings back nothing (lost connection, usage limit, 15 minutes of silence) is made again, and those are counted.

## Scoring, fixed now
- **Main score:** the 53 settled walks, same answer as the key, with the 95% Wilson interval from `../5_score.py`.
- Beside it, on the same 53: the app at first try, the app after asking again, "is the school in the zone?", and one more simple rule, **always say "dry way found"**.
- Also: plain and across apart, all 60, how often the chatbot says "can't tell", and **the worst mistake: it says a dry way exists where the key says none, out of 23**.
- **The comparison:** app minus chatbot on the same 53 walks, for each app column, with a 95% range from resampling the 53 walks 10,000 times (seed 20261225). If the whole range is above zero the app is ahead, if it's all below zero the chatbot is, and otherwise it's too close to call.

## Limits known now
- **The chatbot has no maps.** This shows what a plain question gets you, not what a chatbot with map tools could do.
- It isn't told every rule the key uses: that a bridge over the zone counts as wet, how streets are joined, or how big the map is. The app didn't follow the key's bridge rule either.
- One chatbot, one prompt, one effort setting and one try.
- AI wrote the app, the key's program and this test. Nobody walked these routes.
- Half the starts were picked to have the zone in the way, so no score here describes US schools.
- 53 walks give wide ranges.

## Changed after the first commit, before any real walk was asked
Nothing yet.
