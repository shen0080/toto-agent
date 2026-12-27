import csv, datetime as dt, os
import numpy as np
CSV = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'toto_results_clean.csv')
def load(sealed=104):
    """6/49 draws up to 4142; 4143-4246 are kept for a final check. data.load(0) gives every draw."""
    r = [x for x in csv.DictReader(open(CSV)) if x['current_6_from_49_format'] == 'yes']
    if sealed: r = [x for x in r if int(x['draw_number']) <= 4246-sealed]
    M = np.zeros((len(r), 49), np.int64); X = M.copy()
    for i, x in enumerate(r): M[i, [int(x[f'n{k}'])-1 for k in range(1, 7)]] = 1; X[i, int(x['additional'])-1] = 1
    return [int(x['draw_number']) for x in r], [dt.date.fromisoformat(x['date']) for x in r], M, X
