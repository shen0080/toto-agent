"""How each method turns past draws or the draw's date into one 4D number.

Every rule was fixed on 28 December 2026, before any scoring. A method picks a digit for each of the four places,
or a whole number. The traditions don't define a way to pick 4D numbers: the calendar and sky values are
worked out the traditional way, and turning them into digits is our choice.

Past.add(draw) is called after Past.picks(date, sky), so a pick can only use earlier draws.
"""
import os, sys
from collections import Counter
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path[:0] = [os.path.join(ROOT, 'toto', p) for p in ('metaphysical', 'astrophysics')]
from factors import sky
from streams import HE_TU, bazi_parts, egyptian_parts, iching_parts, longitudes, root, vedic_parts

STAT = ['hot_digits', 'hot_last_50', 'cold_last_50', 'recent_weighted', 'follows_last_draw', 'common_pairs', 'hot_number', 'overdue_number', 'learned_model']
META = ['chinese_bazi', 'chinese_iching', 'western_astrology', 'western_numerology', 'indian_vedic', 'egyptian_decans']
SKY = ['season', 'moon_phase', 'moon_direction', 'moon_distance', 'tidal_force', 'planet_pull_direction', 'planet_pull_strength']
METHODS = STAT+META+SKY
VOTES = dict(combined_vote=STAT, metaphysical_vote=META, astrophysics_vote=SKY)
LIKE = 100                                                      # past draws with the most similar sky
PLACE = np.arange(4)
text = lambda digits: ''.join(str(int(x)) for x in digits)
best = lambda table: text(np.argmax(table, 1))                  # highest digit in each place; ties go to the lower digit


# ---------- from the date only ----------
def chinese_bazi(d):
    """The two He Tu digits of the draw's lucky element, then the day's and the hour's Flying Stars."""
    _, lucky, stars, _ = bazi_parts(d)
    return text([*HE_TU[lucky], stars[0], stars[1]])


def chinese_iching(d):
    """Plum Blossom: the number of the main hexagram, then of the one it changes into."""
    h = iching_parts(d)[0]
    return f'{h[0]:02}{h[1]:02}'


def western_astrology(d):
    """The zodiac circle cut into ten: Sun, Moon, Mercury and Venus."""
    lon = longitudes(d)
    return text(int(lon[p]/36) % 10 for p in ('Sun', 'Moon', 'Mercury', 'Venus'))


def western_numerology(d):
    """Pythagorean: life path of the date, then the roots of its day, month and year."""
    return text([root(sum(map(int, d.strftime('%Y%m%d')))), root(d.day), root(d.month), root(d.year)])


def indian_vedic(d):
    """The Moon's nakshatra (1 to 27), then the tithi (1 to 30)."""
    nak, tithi, *_ = vedic_parts(d)
    return f'{nak:02}{tithi:02}'


def egyptian_decans(d):
    """The decan (1 to 37), then the day of the month in the 365-day calendar."""
    _, day, decan = egyptian_parts(d)
    return f'{decan:02}{day:02}'


DATED = [chinese_bazi, chinese_iching, western_astrology, western_numerology, indian_vedic, egyptian_decans]


# ---------- from past draws ----------
def digits_of(numbers): return np.array([[int(c) for c in x] for x in numbers])


def vote(picks):
    """The digit most methods chose in each place; ties go to the method listed first."""
    return ''.join(Counter(p[i] for p in picks).most_common(1)[0][0] for i in PLACE)


class Past:
    """Everything the statistics need, one draw at a time."""
    def __init__(self):
        self.n, self.counts, self.F, self.firsts = 0, np.zeros((1000, 4, 10)), {}, []   # draws so far, digit counts by place, sky factors, first prizes
        self.total, self.fade = np.zeros((4, 10)), np.zeros((4, 10))
        self.pairs = np.zeros((3, 10, 10)); self.after = np.zeros((4, 10, 4, 10))
        self.seen = np.zeros(10000); self.last = np.full(10000, -1)
        self.shuffle = np.random.default_rng(4).permutation(10000)   # breaks ties between numbers never drawn
        self.A, self.b, self.w, self.x = np.zeros((6, 6)), np.zeros(6), None, None

    def features(self):
        C, n = self.counts[:self.n], self.n
        return np.stack([np.ones((4, 10)), self.total/n, C[-20:].sum(0)/20, C[-50:].sum(0)/50, C[-1], self.fade*.02], -1).reshape(40, 6)

    def add(self, numbers, now):
        """numbers: the 23 winning numbers, first prize first. now: the sky at that draw."""
        D = digits_of(numbers); c = np.zeros((4, 10))
        for i in PLACE: c[i] = np.bincount(D[:, i], minlength=10)
        if self.x is not None: self.A += self.x.T@self.x; self.b += self.x.T@c.reshape(40)
        if self.firsts:
            for i in PLACE: self.after[i, self.firsts[-1][i], i] += c[i]
        for i in range(3): np.add.at(self.pairs[i], (D[:, i], D[:, i+1]), 1)
        if self.n == len(self.counts): self.counts = np.concatenate([self.counts, np.zeros_like(self.counts)])
        self.counts[self.n] = c; self.total += c; self.fade = self.fade*.98+c; self.firsts.append(D[0])
        for k in SKY:
            if k not in self.F: self.F[k] = np.zeros((1000, len(now[k])))
            if self.n == len(self.F[k]): self.F[k] = np.concatenate([self.F[k], np.zeros_like(self.F[k])])
            self.F[k][self.n] = now[k]
        n = [int(x) for x in numbers]
        np.add.at(self.seen, n, 1); self.last[n] = self.n; self.n += 1
        self.x = self.features() if self.n >= 50 else None

    def picks(self, date, now):
        n = self.n; C = self.counts[:n]; out = {}
        out['hot_digits'] = best(self.total)
        out['hot_last_50'] = best(C[-50:].sum(0))
        out['cold_last_50'] = best(-C[-50:].sum(0))
        out['recent_weighted'] = best(self.fade)
        follow = np.array([self.after[i, self.firsts[-1][i], i] for i in PLACE])
        out['follows_last_draw'] = best(follow/follow.sum(1, keepdims=True).clip(1)-self.total/self.total.sum(1, keepdims=True))
        P = self.pairs
        out['common_pairs'] = f"{int(np.argmax(P[0][:, :, None, None]+P[1][None, :, :, None]+P[2][None, None])):04}"
        out['hot_number'] = f'{int(np.lexsort((-self.last, -self.seen))[0]):04}'
        out['overdue_number'] = f'{int(np.lexsort((self.shuffle, self.last))[0]):04}'
        if self.w is None or n % 25 == 0: self.w = np.linalg.solve(self.A+np.eye(6), self.b)
        out['learned_model'] = best((self.x@self.w).reshape(4, 10))
        for f in DATED: out[f.__name__] = f(date)
        for k in SKY:
            near = np.argsort(((self.F[k][:n]-np.array(now[k]))**2).sum(1), kind='stable')[:LIKE]
            out[k] = best(C[near].sum(0)+np.tensordot(np.linspace(1, 0, len(near)), C[near], 1)*1e-3)     # ties: the closest match
        for k, group in VOTES.items(): out[k] = vote([out[m] for m in group])
        return out


def rival(draw): return f'{int(np.random.default_rng(40000000+draw).integers(10000)):04}'
