"""Rebuild the syllabus map on index.html from the topic pages.

Run from the repository root after adding or renaming a topic:
    python3 tools/build_index.py
Each topic is a <section class="topic" id="..." data-exams="GATE,Bank,..."> with an <h2>.
"""
import html, json, re, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGES = [("quant", "Quantitative aptitude"), ("reasoning", "Reasoning and spatial aptitude"),
         ("verbal", "Verbal ability"), ("di", "Data interpretation and sufficiency")]
SEC = re.compile(r'<section class="topic" id="([^"]+)" data-exams="([^"]*)">\s*<h2>(.*?)</h2>', re.S)

data = []
for page, title in PAGES:
    text = (ROOT / f"{page}.html").read_text(encoding="utf-8")
    topics = []
    for tid, exams, h2 in SEC.findall(text):
        name = html.unescape(re.sub(r"<[^>]+>", "", h2)).strip()
        topics.append({"id": tid, "name": name, "exams": [e.strip() for e in exams.split(",") if e.strip()]})
    data.append({"page": page, "title": title, "topics": topics})

payload = json.dumps(data, ensure_ascii=False).replace("</", "<\\/")
index = ROOT / "index.html"
src = index.read_text(encoding="utf-8")
src, n = re.subn(r'(<script id="syllabus-data" type="application/json">).*?(</script>)',
                 lambda m: m.group(1) + payload + m.group(2), src, flags=re.S)
assert n == 1, "syllabus-data script tag not found"
index.write_text(src, encoding="utf-8")
print("topics:", {d["page"]: len(d["topics"]) for d in data}, "total", sum(len(d["topics"]) for d in data))
