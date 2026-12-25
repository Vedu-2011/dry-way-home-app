# 200 fresh walks: results

Run and scored once, Fri Dec 25 2026. The method was pushed before any school was drawn ([METHOD.md](METHOD.md), commit `3f6b586`), and the key was frozen before the app or the chatbot saw a walk (commit `6045f60`, checksums in `KEY.sha256`). App: commit `48cf0d8`, the live one that day, with its own live map download.
This is a check made by our own code. Nobody walked these routes and no expert has reviewed them.

## Score

**The app's first try gave the key's answer on 131 of 173 settled walks: 75.7% (68.8% to 81.5%).** 21 of the 42 misses were map-server errors. After each failed walk was asked once more it was 147 of 173.

| | App, first try (main score) | App, failed ones asked once more | School only | Always yes | Chatbot, no maps |
| --- | --- | --- | --- | --- | --- |
| **Settled walks (173)** | **131, 75.7%** (68.8% to 81.5%) | 147, 85.0% (78.9% to 89.5%) | 114, 65.9% (58.6% to 72.5%) | 108, 62.4% (55.0% to 69.3%) | 114, 65.9% (58.6% to 72.5%) |
| Plain starts (92) | 75, 81.5% (72.4% to 88.1%) | 86, 93.5% (86.5% to 97.0%) | 79, 85.9% (77.3% to 91.6%) | 76, 82.6% (73.6% to 89.0%) | 75, 81.5% (72.4% to 88.1%) |
| Zone in the way (81) | 56, 69.1% (58.4% to 78.1%) | 61, 75.3% (64.9% to 83.4%) | 35, 43.2% (33.0% to 54.1%) | 32, 39.5% (29.6% to 50.4%) | 39, 48.1% (37.6% to 58.9%) |
| All 200, settled or not | 146, 73.0% (66.5% to 78.7%) | 164, 82.0% (76.1% to 86.7%) | 128, 64.0% (57.1% to 70.3%) | 122, 61.0% (54.1% to 67.5%) | 128, 64.0% (57.1% to 70.3%) |
| **Says dry, key says none (59)** | 5, 8.5% (3.7% to 18.4%) | 5, 8.5% (3.7% to 18.4%) | 53, 89.8% (79.5% to 95.3%) | 59, 100% (93.9% to 100%) | 47, 79.7% (67.7% to 88.0%) |

Brackets are 95% Wilson intervals. "School only" asks one thing: is the school in the zone? A server error counts as a miss, as fixed before the run. The second column was also fixed before the run, and is only quoted next to the first.

**App minus each one, settled walks, in points** (95% range from resampling the walks):

| | School only | Always yes | Chatbot |
| --- | --- | --- | --- |
| First try | +9.8 (2.3 to 17.3) | +13.3 (5.2 to 21.4) | +9.8 (2.3 to 17.3) |
| Failed ones asked once more | +19.1 (12.7 to 25.4) | +22.5 (15.6 to 29.5) | +19.1 (12.1 to 26.0) |

- **The lead comes from the walks with the zone in the way.** On plain starts the app's first try (75) did no better than school only (79), always yes (76) or the chatbot (75).
- **The chatbot had no maps**, so this shows what a plain question gets you, not what a chatbot with map tools could do. It answered all 200.
- **This is lower than the first test**: 41 of 53 (77.4%) at first try there, 49 of 53 (92.5%) after asking again. There, failed servers were asked until they answered. Here, once. The ranges overlap, both at first try and after asking again.

## Says dry, key says none: 5 of 59

Walks 2, 81, 118, 137 and 142. In all five the key's program also found a way that stays out of the zone, about the same length, but over the 3,200 m (2 mile) limit set before the first test. The app has no limit, so it drew ways of 4,403 to 5,215 m (2.7 to 3.2 miles). By the rules fixed in advance these are the app's mistakes and they stay counted. The first test had none of these among its settled walks and one among its unsettled ones.

It also happened on 5 of the 27 unsettled walks here, so 10 of the 72 walks where the key's main answer is no dry way. Walks 34, 54 and 70 are over the length limit. On 9 and 88 the app reaches the school by another nearby path.

## Server errors

- First try: 25 of 200 walks (21 of the settled). 15 dropped connections, 4 HTTP 504, 3 HTTP 502, 3 HTTP 429, all while asking the street-map servers. A dropped connection can also be this computer's own network. After one more ask: 6 of 200 (4 of the settled).
- 200 schools were asked in a row from one computer that other jobs were using too, so this doesn't measure how often a family would see an error.
- **The first pass was cut once.** It stopped itself after 87 walks because the disk was nearly full, and went on 50 minutes later. Walks 88 and 89 were in flight with nothing saved, so they were asked again. No walk with a saved answer or a saved error was repeated.

