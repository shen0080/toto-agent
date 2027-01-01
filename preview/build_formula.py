"""Puts the preview of "Create your own formula" in a folder: python preview/build_formula.py OUT. Only the methods page works there; every other link opens the live site."""
import json, os, re, shutil, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); out = sys.argv[1]; os.makedirs(out, exist_ok=True)
site = lambda *a: os.path.join(ROOT, 'site', *a); prev = lambda f: os.path.join(ROOT, 'preview', f)
html = open(site('methods.html')).read()
html = re.sub(r'href="(?!methods\.html|#|https?:)([\w-]+\.html)(#[\w-]*)?"', r'href="https://tiobehpio.com/\1\2" target="_blank" rel="noopener"', html).replace('href="methods.html#', 'href="#').replace('href="methods.html"', 'href="#mine"')
html = html.replace('<title>Test your own TOTO method</title>', '<title>Create your own formula, preview</title>\n<meta name="claude:search" content="Preview of a members page for a lottery experiment. Describe any way of picking TOTO numbers in plain words, get it written as a formula, see its numbers and its result on past draws, and save it.">')
html = html.replace('<script src="side.js"></script>', '<script src="side.js"></script>\n<script src="signed-in.js"></script>')
html = html.replace('<script src="config.js"></script>', '<script src="config.js"></script>\n<script src="formula-examples.js"></script>\n<script src="formula-prompt.js"></script>\n<script src="formula-ai.js"></script>')
for gone in ('visit.js', 'supabase.js', 'members.js', 'ticker.js'): html = html.replace(f'<script src="{gone}"></script>\n', '')
open(os.path.join(out, 'index.html'), 'w').write(html)
for f in re.findall(r'(?:src|href)="([\w-]+\.(?:js|css))"', html):
    src = prev(f) if os.path.exists(prev(f)) else site(f)
    if os.path.exists(src): shutil.copy(src, out)
for f in ('data.json', 'past-draws.json'): shutil.copy(site(f), out)
os.makedirs(os.path.join(out, 'my'), exist_ok=True)
for f in ('star', 'power', 'supreme'): shutil.copy(site('my', f+'.json'), os.path.join(out, 'my'))
prompt = re.search(r'export const FORMULA = `(.*)`;', open(os.path.join(ROOT, 'supabase/functions/agent-chat/formula.ts')).read(), re.S).group(1).replace('\\\\', '\\')
open(os.path.join(out, 'formula-prompt.js'), 'w').write('var FORMULA_PROMPT = '+json.dumps(prompt)+';\n')
