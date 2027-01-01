# TOTO agent

An automatic agent that picks Singapore TOTO numbers before every draw, scores itself afterwards and publishes the full record on a website.

**It does not improve anyone's odds.** On 1,048 past draws no method clearly beat random picks. Any ticket has about a 1 in 54 chance of matching 3 or more numbers.

## After every draw

`.github/workflows/update.yml` runs `agent/update.py` four times a day, Singapore time. GitHub's timer often runs late, so the database starts `clock.yml` every 10 minutes, every 5 from 6pm to midnight (`supabase/functions/update-timer`), which starts any update that is owed and one whenever a source has a result the site lacks, and `agent/check_picks.py` stops a late run from saving picks after a draw has closed. When there is a new result it:

1. fetches the result from two public sources, and stops if they disagree
2. scores every saved pick: prize money minus the S$1 bet, with 3 or more matches counted as a win (2 plus the additional number is -1)
3. updates what it has learned, tries 20 new recipes and 5,000 new formulas of its own, and may add a challenger
4. saves the picks for the next draw, before it happens
5. updates the website

The site calls this recursive self-improvement training, and version 1.x "revision 1". A challenger replaces the current version only if it wins more on draws neither has seen, and its evidence passes a bar set so that all challengers together have at most a 5% chance of a lucky promotion.

## Every hour

`.github/workflows/train.yml` runs `agent/train.py`. The agent replays past draws in a sandbox, sees each result only after its pick is locked, and plays the same number of fake random histories as a luck check. What it learns is saved on the `training` branch, never on `main`. After each draw, the best formula from this training joins the challengers (at most 5 formulas at a time). Its formulas are built from 63 ingredients, 12 of them invented for this project (`toto/rsi/invented.py`). The hourly scores never promote anything: only new draws can. The site's Hourly training page (`site/training.html`) reads `training.json` straight from the `training` branch, so it shows a new run without a new release of the site. Its Hour by hour chart has a zoom slider: the last 72 runs are kept one by one, every day before that as one line in `days`, and days older than 400 as months, so the chart always reaches back to the start without getting crowded. Its words for the ingredients are in `site/training-names.js`.

The Malaysian Toto games (6/50, 6/55 and 6/58) train the same way, each in its own job and with its own file on the `training` branch (`training-star.json`, `training-power.json`, `training-supreme.json`), so nothing learned in one game reaches another. Games without a bonus ball have 61 ingredients. The draws set aside in `malaysia/games.py` are never trained on. After each scored draw, `malaysia/lotto.py` puts the best new formula on trial under the same rules as in Singapore.

The four 4D games train too (`fourd/formula4d.py`, files `training-4d-GAME.json`). A 4D formula gives each digit a value in each of the four places, and the highest digit in each place makes the number. It is scored on digits in the right place, 0.4 of the 4 by luck, because exact wins are too rare to learn from. It has 57 ingredients. The page is `site/4d-training.html`, and the trial rules are in `fourd/update.py`.

## Where things are

| Path | What it holds |
|---|---|
| `agent/` | the update, the recipes and past tickets used for learning |
| `toto/rsi/drills.py`, `agent/debate.json`, `docs/debates/` | the practice drills that teach the search its settings, and the formulas and record of the debate between AI models |
| `agent/train.py`, `agent/formulas.py`, `toto/rsi/` | the agent's search for its own formulas, and the first experiment with it |
| `toto/` | the prediction methods, their test scores and all past results |
| `agent/invented_picks.py` | the twelve methods the agent invented itself, tested on past draws. The ten that won most often have picks and can be used in members' methods; the agent's own pick doesn't use them |
| `picks/` | saved picks, one file per draw; never edited. `picks/extra/` holds numbers for methods added after a draw's picks were saved but before the draw: shown and usable by members, never in the agent's record |
| `state.json` | versions, challengers and live scores |
| `site/` | the website: `index.html` (content), `style.css` (all styling), `app.js` (fills in `data.json`), `dream.html` (dream decipherer, runs in the browser and stores nothing) |
| `agent/winners.py`, `site/winners.js` | the numbers that won a prize in a real draw, on every game's Winning picks page. Only picks saved before the draw count, and the random rival is left out |
| `agent/past_wins.py`, `site/past/` | the second part of that page, marked as a test: each method's biggest wins on past draws. Run it again for each game when a method is added |
| `site/crowd.js`, `toto/new-angles/` | the crowd score on the picks, and the study of players it comes from |
| `site/bet-size.html`, `toto/bet-size/` | how much to bet: the chance of being ahead for each amount and length of play, beside the lottery that the Selbees beat. `python3 toto/bet-size/bet_size.py DRAWS-ALL.json` works it out again |
| `schedule.json`, `fourd/schedule.json` | special draws, such as `{"4248": "2027-01-01 21:30"}`. `agent/upcoming.py` reads the day and time from the result sources and fills them in; a line can also be added by hand |

