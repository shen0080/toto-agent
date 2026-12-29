"""The last check before the update saves to the repository. Stops the save if it would add picks for a draw that has already
closed, or change or delete picks that are saved. A run that began just before a draw and finished after it is stopped here,
and the next run scores and saves without those picks.

Usage: git add -A && python agent/check_picks.py
"""
import datetime as dt, json, re, subprocess, sys
from update import SGT, draw_time


def problems(changes, read, now):
    """changes: lines of git diff --cached --name-status --no-renames. read(path): the saved picks."""
    out = []
    for kind, path in (x.split('\t') for x in changes):
        if not re.fullmatch(r'((fourd/)?picks|malaysia/picks/[a-z]+)/\d+\.json', path): continue
        if kind != 'A': out.append(f'{path} is already saved and must not change')
        elif now >= draw_time(dt.date.fromisoformat(read(path)['date'])): out.append(f'{path} is too late: its draw has closed')
    return out


if __name__ == '__main__':
    git = lambda *a: subprocess.run(['git', *a], check=True, capture_output=True, text=True).stdout
    bad = problems(git('diff', '--cached', '--name-status', '--no-renames').splitlines(), lambda f: json.loads(git('show', f':{f}')), dt.datetime.now(SGT))
    if bad: sys.exit('Nothing was saved.\n'+'\n'.join(bad))
