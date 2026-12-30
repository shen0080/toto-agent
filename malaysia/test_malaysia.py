"""python malaysia/test_malaysia.py - the Malaysian games: sources, prizes, draw days, and one whole update on made-up draws. No network."""
import datetime as dt, json, os, sys, tempfile
import run as R, build_results as B, sources as S, four, lotto
from games import FIRST_LIVE, FOUR, GAMES, PRIZES_4D, TOTO, tier_chances, toto_chance, toto_prize
from bets import BETS, prize

# sources: a source's own way of writing numbers, and blanks that must not count as 0000
ten = [f'{i:04}' for i in range(10)]
row = 'date,'+','.join(f'prize_{i}' for i in (1, 2, 3))+','+','.join(f'special_{i}' for i in range(1, 11))+','+','.join(f'consol_{i}' for i in range(1, 11))+'\n'
x = S.official(row+'2026-12-30,683,1205.0,9999,'+','.join(ten+ten), 'magnum')['magnum']['2026-12-30']; assert (x['first'], x['second'], x['starter']) == ('0683', '1205', ten)
assert not S.official(row+'2026-12-30,683,1205.0,9999,'+','.join(ten)+','*10, 'magnum')['magnum']
page = f"Magnum 4D (Wed) 30-Dec-2026 #1/26 1st Prize 2nd Prize 3rd Prize 0683 1205 9999 Special {' '.join(ten)} ---- Consolation {' '.join(ten)} SportsToto Lotto (Wed) 30-Dec-2026 #2/26 Star Toto 6/50 1 2 3 4 5 6 + 7 Jackpot 1 RM 1,680,870.26 Jackpot 2 RM 112,880.10 Power Toto 6/55 1 2 3 4 5 55 Jackpot RM 3,000,000.00 "
moon = S.fourdmoon(json.dumps({'2026-12-30': dict(a=page), '2026-12-31': dict(a=page)})); assert moon['magnum'] == {'2026-12-30': x} and list(moon['star']) == ['2026-12-30'], moon      # not again for a day without a draw
assert moon['star']['2026-12-30'] == dict(date='2026-12-30', win=[1, 2, 3, 4, 5, 6], bonus=7, jackpot=1680870.26, jackpot2=112880.1) and moon['power']['2026-12-30']['win'][-1] == 55
live = S.livetoday(json.dumps(dict(data=dict(results=[dict(date='2026-12-30', numbers=[6, 5, 4, 3, 2, 1], bonus=[7], jackpots={})]))), 'star')
found = dict(a=moon, b=live, c={}); r, n = S.agreed(found, 'star', '2026-12-30'); assert n == 2 and r['jackpot'] == 1680870.26
assert 'sure' not in r and S.agreed(dict(a=moon), 'star', '2026-12-30') is None and S.agreed(dict(b=live), 'star', '2026-12-30')[1] == 1      # only livetoday counts alone,
row = dict(date='2026-12-30', first='8572', second='3622', third='9285', special=[f'{i:04}' for i in range(10)], consolation=[f'{i:04}' for i in range(10, 20)])
for status, sure in (('checked', True), ('verifying', False)): assert bool(S.agreed(dict(b=S.livetoday(json.dumps(dict(data=dict(results=[dict(row, status=status)]))), 'magnum')), 'magnum', '2026-12-30')) == sure      # and only once it has checked a 4D result
assert S.agreed(found, 'power', '2026-12-30') is None and S.agreed(dict(a=moon, b={'star': {'2026-12-30': dict(r, bonus=8)}}), 'star', '2026-12-30') is None
assert S.toto('star', 'd', [1, 2, 3, 4, 5, 51], 7) is None and S.toto('star', 'd', [1, 2, 3, 4, 5, 6], None) is None and S.toto('power', 'd', [1, 2, 3, 4, 5, 5]) is None

