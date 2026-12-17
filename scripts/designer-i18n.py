"""Makes the English and Albanian designer from the Macedonian one.

    python scripts/designer-i18n.py            # writes designer.en.html and designer.sq.html
    python scripts/designer-i18n.py --missing  # lists interface texts that have no translation yet

Interface texts are looked up in scripts/designer-i18n.tsv (Macedonian, English, Albanian; tab separated).
The lettering itself (what is printed on the sign, mirror or panel) is not touched: the designer
already writes it in the language the customer picks, so those parts of the file are skipped.
"""
import os
import re
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'frontend/projects/customer-app/public/designer/designer.html')
DICT = os.path.join(ROOT, 'scripts/designer-i18n.tsv')

CYR = 'А-Яа-яЀ-ӿ'
RUN = re.compile(f'[{CYR}][^<>"\'`{{}}$\\n\\\\]*')


def zones(t):
    """Spans that hold lettering or Macedonian grammar and must stay as they are."""
    out = []

    def span(start, end_marker, from_start=False):
        i = t.find(start)
        if i < 0:
            raise SystemExit(f'marker not found: {start[:40]}')
        j = t.find(end_marker, i + len(start))
        if j < 0:
            raise SystemExit(f'end marker not found: {end_marker[:40]}')
        out.append((i, j))

    span('const TPL={', '// ---- smart text')
    span('const EVS={', '\n')
    span('function ordMk(', '\n')
    span('const ORD_RE=', '\n')
    span('const CITY_NAMES', 'function cityLabel')
    span("ph={mk:'", ',nm=')
    span("if(L==='mk'){", "else if(L==='en'){")
    return out


# Inside the Macedonian lettering branch only the idea titles are interface text: add('Класично',...
TITLE = re.compile(r"add\('$")


def translate(t, lang, d, missing):
    zs = zones(t)
    mk_branch = zs[4]

    def in_zone(pos):
        for a, b in zs:
            if a <= pos < b:
                return (a, b)
        return None

    def sub(m):
        z = in_zone(m.start())
        if z and not (z == mk_branch and TITLE.search(t[max(0, m.start() - 5):m.start()])):
            return m.group(0)
        raw = m.group(0)
        key = raw.strip()
        if not key:
            return raw
        entry = d.get(key)
        if not entry or not entry.get(lang):
            missing.add(key)
            return raw
        lead = raw[: len(raw) - len(raw.lstrip())]
        trail = raw[len(raw.rstrip()):]
        return lead + entry[lang] + trail

    out = RUN.sub(sub, t)
    li = {'en': 1, 'sq': 2}[lang]
    # Event names in the lettering step come from EVS, which holds all three languages.
    out = out.replace('>${v[0]}</option>', f'>${{v[{li}]}}</option>')
    out = out.replace('<html lang="mk">', f'<html lang="{lang}">')
    # New designs start with lettering in the page language (the customer can still pick MK/EN/SQ).
    out = out.replace("lang:'mk'", f"lang:'{lang}'").replace("lang: 'mk', sup", f"lang: '{lang}', sup")
    return out


def typographic(text):
    """Straight quotes would end the JS strings and HTML attributes the texts sit in."""
    text = text.replace("'", '\u2019')
    parts = text.split('"')
    out = parts[0]
    for i, part in enumerate(parts[1:]):
        out += ('\u201c' if i % 2 == 0 else '\u201d') + part
    return out


def check_scripts(path):
    """Fail loudly if a translation broke the page's JavaScript."""
    html = open(path, encoding='utf-8').read()
    for m in re.finditer(r'<script(?![^>]*src)[^>]*>(.*?)</script>', html, re.S):
        if not m.group(1).strip():
            continue
        with tempfile.NamedTemporaryFile('w', suffix='.cjs', delete=False, encoding='utf-8') as f:
            f.write(m.group(1))
        r = subprocess.run(['node', '--check', f.name], capture_output=True, text=True, encoding='utf-8')
        os.remove(f.name)
        if r.returncode:
            sys.exit(f'{os.path.basename(path)}: script error\n{r.stderr[:1200]}')


def main():
    t = open(SRC, encoding='utf-8').read()
    d = {}
    for line in open(DICT, encoding='utf-8'):
        if line.startswith('#') or not line.strip():
            continue
        mk, en, sq = line.rstrip('\n').split('\t')
        d[mk] = {'en': typographic(en), 'sq': typographic(sq)}
    missing = set()
    results = {lang: translate(t, lang, d, missing) for lang in ('en', 'sq')}
    if '--missing' in sys.argv:
        for k in sorted(missing):
            print(k)
        print(f'-- {len(missing)} missing', file=sys.stderr)
        return
    for lang, out in results.items():
        p = SRC.replace('designer.html', f'designer.{lang}.html')
        open(p, 'w', encoding='utf-8', newline='\n').write(out)
        check_scripts(p)
        left = len(set(m.group(0).strip() for m in RUN.finditer(out)))
        print(f'wrote {os.path.basename(p)}  ({left} Macedonian strings left, lettering included)')
    if missing:
        print(f'{len(missing)} texts have no translation; run with --missing to list them')


if __name__ == '__main__':
    main()
