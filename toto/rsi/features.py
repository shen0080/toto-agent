"""Building blocks for the RSI search: what a formula is allowed to look at.

build(M, X, days, ids) -> (names, families, F), F is draws x blocks x 49. F[t] gives every ball a value for
draw t from draws 0..t-1 and the date of draw t only. test_rsi.py checks that later results can't change it.
M: draws x 49 table of 0/1 (six main numbers); X: the same for the additional number.
"""
import os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'astrophysics'))

N = np.arange(1, 50)
PHI = (5**.5-1)/2
PRIMES = {2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47}
SEGMENTS = [6, 2, 5, 5, 4, 5, 6, 3, 7, 6]                 # strokes of each digit on a seven-segment display
INK = [6.3, 3.0, 5.0, 5.2, 4.8, 5.4, 6.0, 3.9, 7.0, 6.0]  # rough printed length of each digit (our estimate)
ROW, COL = (N-1)//7, (N-1) % 7                            # ball's place on a 7 x 7 square
LAP = np.array([[1.0*(abs(ROW[a]-ROW[b])+abs(COL[a]-COL[b]) == 1) for b in range(49)] for a in range(49)])
HEAT = np.linalg.matrix_power(np.eye(49)*.5+LAP/LAP.sum(1, keepdims=True)*.5, 4)
# Lo Shu magic square of order 7 (Siamese method): a second geometry for the same 49 balls
MAGIC = np.zeros((7, 7), int); _r, _c = 0, 3
for _k in N:
    MAGIC[_r, _c] = _k; _a, _b = (_r-1) % 7, (_c+1) % 7
    if MAGIC[_a, _b]: _a, _b = (_r+1) % 7, _c
    _r, _c = _a, _b
MROW, MCOL = np.array([np.argwhere(MAGIC == n)[0] for n in N]).T
RES = np.random.default_rng(2026)                         # fixed random wiring of the echo network
W = RES.normal(size=(60, 60)); W *= .9/np.abs(np.linalg.eigvals(W)).max()
WIN, WOUT = RES.normal(size=(60, 49))*.5, RES.normal(size=(60, 49))


def calendar(days, ids):
    """Blocks that depend only on the date, the draw's number and the ball."""
    import factors
    c = {}
    fixed = dict(ink=[sum(INK[int(x)] for x in str(n)) for n in N], display_strokes=[sum(SEGMENTS[int(x)] for x in str(n)) for n in N],
                 prime=[n in PRIMES for n in N], digital_root=[(n-1) % 9+1 for n in N], golden_angle=[(n*PHI) % 1 for n in N],
                 size=N, middle=-abs(N-25), collatz_steps=[collatz(n) for n in N], square_edge=np.maximum(abs(ROW-3), abs(COL-3)))
    group = dict(ink='ball physics', display_strokes='ball physics', square_edge='slip geometry')
    for k, v in fixed.items(): c[k] = (group.get(k, 'number theory'), np.tile(np.asarray(v, float), (len(ids), 1)))
    ids = np.array(ids); ords = np.array([d.toordinal() for d in days]); wd = np.array([d.weekday() for d in days])
    ang = 2*np.pi*(N-1)/49
    c['golden_spiral'] = ('number theory', np.cos(2*np.pi*((ids[:, None]*PHI) % 1)-ang))
    c['power_residue'] = ('number theory', np.array([[pow(int(n), int(i) % 46+1, 47) for n in N] for i in ids], float))
    x = np.full(49, .1)+N/70; ch = []
    lo = ids.min()
    for i in range(lo, ids.max()+1): x = 3.99*x*(1-x); ch.append(x)
    c['logistic_chaos'] = ('chaos', np.array(ch)[ids-lo])
    c['weekday_wave'] = ('calendar', np.cos(2*np.pi*wd[:, None]/7-2*np.pi*N/7))
    c['day_digits'] = ('calendar', -abs((N[None]-np.array([d.day+d.month for d in days])[:, None]+24) % 49-24.).astype(float))
    for nm, per in (('body_23_day', 23), ('body_28_day', 28), ('body_33_day', 33)):
        c[nm] = ('biorhythm', np.cos(2*np.pi*ords[:, None]/per-ang))
    T = factors.table(days)
    for k in ('season', 'moon_phase', 'planet_pull_direction'):
        c[k] = ('sky', T[k][:, :1]*np.cos(ang)+T[k][:, 1:2]*np.sin(ang))
    tide = T['tidal_force'][:, 0]; c['tide_on_heavy_balls'] = ('sky', (tide-tide.mean())[:, None]/tide.std()*zs(np.array(fixed['ink'], float)[None])[0])
    return c


def collatz(n):
    k = 0
    while n > 1: n = n//2 if n % 2 == 0 else 3*n+1; k += 1
    return k


def zs(a):
    a = a.astype(np.float64); return (a-a.mean(-1, keepdims=True))/(a.std(-1, keepdims=True)+1e-9)


FAMILY = dict(hot_all='statistics', hot_20='statistics', hot_50='statistics', gap='statistics', gap_vs_usual='statistics',
              follows_last='statistics', extra_ball_heat='statistics', extra_ball_last='statistics',
              machine_wear='ball physics', heat_on_slip='slip geometry', slip_neighbours='slip geometry', magic_square_flow='slip geometry',
              rule30='chaos', rule110='chaos', echo_network='chaos', own_rhythm='signals', strongest_wave='signals', momentum='signals',
              acceleration='signals', pagerank='networks', strangers='networks', immune_memory='ecology', predator_prey='ecology',
              lookalike_past='pattern matching', mirror_of_last='pattern matching', step_repeat='pattern matching', time_echo='pattern matching',
              digit_drought='pattern matching', surprise='information', two_back='pattern matching')


