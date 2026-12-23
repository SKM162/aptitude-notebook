"""Add a version to every link to assets/*.css and assets/*.js in the pages, like style.css?v=1a2b3c4d.

The version is taken from the file's contents, so it changes only when the file changes. Browsers then fetch
the new file right after an update instead of using an old copy from their cache (GitHub Pages lets browsers
keep files for 10 minutes, and some keep them longer), which can leave a new script running with old styles.

Run it last, after editing anything in assets/ or running the other build tools:
    python3 tools/bump_assets.py
"""
import hashlib
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGES = sorted(ROOT.glob("*.html")) + sorted((ROOT / "learn").glob("*.html")) + [ROOT / "tools" / "build_path.py"]
LINK = re.compile(r'((?:\.\./)?assets/([A-Za-z0-9_-]+\.(?:css|js)))(?:\?v=[0-9a-f]*)?"')

versions = {}
def version(name):
    if name not in versions:
        versions[name] = hashlib.sha1((ROOT / "assets" / name).read_bytes()).hexdigest()[:8]
    return versions[name]

changed = 0
for page in PAGES:
    src = page.read_text(encoding="utf-8")
    out = LINK.sub(lambda m: f'{m.group(1)}?v={version(m.group(2))}"', src)
    if out != src:
        page.write_text(out, encoding="utf-8")
        changed += 1
print(f"versioned {len(versions)} asset files in {changed} changed pages")
