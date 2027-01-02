"""Checks for the 4D agent. Usage: python fourd/test_fourd.py   (no network needed)"""
import copy, datetime as dt, json, os, shutil, sys, tempfile, unittest
import numpy as np
import agent as A, bets as B, extra as X, replay as R, update as U
from methods import METHODS, Past, VOTES, sky

RESULT = dict(date='2026-12-27', first='0361', second='4361', third='8783', starter='0557 1507 2057 3798 4914 5791 5882 6956 9484 9912'.split(),
              consolation='2034 2501 3771 3888 4968 5127 5245 5997 8126 0361'.split())


class Bets(unittest.TestCase):
    def test_prizes(self):
        p = lambda n, b: (B.prize(n, b, RESULT), B.cost(n, b))
        self.assertEqual(p('0361', 'big'), (2060, 1))                     # drawn twice, paid twice
        self.assertEqual(p('0361', 'small'), (3000, 1)); self.assertEqual(p('0557', 'small'), (0, 1))
        self.assertEqual(p('6103', 'big'), (0, 1)); self.assertEqual(p('6103', 'ibet'), (86, 1)); self.assertEqual(p('6103', 'system'), (2060, 24))
        self.assertEqual(p('8387', 'ibet'), (40, 1)); self.assertEqual(p('8838', 'ibet'), (15, 1))
        self.assertEqual(p('1111', 'system'), (0, 1))
    def test_every_bet_returns_about_two_thirds(self):                     # a check on the prize tables themselves
        for n in ('1234', '1123', '1122', '1112'):
            for b in B.BETS:
                c, o, pays = B.terms(n, b); back = sum(k*x for k, x in zip(B.COUNT, pays))*len(o)/10000/c
                self.assertAlmostEqual(back, .58 if b == 'small' else .659, delta=.002)