## Every settled walk the app still missed: 26

12 bridge, 5 length, 4 server error twice, 3 bridge plus one more rule, 2 smaller map. On the 17 "can't tell" ones the key says there is no dry way.

| Walk | School | Key | App | Cause |
| --- | --- | --- | --- | --- |
| 2 | R O W V A Jr and Sr High School, IL | no dry way | dry way | **Length.** Both found a dry walk: 5,220 m in the key, 5,215 m in the app. The key stops at 3,200 m. |
| 12 | Jefferson Middle School, MI | no dry way | can't tell | **Bridge.** The key counts a bridge over the zone as wet, the app says it can't tell. Marked before the run. |
| 14 | Hampton-Dumont Middle School, IA | no dry way | can't tell | **Bridge.** The key counts a bridge over the zone as wet, the app says it can't tell. Marked before the run. |
| 38 | Bonanza Elementary School, OR | no dry way | can't tell | **Bridge.** The key counts a bridge over the zone as wet, the app says it can't tell. Marked before the run. |
| 49 | Gerald P. Carr Intermediate, CA | dry way | server error | **Server error twice.** The street-map server refused or dropped the request both times. |
| 68 | JEFFERSON ELEMENTARY SCHOOL, ID | no dry way | can't tell | **Bridge.** The key counts a bridge over the zone as wet, the app says it can't tell. Marked before the run. |
| 76 | ESTEM JUNIOR HIGH PUBLIC CHARTER SCHOOL, AR | no dry way | can't tell | **Bridge.** The key counts a bridge over the zone as wet, the app says it can't tell. Marked before the run. |
| 81 | Center for Academic Success #5 - Sierra Vista K-8, AZ | no dry way | dry way | **Length.** Both found a dry walk: 4,694 m in the key, 4,573 m in the app. The key stops at 3,200 m. |
| 106 | Andale Elem-Middle, KS | no dry way | can't tell | **Bridge.** The key counts a bridge over the zone as wet, the app says it can't tell. Marked before the run. |
| 112 | Career and Alternative Pathways to Education Center, MI | no dry way | can't tell | **Bridge.** The key counts a bridge over the zone as wet, the app says it can't tell. Marked before the run. |
| 118 | Willow Lake Elementary - 02, SD | no dry way | dry way | **Length.** Both found a dry walk: 4,409 m in the key, 4,403 m in the app. The key stops at 3,200 m. |
| 123 | V O Isom Central Elem School, IN | no dry way | can't tell | **Bridge and length.** The one way round uses a bridge over the zone and is 3,516 m. |
| 125 | Rock Ridge Elementary, NC | no dry way | can't tell | **Bridge.** The key counts a bridge over the zone as wet, the app says it can't tell. Marked before the run. |
| 134 | Cairo High School, GA | no dry way | can't tell | **Bridge and length.** The only walk uses a bridge over the zone and is 3,924 m. |
| 137 | Burton Pack Elementary, SC | no dry way | dry way | **Length.** Both found a dry walk: 4,628 m in the key, 4,627 m in the app. The key stops at 3,200 m. |
| 140 | Northview Middle, NC | no dry way | can't tell | **Bridge.** The key counts a bridge over the zone as wet, the app says it can't tell. Marked before the run. |
| 142 | Camp Hill MS, PA | no dry way | dry way | **Length.** Both found a dry walk: 4,717 m in the key, 4,701 m in the app. The key stops at 3,200 m. |
| 154 | NAVIT - Snowflake High School, AZ | no dry way | can't tell | **Bridge.** The key counts a bridge over the zone as wet, the app says it can't tell. Marked before the run. |
| 158 | GALLUP MIDDLE, NM | dry way | server error | **Server error twice.** The street-map server refused or dropped the request both times. |
| 160 | Springville Secondary School, IA | no dry way | can't tell | **Bridge.** The key counts a bridge over the zone as wet, the app says it can't tell. Marked before the run. |
| 166 | Plum City Middle School, WI | no dry way | can't tell | **Bridge.** The key counts a bridge over the zone as wet, the app says it can't tell. Marked before the run. |
| 174 | Tesnatee Gap Elementary (Old White Co. Intermediate), GA | no dry way | can't tell | **Smaller map.** Inside the app's 1,600 m the streets don't join up. The key's 2,000 m map has a dry walk of 6,597 m, over its limit. |
| 180 | PEARL RIVER CENTRAL HIGH SCHOOL, MS | no dry way | server error | **Server error twice.** The street-map server refused or dropped the request both times. |
| 182 | W P Grier Middle School, NC | dry way | server error | **Server error twice.** The street-map server refused or dropped the request both times. |
| 188 | Francis Scott Key Elementary/Middle, MD | no dry way | can't tell | **Smaller map.** Inside the app's 1,600 m the streets don't join up. In the key's map they do, over 4,771 m, and that walk touches the zone. |
| 193 | Tenafly High School, NJ | no dry way | can't tell | **Bridge and arrival point.** The way round uses a bridge over the zone, and the app cuts 65 m from a street to the school. The key only arrives by the nearest path. |