# prizes
D = dict(first='1234', second='5566', third='7777', starter=['1112']+ten[:9], consolation=ten); p = lambda b, n: prize(n, b, D, PRIZES_4D)
assert (p('big', '1234'), p('small', '1234'), p('big', '1112'), p('small', '1112'), p('big', '4321')) == (2500, 3500, 180, 0, 0)
assert (p('ibet', '4321'), p('ibet', '6565'), p('ibet', '7777'), p('ibet', '2111'), p('system', '4321')) == (105, 167, 500, 45, 2500)
W = dict(win=[1, 2, 3, 4, 5, 6], bonus=7, jackpot=5e6, jackpot2=None); t = lambda g, *n: toto_prize(g, n, W)
assert [t('star', *n) for n in ((1, 2, 3, 4, 5, 6), (1, 2, 3, 4, 5, 7), (1, 2, 3, 4, 5, 8), (1, 2, 3, 4, 7, 8), (1, 2, 3, 4, 8, 9), (1, 2, 3, 7, 8, 9), (1, 2, 3, 8, 9, 10), (1, 2, 7, 8, 9, 10))] == [5e6, 100000, 2008, 788, 28, 18, 8, 0]
assert [t('power', 1, 2, 3, 7, 8, 9), t('supreme', 1, 2, 3, 4, 8, 9), t('supreme', 1, 2, 3, 4, 5, 9)] == [3, 80, 6888]
for g in TOTO: assert abs(sum(q for q, _ in tier_chances(g))-toto_chance(g)) < 1e-12 and sum(q*v for q, v in tier_chances(g)) < TOTO[g]['cost']

# draw days: Wednesday, Saturday, Sunday and special Tuesdays; a draw without a result is given up after 3 days, and never costs the next one its pick
at = lambda d, h=12, m=0: dt.datetime(2026, 12, d, h, m, tzinfo=R.SGT); D_ = lambda d: dt.date(2026, 12, d); sp = ['2026-12-29']
assert R.next_day(D_(27), at(28), sp) == D_(29) and R.next_day(D_(27), at(28), []) == D_(30) and R.next_day(D_(27), at(30, 10), sp) == D_(29) and R.next_day(D_(27), at(30, 17), sp) == D_(30)
assert R.next_day(D_(27), at(30, 18, 30), sp) == D_(29) and R.next_day(D_(13), at(20, 9), []) == D_(19) and R.next_day(D_(30), at(30, 18), []) == dt.date(2027, 1, 2)

