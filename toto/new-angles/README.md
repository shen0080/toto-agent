# New angles, 28 Dec 2026

The rules were fixed first, in [PLAN.md](PLAN.md). Draws 4143 onward were not used.

## 1. Structure of any shape (`structure.py`): not found
Ten tests on 1,148 draws of 6/49 and 1,794 draws of 6/45, against 1,000 fake random histories each. None met the rule.
Closest: number spacing in 6/49 (p = 0.007, needed 0.0025), which vanished in 6/45 (p = 1.0). Next: any_rhythm, p = 0.03, then 0.52.
What it could have caught at the strict bar, with ball weights varying by about 30%: secret ball sets in 85% of planted
6/49 histories; equipment replaced three times in 100%. At 20%: 30% and 98%. At 10%: 2% and 13%, so small flaws could be missed.

## 2. The players (`crowd.py`): a real, repeatable pattern
Learned from 207 draws (3832-4038), then forecast 104 unseen draws (4039-4142).
- Forecast against actual group 7 winners, after allowing for sales: correlation 0.90, p < 0.0001. Groups 3-6: 0.65 to 0.84.
- Most played: 8, 9, 11, 12, 7, 5, 6, 10. Least played: 41, 46, 47, 39, 44, 40, 37, 48.
- Median group 4 share in the unseen draws: $340 when the numbers were popular, $415 when unpopular.
- Example: draw 4028 (4 7 11 14 21 28) had 13 jackpot winners, $91,571 each.
This doesn't say which balls come out. It says how many people share the prize when they do.

## 3. The prize pool (estimated prize money per $1 line, before draw 4143)
| | Popular ticket (top 1%) | Typical | Unpopular (bottom 1%) |
|---|---|---|---|
| Average over draws | $0.43 | $0.49 | $0.55 |
| Largest jackpot ($13.5m) | $0.56 | $0.73 | $0.90 |

The best real draw for the unpopular ticket was worth $0.91, so every line still loses on average.
These are model estimates: jackpot sharing uses the strength fitted on group 3, and the number-by-number model can't see
popular shapes such as lines on the slip.

## Data
Winner counts: github.com/TheEverestLab/TOTO-SG-Data, `toto/draws-all.json` (from draw 3832). `jackpotAmount` there is per winner
when the jackpot is won. Run `python3 structure.py` (2 minutes) and `python3 crowd.py draws-all.json`.
