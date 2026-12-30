"""Scores members' 4D picks and gut feelings, and saves new ones before each draw. Runs after update.py, in its own step after agent/members.py.

Needs SUPABASE_URL and SUPABASE_SECRET_KEY; does nothing without them. Only method settings and numbers are read here, and the 八字 of
members whose methods use it, never names or email addresses. Nothing about members is written to the repository.
"""
import datetime as dt, os, sys
import replay as R
from bets import cost, hits, prize, terms
from member_methods import member_number, past_test
from update import HERE, SGT, draw_time, load, with_extra
import database as DB


def scored(ticket, result):
    n, b = ticket['number'], ticket['bet']
    return dict(method_id=ticket['method_id'], hits=sum(hits(terms(n, b)[1], result)), prize=prize(n, b, result))


def sync(now):
    results = R.read(); last = max(results)
    for d in sorted(results)[-12:]:                                                   # safe to repeat: scored tickets stay as they are
        waiting = DB.every(f'tickets_4d?select=method_id,number,bet&draw=eq.{d}&prize=is.null&order=method_id')
        if waiting: print(f"4D draw {d}: scored {DB.api('rpc/score_draw_4d', dict(p_draw=d, p_results=[scored(t, results[d]) for t in waiting]))} member tickets")
    methods = DB.every('methods_4d?select=id,user_id,rules,replay_wins&retired_at=is.null&order=id'); born = {}
    if any('my_bazi' in m['rules']['weights'] for m in methods):
        born = {p['id']: (tuple(p['bazi']), p['luck'] and tuple(p['luck'])) for p in DB.every('profiles?select=id,bazi,luck&bazi=not.is.null&order=id')}
    n = last+1; path = os.path.join(HERE, 'picks', f'{n}.json')
    if os.path.exists(path):
        x = with_extra(os.path.join(HERE, 'picks'), load(path)); day = dt.date.fromisoformat(x['date'])
        if now < draw_time(day):
            have = {t['method_id'] for t in DB.every(f'tickets_4d?select=method_id&draw=eq.{n}&order=method_id')}
            new = [dict(method_id=m['id'], draw=n, date=str(day), number=t, bet=m['rules']['bet'], cost=cost(t, m['rules']['bet'])) for m in methods if m['id'] not in have
                   for t in [member_number(m['rules'], x['tickets'], n, day, born.get(m['user_id']))] if t]
            for i in range(0, len(new), DB.PAGE): DB.api('tickets_4d', new[i:i+DB.PAGE], prefer='resolution=ignore-duplicates')
            print(f'4D draw {n}: saved {len(new)} member tickets')
    todo = [m for m in methods if m['replay_wins'] is None][:200]
    for m in todo: DB.api(f"methods_4d?id=eq.{m['id']}", past_test(m['rules'], results, born.get(m['user_id'])), 'PATCH')
    if todo: print(f'tested {len(todo)} new 4D methods on past draws')


def sync_gut(now):
    """The 4D gut feeling test: score the draws that have a result, then open the next one until 6pm on its day."""
    results = R.read(); n = max(results)+1; path = os.path.join(HERE, 'picks', f'{n}.json')
    for d in DB.every('gut_draws_4d?select=draw&win=is.null&order=draw'):
        if d['draw'] in results: print(f"4D draw {d['draw']}: scored {DB.api('rpc/settle_gut_4d', dict(p_draw=d['draw'], p_win=results[d['draw']]['first']))} gut feelings")
    if os.path.exists(path):
        day = dt.date.fromisoformat(load(path)['date'])
        if now < draw_time(day)-dt.timedelta(minutes=30): DB.api('rpc/open_gut_4d', dict(p_draw=n, p_date=str(day)))


if __name__ == '__main__':
    if not os.environ.get('SUPABASE_URL') or not os.environ.get('SUPABASE_SECRET_KEY'): sys.exit(print('member accounts are not set up yet'))
    sync(dt.datetime.now(SGT)); sync_gut(dt.datetime.now(SGT))
