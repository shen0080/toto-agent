# RSI formula search

`rsi.py` invents formulas from the building blocks in `features.py`, locks one per revision, plays 50 draws blind, is then
shown those results and changes how it searches. `experiment.py` runs it on real draws, on fake random draws, and on fake
draws with a formula secretly planted. `test_rsi.py` checks that no ticket can see its own result.

Fixed before the first run on real draws (28 Dec 2026, Singapore time):
- One real run, seed 1. The measure is average matching numbers over all blind draws (random picking: 0.735). It counts as
  a find only if fewer than 5% of the same searches on fake random draws do as well.
- 1,000 formulas per revision, 50 blind draws per revision, first revision at the 401st 6/49 draw.
- Draws 4143-4246 are never loaded by the search. They stay sealed for a final check.
- No language model is inside the loop, so nothing in it can remember published results.

Added after that run, before its own result was seen: a retest of the last formula (RSI v8) on the older draws 1001-2994,
which used 42 or 45 balls. The search never loaded them. It passes only if its average matches beat 36/balls with
one-sided p < 0.05. Eight more search seeds on the real draws are run only to see how much the result depends on the seed.

## Result, 28 Dec 2026
| | Average matches | 3+ wins | Money, $1 a draw |
|---|---|---|---|
| RSI on 748 real blind draws (3395-4142) | 0.791 | 19 | -$543 |
| Same search on 100 fake random histories | 0.738 | 14.5 | -$560 (middle run) |

- 5 of 100 fake histories did as well or better. The rule was fewer than 5, so this is not a find.
- Other seeds on the same real draws: 0.717 to 0.789; the average of all nine is 0.744.
- Retest on older draws: 0.777 against 0.800 by chance (45 balls), 0.842 against 0.857 (42 balls); p = 0.88. Failed.
- Practice score of the real run averaged 0.913, above all 100 fake runs (0.873 on average), but it did not carry over.
- Planted formulas: found in 12 of 12 (strong), 8 of 12 (medium) and 7 of 12 (faint) runs; a strong one built on a rhythm the agent
  has no block for was still partly found in 12 of 12.
- Groups 1 to 4 use typical (median) share amounts. The seven-column slip layout and the ink estimates are our own assumptions.
- `lock_next.py` saves an unproven test ticket; nothing here has replaced the picks on the website.

## Invented blocks, 29 Dec 2026

`invented.py` holds twelve methods made up for this project (parallel worlds, slime mould, Riemann zeros, quantum walk, frozen
magnet and others). Their rules were locked first and tested alone: none beat random picks on 1,048 draws of 6/49 and 1,694 of 6/45.
The closest, parallel_worlds, had p = 0.17 and 0.04 where 0.0042 was needed. The hourly search can combine them since 29 Dec 2026, with
no head start. The experiment above ran without them, and its draws are no longer fresh evidence for them.