def history(M, X):
    T = len(M); H = {k: np.zeros((T, 49)) for k in FAMILY}
    ca = {30: np.zeros(49, int), 110: np.zeros(49, int)}; echo = np.zeros(60); pred = np.ones(49); prey = np.ones(49)
    immune = np.zeros(49); wear = np.zeros(49); C = np.zeros((49, 49)); fol = np.zeros((49, 49)); last = np.full(49, -1.); gsum = np.zeros(49); gn = np.zeros(49)
    cum = np.zeros((T+1, 49)); cum[1:] = M.cumsum(0); xc = np.zeros(49)
    for t in range(3, T):
        for s in ([0, 1, 2] if t == 3 else [t-1]):        # take in the newest finished draw
            m = M[s].astype(float)
            if s: fol += np.outer(M[s-1], m)
            C += np.outer(m, m); hit = m > 0; gsum[hit] += s-last[hit]; gn[hit] += 1; last[hit] = s
            immune = immune*.93+m; wear = wear*.995+m+.5*X[s]; xc = xc*.97+X[s]
            echo = np.tanh(W@echo+WIN@m)
            prey, pred = np.clip(prey+.10*prey*(1-prey/2)-.15*prey*pred+.3*(1-m)*.05, .01, 5), np.clip(pred*.93+.08*prey*pred+.3*m, .01, 5)
            for r in ca:
                v = ca[r] ^ M[s]; ca[r] = (r >> (4*np.roll(v, 1)+2*v+np.roll(v, -1))) & 1
        L = M[t-1].astype(float); g = t-1-last; h = lambda w: (cum[t]-cum[max(0, t-w)])/min(w, t)
        H['hot_all'][t] = cum[t]; H['hot_20'][t] = h(20); H['hot_50'][t] = h(50); H['gap'][t] = g
        H['gap_vs_usual'][t] = g/(gsum/np.maximum(gn, 1)+1); H['follows_last'][t] = L@fol/(cum[t-1]@L+1)-cum[t]/t
        H['extra_ball_heat'][t] = xc; H['extra_ball_last'][t] = X[t-1]
        H['machine_wear'][t] = wear; H['heat_on_slip'][t] = HEAT@L; H['slip_neighbours'][t] = LAP@M[max(0, t-3):t].sum(0)
        H['magic_square_flow'][t] = [L[MROW == a].sum()+L[MCOL == b].sum() for a, b in zip(MROW, MCOL)]
        H['rule30'][t], H['rule110'][t] = ca[30], ca[110]; H['echo_network'][t] = echo@WOUT
        H['momentum'][t] = h(15)-h(60); H['acceleration'][t] = h(8)-2*h(24)+h(72)
        H['immune_memory'][t] = -immune; H['predator_prey'][t] = prey-pred
        A = C-np.diag(np.diag(C)); P = A/(A.sum(0)+1e-9); v = np.ones(49)/49
        for _ in range(4): v = .15/49+.85*P@v
        H['pagerank'][t] = v; H['strangers'][t] = -(A@L)/(cum[t]+1)
        H['mirror_of_last'][t] = L[::-1]; H['two_back'][t] = M[t-2]
        H['step_repeat'][t] = shift_like(M[t-2], M[t-1]); H['surprise'][t] = -np.log((cum[t]+1)/(t*6/49+1))*np.sqrt(g+1)
        dig = np.array([M[max(0, t-12):t, N % 10 == d].sum()/(N % 10 == d).sum() for d in range(10)]); H['digit_drought'][t] = -dig[N % 10]
        if t > 8:                                          # past moments whose last two draws resemble ours
            sim = M[1:t-1]@M[t-1]+.7*(M[:t-2]@M[t-2]); w = np.exp(1.5*sim); H['lookalike_past'][t] = w@M[2:t]/w.sum()-cum[t]/t
        if t > 64:
            B = M[t-64:t]-M[t-64:t].mean(0); ft = np.fft.rfft(B, axis=0)[1:]; k = np.abs(ft).argmax(0)+1
            c = ft[k-1, np.arange(49)]; H['strongest_wave'][t] = (c*np.exp(2j*np.pi*k*64/64)).real
            ac = np.array([(B[q:]*B[:-q]).sum(0) for q in range(1, 13)]); H['own_rhythm'][t] = (ac*B[::-1][:12]).sum(0)
            H['time_echo'][t] = M[[t-7, t-13, t-52]].sum(0)
    return H


def shift_like(a, b):
    """Move the last draw by the average step between the two draws before it."""
    s = int(round((np.flatnonzero(b)-np.flatnonzero(a)).mean())); return np.roll(b, s).astype(float)


def build(M, X, days, ids, cal=None, extra=False):
    """extra adds the twelve blocks in invented.py. The first experiment ran without them."""
    cal = cal or calendar(days, ids); H = history(M, X)
    if extra:
        import invented
        H.update(invented.history(M, X))
    names = list(cal)+list(H); fam = [cal[k][0] for k in cal]+[FAMILY.get(k, 'invented') for k in H]
    F = np.stack([zs(cal[k][1]) for k in cal]+[zs(H[k]) for k in H], 1).astype(np.float32)
    return names, fam, F
