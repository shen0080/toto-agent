# Every method is its own formula

Jerry asked for it on 1 January 2027: members should be free to use methods that aren't on this site. The same day they added that methods and formulas "should mean the same thing", so "Design a method" has one section: a described idea and a mix of the site's ingredients both become a formula, with the same balance, divination check, bet type and past test. This branch holds the preview; nothing is live.

## Which AI
Ten ideas on 1 January 2027, both models free on Cloudflare within its 10,000 units a day (shared with the chat, the microphone and the forum bot):

| | Gemma 4 26B, the chat's model | gpt-oss-120b |
|---|---|---|
| Ideas it can do (8) | most wrong or faked, some answered in the wrong language | 7 as asked; the neural network was too heavy and used parts a formula doesn't have |
| Ideas to refuse (weather data, other members' methods) | 2 refused | 2 refused |
| Units for one formula | 8 to 24 | 100 to 230 |
| Time | 4 to 19 seconds | 13 to 54 seconds |

The two saw different instructions: draws newest first for Gemma, oldest first with ready-made counts for gpt-oss-120b, which also got the order wrong with the first set. So part of the difference is the instructions.

## Before it can go live
1. `agent-chat`: answer formula requests with gpt-oss-120b, check the code with `formula.js`, ask once more if it fails, and set its own daily limit. 30 formulas a day use up to about 7,000 units.
2. Database: let a saved method hold `code` (at most 6,000 characters) and `about`. The connector for members' agents must refuse or support it.
3. After each draw: `agent/members.py` picks and scores formula methods by calling `formula.js` with Node, and `past_test.py` leaves them to a Node test. `agent/update.py` runs `agent/formula_draws.py`.
4. Top 3: a formula can hold past winning numbers and so fake a perfect past result. Now that every method is a formula, Claude suggests ranking only on draws after a method was saved; Jerry decides.
5. Privacy page: name the model, and say that the site's owner and moderators can read formulas.
6. Methods saved before this keep their old settings; their cards show the same rule written as a formula. The dream page can't combine a dream with a formula method yet.
7. Later: the Malaysian Toto games, 4D, and outside data one source at a time.
