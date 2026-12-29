"""One TOTO ticket per sky factor, plus a vote.

Rule, fixed before scoring: take the 100 past draws whose sky was most like the
draw being predicted, and pick the six numbers drawn most often in them. Ties go to
the number whose appearances came under the closest match. Only earlier draws are used.
"""
import numpy as np
LIKE = 100


def ranked(past_factor, now, M):
    """12 numbers, best first. The first six are the ticket, the rest are for System bets."""
    """past_factor: draws x columns; now: columns; M: draws x 49 table of 0/1."""
    near = np.argsort(((past_factor-now)**2).sum(1), kind='stable')[:LIKE]
    v = M[near].sum(0)+np.linspace(1, 0, len(near)) @ M[near]*1e-3
    return [int(i)+1 for i in np.lexsort((np.arange(M.shape[1]), -v))[:12]]


def ticket(past_factor, now, M): return sorted(ranked(past_factor, now, M)[:6])


def all_ranked(F, i, M):
    """Ranked lists for row i of the factor tables, using draws 0..i-1."""
    t = {k: ranked(X[:i], X[i], M[:i]) for k, X in F.items()}
    v = np.zeros(M.shape[1])
    for x in t.values(): v[np.array(x[:6])-1] += 1
    t['astrophysics_vote'] = [int(n)+1 for n in np.lexsort((-M[:i].sum(0), -v))[:12]]
    return t


def all_tickets(F, i, M): return {k: sorted(t[:6]) for k, t in all_ranked(F, i, M).items()}
