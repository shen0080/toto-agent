"""Scores members' tickets and saves new ones before each draw. Runs after update.py.

Needs SUPABASE_URL and SUPABASE_SECRET_KEY; does nothing without them. Only method settings and numbers
are read here, and the 八字 of members whose methods use it, never names or email addresses. Nothing about members is written to the repository.
"""
import datetime as dt, json, os, sys, urllib.request
from methods import method_ticket, replay_wins
from money_score import NotPublished, cost, prize
from recipes import ROOT, rows
from update import SGT, draw_time, prize_shares

PAGE = 1000


def api(path, body=None, method=None, prefer=None):
    key = os.environ['SUPABASE_SECRET_KEY']
    h = {'apikey': key, 'Content-Type': 'application/json', 'User-Agent': 'toto-agent'}
    if not key.startswith('sb_secret_'): h['Authorization'] = f'Bearer {key}'          # older service_role keys
    if prefer: h['Prefer'] = prefer
    req = urllib.request.Request(os.environ['SUPABASE_URL'].rstrip('/')+'/rest/v1/'+path, method=method,
                                 data=None if body is None else json.dumps(body).encode(), headers=h)
    with urllib.request.urlopen(req, timeout=60) as r: t = r.read()
    return json.loads(t) if t else None


def every(path):
    out = []
    while True:
        page = api(f'{path}&limit={PAGE}&offset={len(out)}'); out += page
        if len(page) < PAGE: return out


def settle(tickets, r, shares):
    """Prize for each ticket. One that needs an amount that isn't published yet is left for the next run."""
    out = []
    for t in tickets:
        try: out.append(dict(method_id=t['method_id'], matches=len(set(t['numbers']) & set(r['win'])), prize=prize(t['numbers'], r['win'], r['extra'], shares)))
        except NotPublished as e: print(f"draw {r['draw']}, method {t['method_id']}: {e}")
    return out


def sync(now):
    results = {r['draw']: r for r in rows()}; shares = None
    for d in sorted(results)[-12:]:                                                   # safe to repeat: scored tickets stay as they are
        waiting = every(f'tickets?select=method_id,numbers&draw=eq.{d}&prize=is.null&order=method_id')
        if not waiting: continue
        if shares is None: shares = prize_shares()
        done = settle(waiting, results[d], shares.get(d))
        if done: print(f"draw {d}: scored {api('rpc/score_draw', dict(p_draw=d, p_results=done))} member tickets")
    methods = every('methods?select=id,user_id,rules,replay_wins&retired_at=is.null&order=id')
    born = {}
    if any('my_bazi' in m['rules']['weights'] for m in methods):
        born = {p['id']: (tuple(p['bazi']), p['luck'] and tuple(p['luck'])) for p in every('profiles?select=id,bazi,luck&bazi=not.is.null&order=id')}
    n = max(results)+1; path = os.path.join(ROOT, 'picks', f'{n}.json')
    if os.path.exists(path):
        with open(path) as f: x = json.load(f)
        day = dt.date.fromisoformat(x['date'])
        if now < draw_time(day):
            have = {t['method_id'] for t in every(f'tickets?select=method_id&draw=eq.{n}&order=method_id')}
            new = [dict(method_id=m['id'], draw=n, date=str(day), numbers=t, cost=cost(t)) for m in methods if m['id'] not in have
                   for t in [method_ticket(m['rules'], x['tickets'], n, day, born.get(m['user_id']))] if t]
            for i in range(0, len(new), PAGE): api('tickets', new[i:i+PAGE], prefer='resolution=ignore-duplicates')
            print(f'draw {n}: saved {len(new)} member tickets')
    todo = [m for m in methods if m['replay_wins'] is None][:200]
    if todo:
        with open(os.path.join(ROOT, 'agent', 'history_tickets.json')) as f: h = {int(k): v for k, v in json.load(f).items()}
        for m in todo: api(f"methods?id=eq.{m['id']}", dict(replay_wins=replay_wins(m['rules'], h, results, born.get(m['user_id']))), 'PATCH')
        print(f'tested {len(todo)} new methods on past draws')


if __name__ == '__main__':
    if not os.environ.get('SUPABASE_URL') or not os.environ.get('SUPABASE_SECRET_KEY'): sys.exit(print('member accounts are not set up yet'))
    sync(dt.datetime.now(SGT))
