"""Runs the after-draw update on a copy of the project, rewound to draw 4130, with the real results of the next draws.
Usage: python3 tests/test_update.py     (no network needed)"""
import csv, datetime as dt, importlib, json, os, shutil, sys, tempfile, unittest
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CUT = 4130


class Update(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory(); root = cls.root = os.path.join(cls.tmp.name, 'copy')
        shutil.copytree(HERE, root, ignore=shutil.ignore_patterns('.git', 'training.json', '__pycache__', 'state.json', 'data.json', '4*.json', 'solar_activity.txt', '*picks_draw_*'))
        path = os.path.join(root, 'toto', 'toto_results_clean.csv')
        with open(path) as f: lines = f.read().splitlines()
        cls.real = {}
        for r in csv.DictReader(lines): cls.real[int(r['draw_number'])] = (r['date'], [int(r[f'n{k}']) for k in range(1, 7)], int(r['additional']))
        with open(path, 'w') as f: f.write('\n'.join([lines[0]]+[x for x in lines[1:] if int(x.split(',')[0]) <= CUT])+'\n')
        h = os.path.join(root, 'agent', 'history_tickets.json')
        with open(h) as f: cls.history = json.load(f)
        with open(h, 'w') as f: json.dump({k: v for k, v in cls.history.items() if int(k) <= CUT}, f)
        sys.path.insert(0, os.path.join(root, 'agent')); cls.u = importlib.import_module('update')
        assert cls.u.ROOT == root
        def offline(url): raise OSError('no network in the test')
        cls.u.get = offline                                      # solar data unavailable: the other methods must go on

    def load(self, *a):
        with open(os.path.join(self.root, *a)) as f: return json.load(f)

    def at(self, n, days=0, hour=12):
        d = dt.date.fromisoformat(self.real[n][0])+dt.timedelta(days=days)
        return dt.datetime(d.year, d.month, d.day, hour, tzinfo=self.u.SGT)

    def test_1_weeks_of_draws(self):
        u, real = self.u, self.real
        u.update([], self.at(CUT, hour=23)); wins = 0
        formulas_budget = os.path.join(self.root, 'agent', 'formulas.py')
        with open(formulas_budget) as f: code = f.read()
        with open(formulas_budget, 'w') as f: f.write(code.replace('BUDGET, SEALED = 5000', 'BUDGET, SEALED = 200'))
        for n in range(CUT+1, CUT+7):
            saved = self.load('picks', f'{n}.json')
            self.assertEqual(saved['date'], real[n][0])
            for m in u.META+['season', 'moon_phase', 'tidal_force']:          # live tickets equal the replayed ones
                self.assertEqual(saved['tickets'][m], self.history[str(n)][m], m)
            for m in u.BEST: self.assertEqual(saved['tickets'][m], self.history[str(n)][m], m)          # the invented ones too
            for t in saved['tickets'].values(): self.assertTrue(len(set(t)) == 6 and min(t) >= 1 and max(t) <= 49)
            self.assertGreaterEqual(set(saved['lists']), {'agent', 'random_rival', 'hot_all', 'combined_vote', 'all_streams_vote', 'chinese_bazi+plum_blossom', 'moon_phase', 'astrophysics_vote'})
            for k, t in saved['lists'].items(): self.assertTrue(len(set(t)) == 12 and sorted(t[:6]) == saved['tickets'][k], k)     # every list starts with the ticket
            own = [c for c in self.load('state.json')['challengers'] if 'formula' in c['recipe']]
            self.assertTrue(min(n-CUT-1, 1) <= len(own) <= min(n-CUT-1, u.MAX_FORMULAS))   # at most one new formula on trial after each draw, none if it isn't new
            for c in own: self.assertIn(f"challenger_{c['id']}", saved['lists'])
            before = json.dumps(saved)
            u.update([{n: real[n]}], self.at(n, hour=22)); s = self.load('state.json')
            self.assertEqual(json.dumps(self.load('picks', f'{n}.json')), before)      # saved tickets never change
            hit = len(set(saved['tickets']['agent']) & set(real[n][1])) >= 3; wins += hit
            self.assertEqual(s['results'][-1]['scores']['agent'], 1 if hit else -1)
            for b, m in s['results'][-1]['bets'].items():                          # the bigger bets are scored from the same lists
                size = u.BETS[b]; need = 2 if b == 'roll' else 3
                for k, v in m.items(): self.assertEqual(v != 0, len(set(saved['lists'][k][:size]) & set(real[n][1])) >= need, (b, k))
            self.assertEqual(len(s['results'][-1]['bets']), 7)
            self.assertEqual(s['live'], dict(draws=n-CUT, wins=wins)); self.assertEqual(s['learned'], n-CUT)
            u.update([{n: real[n]}, {n: real[n]}], self.at(n, 1, 9)); s2 = self.load('state.json')     # running again adds nothing
            self.assertEqual(s2['live'], s['live']); self.assertEqual(s2['results'][-1]['sources'], 2)

        shown = self.load('site', 'data.json')['winners']; r = {x['draw']: x for x in s2['results']}                    # the Winning picks page shows every real win, and only those
        for b, size in u.BETS.items():
            need = 2 if b == 'roll' else 3; real_wins = {(d, k) for d in r for k, t in self.load('picks', f'{d}.json')['lists'].items() if k != 'random_rival' and len(set(t[:size]) & set(real[d][1])) >= need}
            self.assertEqual({(x['draw'], p['method']) for x in shown['draws'] for p in x['picks'] if b in p['prizes']}, real_wins, b)
            self.assertEqual((shown['totals'][b]['draws'], shown['totals'][b]['wins']), (6, len(real_wins)), b)

    def test_2_late_or_missing_tickets_do_not_count(self):
        u, n = self.u, CUT+7; live = self.load('state.json')['live']
        x = self.load('picks', f'{n}.json'); x['locked_at'] = self.at(n, hour=19).isoformat(); u.save(u.p('picks', f'{n}.json'), x)
        u.update([{n: self.real[n], n+1: self.real[n+1]}], self.at(n+1, hour=22)); s = self.load('state.json')
        self.assertEqual(s['live'], live); self.assertEqual([r['counted'] for r in s['results'][-2:]], [False, False])
        self.assertTrue(os.path.exists(u.p('picks', f'{n+2}.json')))

    def test_2b_extra_picks(self):
        u = self.u; u.save(u.p('picks', 'extra', '7.json'), dict(draw=7, tickets=dict(a=[1], b=[2]), lists=dict(b=[2])))
        self.assertEqual(u.with_extra(dict(draw=7, tickets=dict(a=[9]))), dict(draw=7, tickets=dict(a=[9], b=[2]), lists=dict(b=[2])))      # a saved pick wins
        self.assertEqual(u.with_extra(dict(draw=8, tickets={})), dict(draw=8, tickets={})); os.remove(u.p('picks', 'extra', '7.json'))

    def test_3_bad_results_stop_the_update(self):
        u, known = self.u, self.u.read_known(); n = max(known)+1; d, w, x = self.real[n]
        for bad in ([{n: (d, w, x)}, {n: (d, w[:5]+[w[5] % 49+1], x)}], [{n: (d, w[:5]+[w[0]], x)}], [{n-1: (known[n-1][0], [1, 2, 3, 4, 5, 6], 7)}]):
            with self.assertRaises(SystemExit): u.new_results(bad, known)
        self.assertEqual(u.new_results([{n+1: (d, w, x)}], known), [])                  # never skips over a missing draw

    def test_4_scoring_rule(self):
        s = self.u.score
        self.assertEqual([s([1, 2, 3, 40, 41, 42], [1, 2, 3, 4, 5, 6]), s([1, 2, 7, 40, 41, 42], [1, 2, 3, 4, 5, 6])], [1, -1])   # 7 = additional

    def test_4b_money(self):
        u = self.u; w = [1, 2, 3, 4, 5, 6]; u.save(u.p('picks', '1.json'), dict(tickets=dict(a=[1, 2, 3, 20, 21, 22], b=[20, 21, 22, 23, 24, 25], c=w)))
        s = dict(results=[dict(draw=1, counted=True, win=w, additional=7, scores=dict(a=1, b=-1, c=1))])
        u.add_money(s, dict); self.assertEqual(s['results'][0]['money'], dict(a=9, b=-1))          # first prize waits for its amount
        u.add_money(s, lambda: {1: {1: 1000000}}); self.assertEqual(s['results'][0]['money'], dict(a=9, b=-1, c=999999))
        os.remove(u.p('picks', '1.json'))

    def test_5_promotion_must_be_earned(self):
        u = self.u; rec = u.record(self.load('state.json'), u.read_known())
        c = dict(id=1, recipe=u.R.ideas(1)[0], from_draw=1, replay_wins=0, replay_draws=1, draws=60, wins=6, champion_wins=1, evidence=u.bar(dict(id=1))-1)
        s = dict(champion=dict(version=1, recipe=u.R.FIRST), challengers=[c], retired=[], next_challenger=2)
        u.learn(s, rec, 1); self.assertEqual(s['champion']['version'], 1)
        s['challengers'][0]['evidence'] = u.bar(dict(id=1)); u.learn(s, rec, 2)
        self.assertEqual((s['champion']['version'], s['champion']['recipe']), (2, c['recipe']))
        win, lose = 2, (1-2*u.P_WIN)/(1-u.P_WIN); self.assertAlmostEqual(u.P_WIN*win+(1-u.P_WIN)*lose, 1)

    def test_5b_own_formula(self):
        u = self.u; own = dict(formula=['add', 'gap', ['mirror', 'hot_20']])
        c = dict(id=2, recipe=own, from_draw=1, replay_wins=0, replay_draws=1, draws=60, wins=9, champion_wins=1, evidence=u.bar(dict(id=2)))
        s = dict(champion=dict(version=1, recipe=u.R.FIRST), challengers=[c], retired=[], next_challenger=3)
        rec = u.record(self.load('state.json'), u.read_known()); u.learn(s, rec, 1); u.learn(s, rec, 2)   # learning goes on after a formula wins
        self.assertEqual((s['champion']['version'], s['champion']['recipe']), (2, own)); self.assertEqual(u.R.describe(own), 'Own formula: add(gap, mirror(hot_20))')
        kept = u.R.formulas
        try:
            u.R.formulas = lambda *a, **k: dict(memory={}, found=dict(formula='gap', wins=1, draws=2))
            for draws, evidence, swapped in ((25, .1, False), (26, 1.2, False), (26, .9, True)):
                full = [dict(c, id=i, draws=draws if i == 2 else 3, evidence=evidence) for i in range(2, 2+u.MAX_FORMULAS)]
                s = dict(champion=dict(version=1, recipe=u.R.FIRST), challengers=full, retired=[], next_challenger=9)
                u.learn_formulas(s, 9); self.assertEqual([x['id'] for x in s['challengers']], [3, 4, 5, 6, 9] if swapped else [2, 3, 4, 5, 6])
            best = [dict(formula=own['formula'], wins=5, draws=6), dict(formula='two_back', wins=3, draws=4)]
            u.save(u.p('training.json'), dict(best=best))                            # the hourly training's best new formula goes first
            s = dict(champion=dict(version=1, recipe=u.R.FIRST), challengers=[c], retired=[], next_challenger=3); u.learn_formulas(s, 9)
            self.assertEqual([x['recipe'] for x in s['challengers']], [own, dict(formula='two_back')]); os.remove(u.p('training.json'))
        finally: u.R.formulas = kept

    def test_6_next_draw(self):
        d = dt.date; f = self.u.next_draw
        self.assertEqual(f(4246, d(2026, 12, 24), {}), (4247, d(2026, 12, 28))); self.assertEqual(f(4247, d(2026, 12, 28), {}), (4248, d(2026, 12, 31)))
        self.assertEqual(f(4259, d(2027, 2, 8), {'4260': '2027-02-12'}), (4260, d(2027, 2, 12)))


if __name__ == '__main__': unittest.main()
