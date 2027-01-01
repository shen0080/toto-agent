"""Put a version on every script and style address, so a browser never mixes files kept from an older release with new ones.

Runs on the publishing machine after the repository is saved, so the versions never reach the repository.
The version comes from the files themselves: it changes only when a script or a style does.
Usage: python agent/stamp.py site
"""
import hashlib
import re
import sys
from pathlib import Path

LINK = re.compile(r'''((?:src|href)="|bring\('|Worker\('|importScripts\(')([\w-]+\.(?:js|css))(?=["'])''')


def stamp(site):
    files = sorted(p for p in Path(site).iterdir() if p.suffix in ('.js', '.css'))
    version = hashlib.sha256(b''.join(p.name.encode() + p.read_bytes() for p in files)).hexdigest()[:10]
    count = 0
    for page in [*sorted(Path(site).glob('*.html')), *files]:
        text = page.read_bytes().decode()
        new, n = LINK.subn(rf'\g<1>\g<2>?v={version}', text)
        if n:
            page.write_bytes(new.encode())
            count += n
    return version, count


if __name__ == '__main__':
    version, count = stamp(sys.argv[1])
    if not count:
        sys.exit('No script or style addresses found')
    print(f'Version {version} on {count} addresses')
