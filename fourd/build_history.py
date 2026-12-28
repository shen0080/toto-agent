"""Writes history_picks.csv: every method's pick on the draws of the past test (607-5424), for testing members' methods.
Never holds the sealed draws. Usage: python fourd/build_history.py   (about a minute; only needed again if a rule in methods.py changes)"""
import csv
import replay as R
from member_methods import HISTORY
from methods import METHODS

if __name__ == '__main__':
    picks = R.walk(R.read())[0]
    with open(HISTORY, 'w', newline='') as f:
        w = csv.writer(f, lineterminator='\n'); w.writerow(['draw', *METHODS])
        for d in R.tested(picks): w.writerow([d, *(picks[d][m] for m in METHODS)])