## Settled misses on the first try only

The other settled first-try misses are the server errors here, marked "yes". Walk 12 is in both tables: a server error first, then "can't tell". So 26 left, minus walk 12, plus the 17 marked "yes" makes the 42.

| Walk | School | Settled | Error | Key | App, second ask |
| --- | --- | --- | --- | --- | --- |
| 12 | Jefferson Middle School, MI | yes | HTTP 504 | no dry way | can't tell |
| 20 | CHASCO MIDDLE SCHOOL, FL | yes | HTTP 502 | dry way | dry way |
| 37 | Meredosia-Chambersburg Elem Sch, IL | yes | HTTP 429 | no dry way | no dry way |
| 39 | West Memorial, MA | yes | HTTP 504 | dry way | dry way |
| 53 | Dearborn Elementary Charter Academy, CA | yes | fetch failed | dry way | dry way |
| 64 | PS 232 LINDENWOOD, NY | yes | HTTP 504 | dry way | dry way |
| 83 | Kirkwood High, TN | yes | fetch failed | dry way | dry way |
| 91 | Seven Oaks Elementary, WA | yes | fetch failed | dry way | dry way |
| 96 | W.A. Bass Alternative Learning Center, TN | yes | HTTP 504 | dry way | dry way |
| 101 | Konawaena Middle School, HI | yes | fetch failed | dry way | dry way |
| 114 | West Hills S.T.E.M. Academy, WA | no | fetch failed | no dry way | no dry way |
| 116 | Stony Creek El Sch, PA | yes | HTTP 502 | no dry way | no dry way |
| 117 | East Gresham Elementary School, OR | yes | HTTP 502 | dry way | dry way |
| 124 | JACKSONVILLE LIGHTHOUSE HIGH SCHOOL, AR | no | fetch failed | dry way | dry way |
| 127 | Clark Colony Elementary - 05, SD | yes | fetch failed | dry way | dry way |
| 133 | Bailey APAC Middle School, MS | yes | fetch failed | can't tell | can't tell |
| 147 | Academy International Elementary School, CO | yes | HTTP 429 | dry way | dry way |
| 157 | Horace Mann Elementary School, IA | yes | fetch failed | dry way | dry way |
| 200 | WV Schools for the Deaf & the Blind, WV | yes | fetch failed | no dry way | no dry way |

## Unsettled walks the app missed: 10

These don't count in the main score. On them the key's own answer changes when one of its rules is changed a little.

| Walk | School | Key | App | Cause |
| --- | --- | --- | --- | --- |
| 9 | Beverly High, MA | no dry way | dry way | **Arrival point.** The app may reach the school from another nearby path. The key finds a dry way too when its nearest-path rule is off. |
| 34 | Oliver Ames High, MA | no dry way | dry way | **Length.** Both found a dry walk: 4,586 m in the key, 4,480 m in the app. The key stops at 3,200 m. |
| 54 | FONDA-FULTONVILLE SENIOR HIGH SCHOOL, NY | no dry way | dry way | **Length.** Both found a dry walk: 3,769 m in the key, 3,751 m in the app. The key stops at 3,200 m. |
| 70 | Sutton Early Learning Center, MI | no dry way | dry way | **Length.** Both found a dry walk: 3,624 m in the key, 3,622 m in the app. The key stops at 3,200 m. |
| 80 | West End Middle, TN | dry way | server error | **Server error twice.** The street-map server refused or dropped the request both times. |
| 88 | Cromwell High School, CT | no dry way | dry way | **Arrival point.** The app may reach the school from another nearby path. The key finds a dry way too when its nearest-path rule is off. |
| 120 | James L Cowart Elementary School, AL | no dry way | can't tell | **Bridge.** Same rule, marked before the run. |
| 145 | William Davies Middle School, NJ | dry way | can't tell | **A highway in between.** The app won't cut across US 40 to reach the school. The key joins from 162 m away without looking for one. |
| 146 | Southwest Guilford High, NC | no dry way | can't tell | **Smaller map.** The key's dry walk is 3,892 m, over its limit, and leaves the app's map. |
| 181 | Winnfield High School, LA | dry way | server error | **Server error twice.** The street-map server refused or dropped the request both times. |