## 4D

`site/4d.html` is the same experiment for Singapore Pools 4D, reached with the switch beside the logo. It has its own agent, record and revisions, and shares the members' forum. Everything else is in `fourd/`: `methods.py` (22 methods and 3 votes), `bets.py` (costs and prizes), `replay.py` (the past-draw test, writes `scores.json`), `update.py` (after every draw, in the same workflow) and `picks/`. A draw is used as soon as a fast source is sure of it, or when two public sources agree on all 23 numbers (`fourd/update.py`). `site/live.js` shows a new result on Home before that, straight from the source. Draws 5425 to 5580 are set aside for one final check: nothing scores them. On 4,818 past draws no method clearly beat luck.

`fourd/extra.py` holds the 4D methods the agent's own pick does not use: twelve inventions, three solar methods, the vote of statistics and metaphysics, and three methods with a divination check. It tests them on past draws of all four 4D games and writes their scores and `history_extra.csv`; run it after `fourd/replay.py` or `malaysia/run.py --replay`. The ten inventions furthest above luck can be used in members' methods. Picks saved before these methods existed stay as they are: `picks/extra/` holds the new methods' numbers for that draw.

`site/4d-dream.html` turns a dream into one 4D number. It reads the dream with the same `dream.js` as the TOTO page, and `dream4d.js` holds the 4D rules. `fourd/dream_check.js` tests those rules on past draws. `site/side.js` keeps the 4D menu on the pages both sides share, such as the forum. When the 4D menu changes, change it in every `4d*.html` page and `side.js`; `tests/test_4d_dream.js` checks that they match. A member can combine a dream with their 八字 or a 4D method; that happens in the browser and nothing is saved.

Members' 4D methods are on `site/4d-methods.html`. `member_methods.py` has the rules, `site/pick4d.js` runs them in the browser, and `members.py` saves and scores the numbers after each update. A method can also ask for a balance (`mix`) and a divination check (`check`): its number is then the one with the most votes among those that pass. Both are left out of the settings when not used. They have their own tables (`methods_4d`, `tickets_4d`) beside the TOTO ones. `history_picks.csv` holds every method's past picks for the test on past draws, made by `build_history.py`.

## Malaysian 4D and Toto

Magnum, Sports Toto and Da Ma Cai 4D are on the 4D pages, and Star 6/50, Power 6/55 and Supreme 6/58 on the TOTO pages, behind one row of buttons (`site/games.js`). Every name starts with its country code, such as SG or MY, and `COUNTRY` there is where another country is added. Each game has its own agent, record and revisions, in simulated ringgit, never added to the Singapore dollars. Everything else is in `malaysia/`: `games.py` (prizes, and the draws set aside), `sources.py` (a result counts when 4dlivetoday.com has checked it, or when two separately collected sources agree on every number), `four.py` and `lotto.py` (the Singapore methods on these games), `results/` (past draws), `scores/` (the past test) and `run.py` (after every draw, in the same workflow). A draw's number there is its date. `run.py --test` runs the past test again. On past draws no method clearly beat luck in any of the six.

Draws are on Wednesdays, Saturdays and Sundays; special Tuesdays go in `malaysia/special.json` and are also read from 4dlivetoday.com, which asks for the credit line on the site. Members' methods play these games too: a TOTO method the three Toto games, a 4D method the three 4D ones. `malaysia/members.py` saves their numbers and scores, each game apart, in tables of their own (`tickets_abroad`, `tickets_4d_abroad`).