class Agent(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        everything = R.read(); cls.few = {d: everything[d] for d in sorted(everything)[:260]}
        cls.picks, cls.past = R.walk(cls.few)

    def test_picks_never_see_the_draw_or_later(self):
        cut = sorted(self.few)[200]; other = copy.deepcopy(self.few)
        for d in other:
            if d >= cut: other[d].update(first='9999', second='9998', third='9997', starter=['9990']*10, consolation=['9900']*10)
        again = R.walk(other)[0]
        for d in self.picks:
            if d <= cut: self.assertEqual(self.picks[d], again[d])
        self.assertNotEqual(self.picks[cut+3], again[cut+3])

    def test_picks_are_4d_numbers(self):
        for p in self.picks.values():
            self.assertEqual(set(p), {*METHODS, *VOTES})
            for x in p.values(): self.assertRegex(x, r'^\d{4}$')

    def test_the_newer_methods(self):
        """The same numbers one draw at a time as in the past test, and none of them can see its own draw. Without solar readings the rest go on."""
        ks = sorted(self.few); D = X.digits_of([self.few[k]['first'] for k in ks]); old = X.inventions(D[:201], 150); other = D.copy(); other[180:] = 9; new = X.inventions(other, 150)
        for t in range(150, 181): self.assertEqual(old[t], new[t])
        self.assertNotEqual(old[185], new[185]); self.assertEqual(set(old[150]), {*X.BEST, *X.REST})
        day = dt.date.fromisoformat(self.few[ks[200]]['date']); keep = X.SOLAR_FILE; X.SOLAR_FILE = '/none'; self.addCleanup(setattr, X, 'SOLAR_FILE', keep)
        got = X.extras({k: self.few[k] for k in ks[:200]}, self.picks[ks[200]], ks[200], day); self.assertEqual({k: got[k] for k in old[200]}, old[200])
        self.assertEqual(set(got), {*old[200], 'all_streams_vote', *(f'{m}+{c}' for m, c in X.CHECKED)})
        for x in got.values(): self.assertRegex(x, r'^\d{4}$')

    def test_weights_use_earlier_draws_only(self):
        draws = sorted(self.picks); rec = A.Record(draws, self.picks, self.few); r = dict(half_life=50, strength=1, groups=[1, 1, 1])
        a = A.weights(r, rec.good); g = rec.good.copy(); g[80:] = 9
        self.assertTrue(np.allclose(a[:81], A.weights(r, g)[:81])); self.assertFalse(np.allclose(a[81], A.weights(r, g)[81]))

    def test_a_planted_method_is_found(self):
        """If one method really worked, the learning recipe would follow it."""
        picks = copy.deepcopy(self.picks)
        for d in picks: picks[d]['moon_phase'] = self.few[d]['first']
        rec = A.Record(sorted(picks), picks, self.few)
        learning, _ = A.replay(dict(half_life=200, strength=2, groups=[1, 1, 1]), rec); equal, _ = A.replay(A.FIRST, rec)
        self.assertGreater(learning[0], equal[0]+50)

    def test_luck_range(self):
        s = R.spread([.05]*400+[.02]*100); self.assertAlmostEqual(s.sum(), 1); self.assertAlmostEqual(s @ np.arange(len(s)), 22)


class Update(unittest.TestCase):
    """Runs the update on a shortened copy, with the live record starting early."""
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(); self.addCleanup(self.tmp.cleanup); t = self.tmp.name
        everything = R.read(); ids = sorted(everything); self.all = everything
        os.makedirs(os.path.join(t, 'picks')); keep = ids[:250]; self.nxt = ids[250:254]
        with open(os.path.join(R.HERE, 'results.csv')) as f: lines = f.read().splitlines()
        with open(os.path.join(t, 'results.csv'), 'w') as f: f.write('\n'.join(lines[:251])+'\n')
        shutil.copy(os.path.join(R.HERE, 'scores.json'), t); shutil.copy(os.path.join(R.HERE, 'schedule.json'), t)
        self.old = (U.HERE, U.SITE, R.FIRST_LIVE, R.SEALED); U.HERE, U.SITE, R.FIRST_LIVE, R.SEALED = t, os.path.join(t, '4d.json'), self.nxt[0], 20
        kept = U.TRAINING, U.formulas; U.TRAINING, U.formulas = os.path.join(t, 'none.json'), lambda *a, formula: self.own(formula); self.addCleanup(lambda: (setattr(U, 'TRAINING', kept[0]), setattr(U, 'formulas', kept[1])))
        self.addCleanup(lambda: (setattr(U, 'HERE', self.old[0]), setattr(U, 'SITE', self.old[1]), setattr(R, 'FIRST_LIVE', self.old[2]), setattr(R, 'SEALED', self.old[3])))
    def load(self, *a):
        with open(os.path.join(self.tmp.name, *a)) as f: return json.load(f)
    def test_live_source(self):
        nums = lambda a: [f'{i:04}' for i in range(a, a+10)]; row = dict(operator='sg', date='2026-12-30', draw_no='5581', first='9167', second='0847', third='5780', special=nums(10)[::-1], consolation=nums(20), status='checked')
        got = U.from_live(json.dumps(dict(data=dict(results=[dict(row, operator='magnum', draw_no='470/26'), row]))))
        self.assertEqual(got, {5581: U.entry('2026-12-30', ['9167', '0847', '5780'], nums(10), nums(20))}); self.assertTrue(U.valid(got[5581]))
        known, plain = {5580: 0}, dict(got); draws = lambda *f: [(n, k) for n, _, k in U.new_results(f, known)]; self.assertEqual((draws(got), draws(plain), draws(got, plain)), ([(5581, 1)], [], [(5581, 2)]))      # sure on its own, unless it is contradicted
        self.assertEqual(draws(got, {5581: U.entry('2026-12-30', ['9168', '0847', '5780'], nums(10), nums(20))}), [])
        wait = U.from_live(json.dumps(dict(data=dict(results=[dict(row, status='verifying')])))); self.assertEqual(draws(wait), [])
        hobeh = lambda last: U.from_hobeh(json.dumps(dict(fourD=[dict(draw_no=5581, draw_date='2026-12-30', first='9167', second='0847', third='5780', starters=nums(10), consolations=nums(20)[:9]+[last])])))
        self.assertEqual((draws(hobeh('5555')), draws(hobeh('2027'))), ([(5581, 1)], []))                                 # a number like a year may be its known mistake
        app = lambda last: U.from_everest(json.dumps(dict(draws=[dict(drawNumber=5581, drawDate='2026-12-30', firstPrize='9167', secondPrize='0847', thirdPrize='5780', starterPrizes=nums(10), consolationPrizes=nums(20)[:9]+last)])))
        self.assertEqual((draws(app(['5555'])), draws(app([]))), ([(5581, 1)], []))                                       # it lists a number drawn twice only once

    def at(self, n, hour, days=0): return dt.datetime.combine(dt.date.fromisoformat(self.all[n]['date'])+dt.timedelta(days=days), dt.time(hour), U.SGT)

    def test_weeks_of_draws(self):
        n = self.nxt; U.update([], self.at(n[0]-1, 23))
        for i, d in enumerate(n[:3]):
            saved = self.load('picks', f'{d}.json'); before = json.dumps(saved); one = {d: self.all[d]}
            U.update([one], self.at(d, 22)); self.assertEqual(len(self.load('state.json')['results']), i)              # one source isn't enough
            U.update([one, one], self.at(d, 23)); s = self.load('state.json'); r = s['results'][-1]
            self.assertEqual((r['draw'], r['counted']), (d, True)); self.assertEqual(json.dumps(self.load('picks', f'{d}.json')), before)
            for m, x in saved['tickets'].items():
                for b in B.BETS: self.assertEqual(r['prizes'][b][m], B.prize(x, b, self.all[d]))
        x = self.load('picks', f'{n[3]}.json'); full = x['tickets']; x['tickets'] = {k: v for k, v in full.items() if k in {*METHODS, *VOTES, 'agent', 'random_rival'}}      # as if saved before the newer methods
        with open(os.path.join(self.tmp.name, 'picks', f'{n[3]}.json'), 'w') as f: json.dump(x, f)
        U.update([one, one], self.at(d, 23)); self.assertEqual(self.load('picks', 'extra', f'{n[3]}.json')['tickets']['chord'], full['chord']); self.assertEqual(self.load('4d.json')['next']['tickets']['chord'], full['chord'])
        self.assertEqual(self.load('picks', f'{n[3]}.json')['tickets'], x['tickets'])                                     # the saved picks stay as they were
        U.update([one, one], self.at(d, 23)); self.assertEqual(len(self.load('state.json')['results']), 3)                # running again changes nothing
        page = self.load('4d.json'); self.assertEqual(page['live']['big']['agent']['draws'], 3); self.assertEqual(page['next']['draw'], n[3])
        won = {(d, m) for d in n[:3] for m, x in self.load('picks', f'{d}.json')['tickets'].items() if m != 'random_rival' and any(B.prize(x, b, self.all[d]) for b in B.BETS)}
        self.assertEqual({(d['draw'], p['method']) for d in page['winners']['draws'] for p in d['picks']}, won); self.assertEqual((page['winners']['totals']['any']['wins'], page['winners']['totals']['any']['draws']), (len(won), 3))

    def test_results_are_on_disk_for_a_formula(self):
        """A trained formula reads the results file, so the new draw has to be there when the next pick is made. A failed update puts the old file back."""
        n = self.nxt; U.update([], self.at(n[0]-1, 23)); path = os.path.join(self.tmp.name, 'results.csv'); one = {n[0]: self.all[n[0]]}; lock, seen = U.lock, []
        def fails(*a): seen.append(max(R.read(path))); raise RuntimeError
        with open(path) as f: old = f.read()
        U.lock = fails
        try: self.assertRaises(RuntimeError, U.update, [one, one], self.at(n[0], 23))
        finally: U.lock = lock
        with open(path) as f: self.assertEqual((seen, f.read()), ([n[0]], old))

    def own(self, formula):
        if formula == ['neg', 'hot_20']: raise RuntimeError('a formula that fails')
        return '0123'
    def test_formulas_from_the_hourly_training(self):
        n = self.nxt; U.TRAINING = os.path.join(self.tmp.name, 'tr.json'); side = dict(replays=2, total=.8)
        with open(U.TRAINING, 'w') as f: json.dump(dict(updated='x', blocks=57, formulas=9, real=side, fake=side, best=[dict(formula=x, wins=5, draws=90) for x in (['add', 'hot_20', 'size'], ['neg', 'hot_20'])]), f)
        U.update([], self.at(n[0]-1, 23))
        for d in n[:3]: one = {d: self.all[d]}; U.update([one, one], self.at(d, 23))
        c = [x for x in self.load('state.json')['challengers'] if 'formula' in x['recipe']]; self.assertEqual([x['draws'] for x in c], [2, 0]); self.assertGreater(c[0]['expected'], 0)
        T = self.load('picks', f'{n[3]}.json')['tickets']; self.assertEqual(T[f"challenger_{c[0]['id']}"], '0123'); self.assertNotIn(f"challenger_{c[1]['id']}", T)      # one that fails leaves the others alone
        page = self.load('4d.json'); self.assertEqual(page['training']['formulas'], 9); self.assertIn('Own formula: add(hot_20, size)', [x['recipe'] for x in page['challengers']])

    def test_a_late_pick_does_not_count(self):
        n = self.nxt; U.update([], self.at(n[0]-1, 23)); path = os.path.join(self.tmp.name, 'picks', f'{n[0]}.json')
        x = self.load('picks', f'{n[0]}.json'); x['locked_at'] = self.at(n[0], 19).isoformat()
        with open(path, 'w') as f: json.dump(x, f)
        one = {n[0]: self.all[n[0]]}; U.update([one, one], self.at(n[0], 23)); self.assertFalse(self.load('state.json')['results'][-1]['counted'])

    def test_sources_that_disagree(self):
        d = self.nxt[0]; a = {d: self.all[d]}; b = copy.deepcopy(a); b[d]['starter'][0] = '0000'
        self.assertEqual(U.new_results([a, b], self.all[d-1] and {d-1: self.all[d-1]}), [])
        self.assertEqual(len(U.new_results([a, b, a], {d-1: self.all[d-1]})), 1)                                          # two of three agree

    def test_next_draw_day(self):
        day = lambda x: U.next_draw(1, dt.date.fromisoformat(x), {})[1].isoformat()
        self.assertEqual([day(x) for x in ('2026-12-27', '2026-12-30', '2027-01-02')], ['2026-12-30', '2027-01-02', '2027-01-03'])

    def test_promotion_needs_evidence(self):
        s = U.fresh(); c = dict(id=1, recipe=dict(half_life=50, strength=1, groups=[1, 1, 1]), from_draw=1, draws=60, wins=9, expected=3.0, champion_wins=3, champion_expected=3.0, evidence=30.0, replay_wins=0, replay_draws=0)
        s['challengers'] = [c]; self.assertIsNone(U.ready(s)); c['evidence'] = 41; self.assertIs(U.ready(s), c); c['champion_wins'] = 10; self.assertIsNone(U.ready(s))


if __name__ == '__main__': unittest.main()