# one whole update for each kind of game, on the newest past draws and made-up new ones
def whole(game, E):
    with tempfile.TemporaryDirectory() as tmp:
        for f in ('state', 'picks', 'results', 'site/my'): os.makedirs(os.path.join(tmp, f))
        real, root, old = B.read(game), R.ROOT, R.HERE; past = {k: real[k] for k in sorted(real) if k < 20260101}; past = {k: past[k] for k in sorted(past)[-260:]}
        B.write(game, past, os.path.join(tmp, 'results')); os.symlink(os.path.join(old, 'scores'), os.path.join(tmp, 'scores')); read = B.read; last = max(past); R.HERE = R.ROOT = tmp; R.save(os.path.join(tmp, f"training-{'4d-' if game in FOUR else ''}{game}.json"), dict(updated='x', blocks=63, formulas=1, best=[dict(formula=['mul', 'hot_20', 'moon_phase'], wins=9, draws=400)], real=dict(replays=1, total=.7), fake=dict(replays=1, total=.7))); R.B.read = lambda g: read(g, os.path.join(tmp, 'results'))
        try:
            now = at(30, 9); day = '2026-12-30'; k = S.key(day); get = lambda *p: R.load(os.path.join(tmp, *p))
            R.update_game(game, {}, now, []); saved = get('picks', game, f'{k}.json') ; assert saved['date'] == day and get('site', 'my', game+'.json')['next']['draw'] == k
            stamp = get('site', 'my', game+'.json')['updated']; R.update_game(game, {}, at(30, 10), []); assert get('site', 'my', game+'.json')['updated'] == stamp      # nothing new, nothing written
            a = saved['tickets']['agent']; res = dict(date=day, first=a, second='0001', third='0002', starter=ten, consolation=ten) if game in FOUR else dict(date=day, win=a, bonus=None if not TOTO[game]['bonus'] else next(n for n in range(1, 51) if n not in a), jackpot=None, jackpot2=None)
            one = {game: {day: res}}; R.update_game(game, dict(a=one), at(30, 23), []); assert not get('state', game+'.json')['results']                                   # one source isn't enough
            R.update_game(game, dict(a=one, b=one), at(30, 23), []); st, site = get('state', game+'.json'), get('site', 'my', game+'.json')
            assert st['learned'] == 1 and site['last_draw'] == k and site['history'][0]['counted'] and site['next']['date'] == '2027-01-02' and get('picks', game, f'{k}.json') == saved
            own = next(c for c in st['challengers'] if 'formula' in c['recipe']); mine = site['next']['tickets'][f"challenger_{own['id']}"]; assert own['draws'] == 0 and (len(mine) == 4 and mine.isdigit() if game in FOUR else len(set(mine)) == 6 and max(mine) <= TOTO[game]['balls']) and site['training']['formulas'] == 1
            top = site['live']['big']['agent'] if game in FOUR else site['live']['agent']; assert top['wins'] == 1 and top['prizes'] >= (2500 if game in FOUR else 1e6), top
            w = site['winners']; assert w['draws'][0]['draw'] == k and any(p['method'] == 'agent' and p['numbers'] == a for p in w['draws'][0]['picks']) and w['totals']['any' if game in FOUR else '6']['wins'] == len(w['draws'][0]['picks'])
            os.remove(os.path.join(tmp, 'picks', game, '20270102.json')); two = {game: {'2027-01-02': dict(res, date='2027-01-02')}}                                     # a draw without a saved pick is shown, not scored
            R.update_game(game, dict(a=two, b=two), dt.datetime(2027, 1, 2, 23, tzinfo=R.SGT), []); assert get('state', game+'.json')['learned'] == 1 and not get('site', 'my', game+'.json')['history'][0]['counted']
        finally: R.HERE, R.ROOT, R.B.read = old, root, read
if '--quick' not in sys.argv: whole('magnum', four); whole('star', lotto)

# the hourly training: its best new formula goes on trial, at most 5 at once, and only one that fell behind over 26 draws makes room
st = lotto.fresh(); found = dict(best=[dict(formula=['add', 'gap', x], wins=9, draws=400) for x in ('hot_20', 'hot_50', 'prime', 'size', 'momentum', 'wind', 'chord')]); add = lambda: lotto.try_formula(st, 20261230, found)
assert lotto.try_formula(st, 20261230, None) == [] and not st['challengers']
for _ in range(5): add()
assert [c['id'] for c in st['challengers']] == [1, 2, 3, 4, 5] and 'keep their places' in add()[0] and lotto.describe(st['challengers'][0]['recipe']) == 'Own formula: add(gap, hot_20)'
st['challengers'][2].update(draws=26, evidence=.5); add(); assert [c['id'] for c in st['challengers']] == [1, 2, 4, 5, 6] and st['retired'][0]['id'] == 3 and st['challengers'][-1]['recipe']['formula'][2] == 'wind'
t = dict(updated='x', blocks=61, formulas=5, real=dict(replays=2, total=1.3), fake=dict(replays=2, total=1.2)); keep = R.training; R.training = lambda g: None if g == 'magnum' else t; assert R.training_data('power')['real']['average'] == .65 and abs(R.training_data('power')['chance']-36/55) < 1e-12 and R.training_data('magnum') is None and R.training_data('damacai')['chance'] == .4; R.training = keep

# nothing scores the draws set aside, and the past-test files belong to these games
for g in GAMES:
    s = R.load(os.path.join(R.HERE, 'scores', g+'.json')); assert S.key(s['last_date']) <= {**FOUR, **TOTO}[g]['tested_to'] < FIRST_LIVE and s['sealed'] > 100
print('malaysia: all passed')