A visitor who hasn't chosen a game sees their own country's first, or Singapore's if we have none for it. `site/games.js` asks `/where` on the Cloudflare Worker (`cloudflare/mcp.js`), which answers with two letters and keeps nothing. If it doesn't answer within a second, the device's time zone decides.

## News ticker
`site/ticker.js` runs a slim news line along the foot of every page except `allow.html`: the best past return, the live record, the last training and a countdown to the next, the revision, the next draw, the last result and the odds. It follows the side and game the visitor chose and reads the same files as the pages. The best return uses only the plainest bet (Ordinary or Big), because one jackpot decides the bigger ones, and it always says how much of it is luck. The label opens a list of every game on both sides. Visitors can pause it, and it stands still for those who asked for less motion.

## Sharing numbers
`site/share.js` puts a Share button beside the picks, a method's numbers and dream numbers. It opens WhatsApp, Teams, Telegram and other apps with the message filled in; the visitor picks the friend and presses Send there, and nothing passes through us. The message carries the odds, and never a dream's words, a 八字 or a method's settings. Teams takes 200 characters and only opens this way on a computer, so phones use their own list of apps for it. LINE opens on phones only.

## Visit count
`site/visit.js`, on every page, adds one to the day's number for that page (`supabase/migrations/20261231120000_visits.sql`), and for a new visit one to the day's number for its country. It saves nothing else about a visitor. The owner's page shows the totals. The owner, moderators, automated browsers and copies of the site elsewhere aren't counted.

## Gut feeling test
`site/gut.html`: members lock in six numbers they sense before each draw, once and for good. `agent/members.py` opens the next draw and scores the last one, and the database checks every deadline. `site/gut-luck.js` works out how often luck alone does as well. The page shows only totals, never names. The bar, fixed on 29 December 2026: 20 scored draws and less than 1 in 100 by luck, divided by the number of people with 20 draws, then the same again over 20 new draws.

`site/4d-gut.html` is the same test for Singapore 4D, with the same scripts and bar. A member locks in one number, scored by its digits in the right place of the 1st prize (0.4 by luck). `fourd/members.py` opens and scores its draws, in the tables `gut_draws_4d` and `gut_picks_4d`.

Both pages also show a luck index out of 100: the member's saved 八字 against the next draw's day (in `site/bazi.js`, points fixed on 31 December 2026). It runs in the browser and saves nothing. The 通关 ingredient uses it. Beside it is a 盲派 index (`site/blind-luck.js`), which asks whether the day brings 财 to the member's own side; no ingredient uses that one. Members without a saved 八字 are sent to the page that works it out.

## Bet tracker
`site/tracker.html`: members record the Singapore and Malaysian TOTO and 4D bets they really placed, with the method, bet type, numbers and stake, and see the return (ROI) for each method and bet type. It is private and apart from the simulated scores. S$ and RM are never added together. `agent/results_file.py` writes the results it needs to `site/results.json` and `site/my/results.json`, and `site/prizes.js` works out the prizes in the browser. `tests/test_prizes.py` compares those rules with the Python ones. "Save or share" makes a CSV, Excel or PDF file in the browser (`site/files.js`, `site/tracker-save.js`), hands it to an app on the device, or keeps one Google Sheet up to date once `drive` is set in `site/config.js` (docs/accounts.md, section 2). A bet the member removes stays in the table with `removed_at`: hidden on the page and out of every total, and crossed out in the spreadsheet. To add a game: its line in `games.js`, its results in a `results.json`, its prizes in `prizes.js`, and its costs in the database function `bet_cost`.

## Connector for people's own AI agents
`supabase/functions/mcp/` is a remote MCP server for members' own agents, at `https://mcp.tiobehpio.com/member`. A Cloudflare Worker (`cloudflare/mcp.js`, named `toto-connector`) passes requests on to the Supabase function. The member logs in and presses Allow (`site/allow.html`). There is no open address any more: the first one, `/mcp`, answers with where to go.