## By state, settled walks

| State | Drawn | Settled | First try | Asked once more |
| --- | --- | --- | --- | --- |
| AK | 1 | 1 | 1 | 1 |
| AL | 6 | 2 | 2 | 2 |
| AR | 6 | 4 | 3 | 3 |
| AZ | 5 | 5 | 3 | 3 |
| CA | 6 | 5 | 3 | 4 |
| CO | 6 | 5 | 4 | 5 |
| CT | 4 | 3 | 3 | 3 |
| DC | 1 | 0 | 0 | 0 |
| FL | 6 | 6 | 5 | 6 |
| GA | 6 | 6 | 4 | 4 |
| HI | 1 | 1 | 0 | 1 |
| IA | 4 | 4 | 1 | 2 |
| ID | 2 | 2 | 1 | 1 |
| IL | 6 | 6 | 4 | 5 |
| IN | 6 | 6 | 5 | 5 |
| KS | 4 | 4 | 3 | 3 |
| KY | 6 | 6 | 6 | 6 |
| LA | 3 | 2 | 2 | 2 |
| MA | 6 | 4 | 3 | 4 |
| MD | 3 | 3 | 2 | 2 |
| ME | 2 | 1 | 1 | 1 |
| MI | 6 | 5 | 3 | 3 |
| MN | 6 | 6 | 6 | 6 |
| MO | 6 | 6 | 6 | 6 |
| MS | 3 | 3 | 1 | 2 |
| MT | 1 | 1 | 1 | 1 |
| NC | 5 | 4 | 1 | 1 |
| NE | 4 | 4 | 4 | 4 |
| NH | 1 | 0 | 0 | 0 |
| NJ | 6 | 5 | 4 | 4 |
| NM | 3 | 3 | 2 | 2 |
| NV | 1 | 1 | 1 | 1 |
| NY | 6 | 5 | 4 | 5 |
| OH | 6 | 5 | 5 | 5 |
| OK | 6 | 6 | 6 | 6 |
| OR | 6 | 5 | 3 | 4 |
| PA | 6 | 6 | 4 | 5 |
| RI | 1 | 1 | 1 | 1 |
| SC | 3 | 2 | 1 | 1 |
| SD | 3 | 3 | 1 | 2 |
| TN | 6 | 5 | 3 | 5 |
| TX | 6 | 5 | 5 | 5 |
| VA | 6 | 4 | 4 | 4 |
| WA | 3 | 2 | 1 | 2 |
| WI | 4 | 4 | 3 | 3 |
| WV | 6 | 6 | 5 | 6 |

One to six walks a state is far too few to compare states.

## What this does and does not show

- **No score here describes US schools.** Every school has a flood zone within 800 m, and half the starts were picked to have the zone in the way.
- The app and the key read the same public maps. If a map is wrong, both are wrong. This says nothing about real floods.
- AI wrote the app, the key's program and this test.
- Most of the misses that aren't server errors come from rules known to differ before the run: bridges, length and map size. They were left as they are, and counted.
- Where both found a dry way (116 walks) the lengths were more than 5% apart on 30. The app's was shorter on 29 of those.
- The app was not changed because of this test. Any later score on these 200 walks is not blind.
- A second method checked the key before the freeze. It could judge 173 walks, not the same 173 as the settled ones, and agreed on all of them. It shares the key's maps and path rules, so it can't catch a wrong rule.
- School only and the chatbot both got 114, and that is a coincidence: they differ walk by walk.
- No mistake in the key turned up while tracing the misses, so there is no ERRATA.md.

## Run it again

`7_score.py` makes `score.txt` and `answers.json` from the files in this folder. `10_misses.py` prints the miss tables. `8_why.py` and `9_look.mts` show how the causes were found and need the saved maps, which are too large for the repo (checksums in `KEY.sha256`).
