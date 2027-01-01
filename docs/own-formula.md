# Every method is its own formula

Jerry asked for it on 1 January 2027: members should be free to use methods that aren't on this site. The same day they added that methods and formulas "should mean the same thing", so "Design a method" has one section: a described idea and a mix of the site's ingredients both become a formula, with the same balance, divination check, bet type and past test. Live since 1 January 2027 ("Sure go live").

## Which AI
Ten ideas on 1 January 2027, both models free on Cloudflare within its 10,000 units a day (shared with the chat, the microphone and the forum bot):

| | Gemma 4 26B, the chat's model | gpt-oss-120b |
|---|---|---|
| Ideas it can do (8) | most wrong or faked, some answered in the wrong language | 7 as asked; the neural network was too heavy and used parts a formula doesn't have |
| Ideas to refuse (weather data, other members' methods) | 2 refused | 2 refused |
| Units for one formula | 8 to 24 | 100 to 230 |
| Time | 4 to 19 seconds | 13 to 54 seconds |

The two saw different instructions: draws newest first for Gemma, oldest first with ready-made counts for gpt-oss-120b, which also got the order wrong with the first set. So part of the difference is the instructions.

## How it runs
- `agent-chat` with `want: "formula"` asks gpt-oss-120b. The page checks the code with `formula.js` and asks once more if it fails. Each request counts, 10 a day for a member and 30 for everyone, so about 7,000 units at most.
- A saved method holds `code` (at most 6,000 characters) and `about`; the database checks their shape (`formula_ok`), never the code itself. A mix made by hand is saved as ingredients, as before.
- `agent/update.py` writes `site/past-draws.json` after each draw. `agent/build_history.py` writes `site/past-methods.json` when a method is added.
- The connector shows a formula's explanation, but not its next numbers.

## Left
1. Top 3: a formula can hold past winning numbers and so fake a perfect past result. Until Jerry decides, a formula stays out; a mix of the site's ingredients counts as before.
2. The Malaysian Toto games, 4D, and outside data one source at a time.