An agent can read results, saved picks, records, the hourly training and revisions for all eight games, check numbers, turn a dream into numbers, get the reading behind the pick and read the forum (`index.ts`, `games.ts`, `more.ts`). All of that is public on the site; the forum is read as a visitor. It can also list the member's methods and save new ones (`member.ts`). If the member ticks the box on the Allow page or in their list of agents, it can rename and retire methods, take the gut feeling test (`self.ts`), keep their bets (`bets.ts`) and use their 八字 (`self.ts`). An agent's token would otherwise open everything its member can, so the migrations `agents` and `agents_more` refuse it all but the functions on one list, and check each choice in the database. Every prediction carries its odds. Setup and rules for later changes: `docs/accounts.md`, section 7.

It uses the site's own scripts (`site.ts` and `more.ts` load them), so a changed rule needs no copy, only a new deploy. After a change to any of these, a method or a name: run `deno run -A tests/mcp_test.ts`, push to main, then deploy. Pushing alone doesn't change the connector. To deploy, give the Supabase function `mcp` (JWT checking off) this one file, with the commit's full id:

```ts
import { handle } from "https://raw.githubusercontent.com/shen0080/toto-agent/COMMIT/supabase/functions/mcp/index.ts";
Deno.serve(handle);
```

## Rules worth keeping

- Don't change a method's rules. A changed rule is a new method and has to be judged on draws it hasn't seen.
- Draws 4143 to 4246 are set aside for one final check. Nothing here scores them.

## Run it yourself

```
pip install -r requirements.txt
python tests/test_update.py
python tests/test_winners.py
node tests/test_dream.js
node tests/test_crowd.js
node tests/test_gut.js
node tests/test_luck_index.js
node tests/test_share.js
node tests/test_4d_dream.js
node tests/test_live.js
deno run -A tests/mcp_test.ts
python agent/update.py
python fourd/test_fourd.py
python fourd/test_members.py
python fourd/update.py
python malaysia/test_malaysia.py
python malaysia/test_members.py
python malaysia/run.py
```

## Sources

Results: [TOTO-SG-Data](https://github.com/TheEverestLab/TOTO-SG-Data) and [SingaporePools](https://github.com/playingmeow/SingaporePools). Solar data: [GFZ Potsdam](https://kp.gfz.de/) (CC BY 4.0); sunspot numbers WDC-SILSO (CC BY-NC 4.0). Not connected to Singapore Pools.

## Member accounts
Members sign in with Google or email, design up to 3 methods with fixed settings or with the agent's help, and see each one tested on past draws within minutes. Five ingredients use the member's own 八字, each a traditional way to choose the helpful element: 扶抑 (`my_bazi`), 通关, 调候, 病药 and 从旺 (`WAYS` in `agent/bazi.py` and `site/bazi.js`). A method can be replaced 24 hours after it was saved. The top 3 of each game counts only real draws after a method was saved (`live_results`), because past winning numbers can be written into a formula: the share of random pickers it does better than, from 5 draws and 1 win on. It shows the username and the result, never the method, which only its owner, the site's owner and the moderators can see. `malaysia/past_test.py` does the test for all eight games, started by the database through `update-timer` and `test-methods.yml`; `malaysia/build_history.py` writes the past picks it needs for the Malaysian games, so run it again when a method is added. Past draws are known in advance, so a good past test is hindsight, not better odds. Setup, costs and where keys go: [docs/accounts.md](docs/accounts.md). Nothing a member types is ever run by the browser or a server as code, or changes the agent.

### Own formulas
A member describes any idea and an AI, gpt-oss-120b on Cloudflare's free units, writes it as a formula (`supabase/functions/agent-chat/formula.ts`; 10 a day for a member, 30 for everyone, `FORMULAS_PER_MEMBER` and `FORMULAS_PER_DAY`). `site/formula.js` reads the formula and works out each step itself, so it can only reach past draws, dates and arithmetic, and has a limit on steps and memory. `site/formula-test.js` tests it on the same 1,048 draws as every method, `site/maker.js` is the section on the methods page, and `agent/formula_draws.py` writes the draws it may use. After each draw and for the past test, `agent/member_formula.py` runs the same scripts in Node. A mix made by hand is saved as its ingredients, so it also plays the Malaysian games; a formula plays Singapore TOTO only. Tests: `node tests/test_formula.js`, `tests/test_pick.py`, `tests/own_formulas.sql`. Choices and what is left: `docs/own-formula.md`.
