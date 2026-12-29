"""Runs agent/formulas.py for the after-draw updates (agent/recipes.py and malaysia/lotto.py), and spells out a formula.
It runs as a separate process because the sky modules it needs share file names with other methods."""
import json, os, subprocess, sys, tempfile


def formulas(*args, **files):
    """Run agent/formulas.py. files are written as JSON and passed after args."""
    with tempfile.TemporaryDirectory() as t:
        paths = [os.path.join(t, k) for k in files]
        for q, x in zip(paths, files.values()):
            with open(q, 'w') as f: json.dump(x, f)
        out = os.path.join(t, 'out.json')
        r = subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'formulas.py'), *map(str, args), *paths, out], capture_output=True, text=True)
        if r.returncode: raise RuntimeError(f'formulas.py {args[0]} failed:\n{r.stderr}')
        with open(out) as f: return json.load(f)


def spell(f): return f if isinstance(f, str) else f"{f[0]}({', '.join(map(spell, f[1:]))})"
