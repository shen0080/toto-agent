"""Reads and writes the member database with the project's secret key. Shared by agent/members.py and fourd/members.py."""
import json, os, urllib.request

PAGE = 1000


def api(path, body=None, method=None, prefer=None):
    key = os.environ['SUPABASE_SECRET_KEY']
    h = {'apikey': key, 'Content-Type': 'application/json', 'User-Agent': 'toto-agent'}
    if not key.startswith('sb_secret_'): h['Authorization'] = f'Bearer {key}'          # older service_role keys
    if prefer: h['Prefer'] = prefer
    req = urllib.request.Request(os.environ['SUPABASE_URL'].rstrip('/')+'/rest/v1/'+path, method=method,
                                 data=None if body is None else json.dumps(body).encode(), headers=h)
    with urllib.request.urlopen(req, timeout=60) as r: t = r.read()
    return json.loads(t) if t else None


def every(path):
    out = []
    while True:
        page = api(f'{path}&limit={PAGE}&offset={len(out)}'); out += page
        if len(page) < PAGE: return out
