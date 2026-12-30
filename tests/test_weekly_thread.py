"""python3 tests/test_weekly_thread.py - the agent's weekly forum thread: when it posts, what it says, and that it stays within the forum's limits."""
import copy, datetime as dt, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, 'agent'))
import weekly_thread as W

at = lambda *a: dt.datetime(*a, tzinfo=W.SGT)
S = dict(toto=dict(next=dict(date='2027-01-04', tickets=dict(agent=[1, 4, 9, 28, 40, 46])), live=dict(agent=dict(draws=2, wins=0, net=-2, waiting=0)),
                   history=[dict(draw=4248, date='2027-01-01', win=[46, 3, 4, 20, 30, 31], additional=7, counted=True, agent=[1, 4, 9, 28, 40, 46], net=-1)]),
         four=dict(next=dict(date='2027-01-06', tickets=dict(agent='2727')), live=dict(big=dict(agent=dict(draws=1, wins=0, spent=1, prizes=0))),
                   history=[dict(draw=5584, date='2027-01-03', counted=True, agent='0787', result=dict(first='3361', second='4361', third='8783', starter=['0557'], consolation=['2034']), bets=dict(big=dict(prize=0, cost=1)))]))
slots = lambda now, s=S: [(p['p_slot'], p['p_in']) for p in W.posts(s, now)]

assert slots(at(2027, 1, 3, 23)) == [('toto:4248', 'topic:toto:4248')]                         # before the first week: only the New Year's Day topic
assert slots(at(2027, 1, 4, 9, 37)) == [('toto:4248', 'topic:toto:4248'), ('week:2027-01-04', None)]
o = W.opening(S, at(2027, 1, 4, 9, 37)); assert '- TOTO, Monday 4 January: 1, 4, 9, 28, 40, 46\n- 4D, Wednesday 6 January: 2727' in o['p_body'] and '星期三）：2727' in o['p_body']
late = W.opening(S, at(2027, 1, 4, 18, 1))['p_body']; assert 'TOTO, Monday' not in late and '2727' in late        # a draw that is closing is left out
assert W.opening(S, at(2027, 1, 6, 18, 1)) is None

s = copy.deepcopy(S); s['toto']['history'][0].update(draw=4249, date='2027-01-04'); s['toto']['next']['date'] = '2027-01-07'
r = next(p for p in W.posts(s, at(2027, 1, 4, 22, 37)) if p['p_slot'] == 'toto:4249'); b = r['p_body']; assert r['p_in'] == 'week:2027-01-04'
assert 'Winning numbers: 3, 4, 20, 30, 31, 46. Additional number: 7.' in b and 'got 2 right (4, 46)' in b and 'that is -$1. So far: -$2 after 2 live draws.' in b and 'TOTO, Thursday 7 January' in b
s['toto']['history'][0].update(net=None); b = W.posts(s, at(2027, 1, 4, 22, 37))[0]['p_body']; assert 'amount will be on the Results page' in b and 'So far' not in b
s['toto']['history'][0]['counted'] = False; assert all(p['p_slot'] != 'toto:4249' for p in W.posts(s, at(2027, 1, 4, 22, 37)))

s = copy.deepcopy(S); h = s['four']['history'][0]; h.update(draw=5587, date='2027-01-10', agent='0557'); h['bets']['big'] = dict(prize=250, cost=1); s['four']['live']['big']['agent'].update(prizes=250, spent=4, draws=4); s['four']['next']['date'] = '2027-01-13'; s['toto']['next']['date'] = '2027-01-11'
p = W.posts(s, at(2027, 1, 11, 9, 37)); assert [x['p_slot'] for x in p] == ['four:5587', 'week:2027-01-11'] and p[0]['p_in'] == 'week:2027-01-04'      # Sunday's result goes to its own week, then the new topic
assert 'It won a starter prize! On a pretend $1 Big bet, that is +$249. So far: +$246 after 4 live draws.' in p[0]['p_body'] and '中了入围奖' in p[0]['p_body'] and 'Next numbers' not in p[0]['p_body']

day = at(2027, 1, 4, 9, 37)                                                                         # two years of topics fit, with a new question each week
for i in range(104):
    n = day+dt.timedelta(weeks=i); s = copy.deepcopy(S); s['toto']['next']['date'] = str(n.date()); s['four']['next']['date'] = str(n.date()+dt.timedelta(days=2))
    o = W.opening(s, n); assert 4 <= len(o['p_title']) <= 80 and len(o['p_body']) <= 2000, (len(o['p_title']), o['p_title'])
print('weekly thread: all passed')
