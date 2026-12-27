"""Lock divination-checked combinations for one draw. Refuses to overwrite.
Usage: python3 run_checked.py DRAW_NUMBER YYYY-MM-DD METAPHYSICAL_PICKS.json OUT.json"""
import datetime as dt, json, os, sys
from checks import CHECKS, checked
draw, day, src, out = int(sys.argv[1]), dt.date.fromisoformat(sys.argv[2]), json.load(open(sys.argv[3])), sys.argv[4]
if os.path.exists(out): sys.exit(f'{out} is already locked')
if src['draw_number'] != draw: sys.exit('the picks file is for another draw')
base = dict(chinese_iching=src['picks']['chinese_iching'], chinese_bazi=src['picks']['chinese_bazi'], combined_vote=src['statistical_picks']['combined_vote'])
picks, notes = {}, {}
for g, t in base.items():
    for c in ('plum_blossom', 'bazi_element'):              # moon blocks are the coin-toss control, so not played
        p, k, ok = checked(t, day, CHECKS[c])
        picks[f'{g}+{c}'] = p; notes[f'{g}+{c}'] = dict(before=t, redraws=k, accepted=ok)
json.dump(dict(draw_number=draw, draw_date=str(day), locked_at=dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'), picks=picks, checks=notes), open(out, 'w'), indent=1)
print(json.dumps(picks), json.dumps(notes))
