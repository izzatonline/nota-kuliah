#!/usr/bin/env python3
"""Write private/hadith-review-pack.html: the unverified hadith as a pack a teacher can check on paper.

Run: python3 scripts/hadith_review_pack.py, then open the file in a browser and print it (A4) or save it as PDF.

It reads the same entries as hadith_checklist.py, so it is always current. Each entry shows what the notes hold
(nothing is rewritten), the moment in the video as a short address and a QR code, what the earlier search found,
and boxes to mark it confirmed, corrected or removed. The approximate years on the sirah timelines follow as an
appendix. The pack is in Malay, for the teacher.

The file stays in private/ (git-ignored): it quotes private/hadith-lookup.md, whose terms of reuse have not been
checked, and it is a working paper, not something for the site. To enter the teacher's marks back, find each
entry by the id printed beside its number (series/episode/hadith) and fix that episode's notes.json as
CONTRIBUTING.md describes.
"""
import datetime
import html
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import hadith_checklist  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
SERIES = ROOT / "public" / "series"
OUT = ROOT / "private" / "hadith-review-pack.html"
LOOKUP = ROOT / "private" / "hadith-lookup.md"
QR_LIB = ROOT / "node_modules" / "qrcode-generator" / "qrcode.js"

NEAR = 60  # a candidate sharing at least this percent of our words is worth showing to the teacher
MOST = 2  # and no more than this many, closest first: the rest are noise on paper
SOURCE_CLASS = {
    "Bukhari or Muslim": "Kuliah menyebut Bukhari atau Muslim",
    "Other source named": "Kuliah menyebut sumber lain",
    "No source named": "Kuliah tidak menyebut sumber",
}

e = html.escape


def short_link(notes, d):
    """The moment in the video as an address short enough to type from paper."""
    return f"youtu.be/{notes['youtubeId']}?t={int(d['t'])}"


def parse_lookup(text):
    """The earlier search's candidates from private/hadith-lookup.md, by (episode/hadith id, title).
    Each candidate is (reference, grade, percent of our words it shares). The title is part of the key because
    two series can both have an ep1, so an id alone could attach another hadith's results."""
    found = {}
    for block in re.split(r"^### ", text, flags=re.M)[1:]:
        head, _, body = block.partition("\n")
        key, _, title = head.partition(" · ")
        cands = [(ref, grade, int(pct)) for ref, grade, pct in re.findall(r"^- \*\*(.+?)\*\* · (.+?) · match (\d+)%", body, flags=re.M)]
        found[(key.strip(), title.strip())] = cands
    return found


def search_found(notes, d, lookup):
    """What the earlier search found for one entry, as plain Malay sentences."""
    out = [SOURCE_CLASS[hadith_checklist.source_class(d)] + "."]
    if lookup is None:
        return out
    cands = lookup.get((f"{notes['id']}/{d['id']}", d["ref"]))
    if cands is None:
        return out + ["Tiada rekod carian automatik untuk entri ini."]
    near = sorted((c for c in cands if c[2] >= NEAR), key=lambda c: -c[2])[:MOST]
    if not near:
        return out + ["Carian automatik (hadithapi.com) tidak menemui calon yang hampir."]
    listed = "; ".join(f"{ref} ({grade}, {pct}% perkataan sama)" for ref, grade, pct in near)
    return out + [f"Calon terdekat daripada carian automatik, belum dipastikan sepadan: {listed}."]


def field(label, value):
    return f"<span class='f'><b>{label}:</b> {e(value)}</span>" if value else ""


def entry_html(n, notes, d, lookup):
    link = short_link(notes, d)
    said = [
        f"<p class='ar' dir='rtl' lang='ar'>{e(d['arabic'])}</p>" if d.get("arabic") else "",
        f"<p class='tr'>{e(d.get('translation', ''))}</p>",
        f"<p class='ctx'><b>Konteks:</b> {e(d['context'])}</p>" if d.get("context") else "",
        "<p class='meta'>"
        + " ".join(filter(None, [field("Perawi", d.get("narrator")), field("Sumber", d.get("source")), field("Darjat", d.get("grade") or "belum dinilai")]))
        + "</p>",
    ]
    return f"""<article class="entry">
<header><span class="num">{n}</span><h3>{e(d['ref'])}</h3><span class="id">{e(notes['_slug'])}/{e(notes['id'])}/{e(d['id'])}</span></header>
<div class="cols"><div class="main">
<h4>Apa yang ustaz sebut (daripada nota)</h4>
{''.join(said)}
<h4>Hasil carian terdahulu</h4>
<p class="found">{' '.join(e(s) for s in search_found(notes, d, lookup))}</p>
</div><aside><div class="qr" data-url="https://{e(link)}"></div><p><b>Minit {hadith_checklist.stamp(d['t'])}</b></p><p class="url">{e(link)}</p></aside></div>
<div class="mark"><p><span class="box"></span> Disahkan <span class="box"></span> Dibetulkan <span class="box"></span> Dibuang</p>
<p class="note">Catatan (teks, sumber atau darjat yang betul):</p><div class="line"></div><div class="line"></div></div>
</article>"""


def timelines():
    """Yield (series title, birth year, [(episode label, title, year)]) for each series that has a timeline."""
    for file in sorted(SERIES.glob("*/timeline.json")):
        data = json.loads(file.read_text())
        index = json.loads((file.parent / "index.json").read_text())
        rows = [
            (f"Ep {ep['number']}" if ep.get("number") else "", ep["title"], data["years"][ep["id"]])
            for ep in index.get("episodes", [])
            if ep["id"] in data.get("years", {})
        ]
        yield index["series"]["title"], data.get("birthYear"), rows


def timeline_html():
    parts = []
    for title, birth, rows in timelines():
        body = "".join(
            f"<tr><td>{e(label)}</td><td>{e(name)}</td><td>~{year} M{f' · umur ~{year - birth}' if birth and year > birth else ''}</td><td></td></tr>"
            for label, name, year in rows
        )
        parts.append(
            f"<section class='years'><h2>Lampiran: tahun pada garis masa · {e(title)}</h2>"
            f"<p>Tahun pada garis masa di laman ini ialah anggaran, dikira daripada tahun kelahiran ~{birth} M. "
            "Tandakan ✓ jika boleh diterima, atau tulis tahun yang betul.</p>"
            f"<table><thead><tr><th>Episod</th><th>Tajuk</th><th>Tahun di laman</th><th>✓ atau pembetulan</th></tr></thead><tbody>{body}</tbody></table></section>"
        )
    return "".join(parts)


CSS = """
@page { size: A4; margin: 14mm }
* { box-sizing: border-box }
body { margin: 0 auto; max-width: 182mm; padding: 8mm 0; font: 10.5pt/1.45 Georgia, 'Times New Roman', serif; color: #000; background: #fff }
h1 { font-size: 20pt; margin: 0 0 2mm }
h2 { font-size: 13pt; margin: 6mm 0 2mm; padding-bottom: 1mm; border-bottom: 1.5pt solid #000; break-after: avoid }
h2.series { font-size: 16pt; margin-top: 8mm; border-bottom-width: 2.5pt }
h2.series.next { break-before: page }
h3 { font-size: 11pt; margin: 0; flex: 1 }
h4 { font-size: 8pt; letter-spacing: .08em; text-transform: uppercase; margin: 2.5mm 0 .5mm }
p { margin: 0 0 1mm }
.cover li { margin-bottom: 1mm }
.entry { break-inside: avoid; border: .75pt solid #000; padding: 3mm 4mm; margin: 0 0 4mm }
.entry header { display: flex; align-items: baseline; gap: 3mm; border-bottom: .5pt solid #000; padding-bottom: 1.5mm }
.num { font: bold 13pt/1 Helvetica, Arial, sans-serif; border: 1.25pt solid #000; padding: 1mm 2mm; min-width: 9mm; text-align: center }
.id, .url { font: 8pt/1.3 Menlo, Consolas, monospace }
.cols { display: flex; gap: 4mm }
.main { flex: 1; min-width: 0 }
aside { width: 30mm; text-align: center; padding-top: 3mm }
.qr { width: 24mm; height: 24mm; margin: 0 auto 1.5mm }
.qr svg { width: 100%; height: 100%; display: block }
.url { word-break: break-all }
.ar { font: 15pt/2 'Amiri', 'Scheherazade New', 'Traditional Arabic', 'Geeza Pro', serif; text-align: right }
.tr { font-size: 11pt }
.ctx, .meta, .found { font-size: 9.5pt }
.f { margin-right: 3mm }
.mark { border-top: .5pt dashed #000; margin-top: 2mm; padding-top: 2mm }
.box { display: inline-block; width: 4mm; height: 4mm; border: 1pt solid #000; vertical-align: -0.8mm; margin: 0 1mm 0 5mm }
.box:first-child { margin-left: 0 }
.note { font-size: 9pt; margin-top: 1.5mm }
.line { border-bottom: .5pt solid #000; height: 7mm }
.years { break-before: page }
table { width: 100%; border-collapse: collapse; font-size: 9.5pt }
th, td { border: .5pt solid #000; padding: 1.2mm 2mm; text-align: left; vertical-align: top }
tr { break-inside: avoid }
th:last-child { width: 48mm }
td:nth-child(1), td:nth-child(3) { white-space: nowrap }
@media screen { body { padding: 10mm } }
"""

QR_SCRIPT = """
document.querySelectorAll('.qr').forEach(function (el) {
  var q = qrcode(0, 'M'); q.addData(el.dataset.url); q.make();
  el.innerHTML = q.createSvgTag({ scalable: true, margin: 0 });
});
"""


def render(lookup_text=None, qr_lib=None, today=None):
    """The whole pack as one HTML document, and how many hadith it holds.
    lookup_text is the earlier search's output (None when there is none); qr_lib is the QR library's source
    (None prints the short addresses without QR codes)."""
    rows = list(hadith_checklist.unverified())
    lookup = parse_lookup(lookup_text) if lookup_text is not None else None
    today = today or datetime.date.today().isoformat()
    body, series, episode = [], None, None
    for n, (_, notes, d) in enumerate(rows, 1):
        if notes["_slug"] != series:
            series, episode = notes["_slug"], None
            body.append(f"<h2 class='series{' next' if n > 1 else ''}'>{e(notes.get('series') or series)}</h2>")
        if notes["id"] != episode:
            episode = notes["id"]
            heading = f"Ep {notes['episode']}: {notes['title']}" if notes.get("episode") else notes["title"]
            body.append(f"<h2>{e(heading)}</h2>")
        body.append(entry_html(n, notes, d, lookup))
    script = f"<script>{qr_lib.replace('</script', '<\\\\/script')}</script><script>{QR_SCRIPT}</script>" if qr_lib else ""
    doc = f"""<!doctype html>
<html lang="ms"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>Pek semakan hadis · Nota Kuliah</title><style>{CSS}</style></head><body>
<section class="cover">
<h1>Pek semakan hadis</h1>
<p>Nota Kuliah · dijana pada {e(today)} · {len(rows)} hadis belum disahkan</p>
<p>Hadis-hadis ini dicatat daripada kuliah, dan carian kami tidak menemui sumber yang sepadan dengan jelas. Mohon ustaz atau ustazah menyemaknya.</p>
<ul>
<li><b>Apa yang ustaz sebut</b> ialah catatan nota kami daripada kuliah, bukan teks hadis yang telah disahkan.</li>
<li>Imbas kod QR atau taip alamat pendek untuk mendengar saat itu dalam video YouTube.</li>
<li><b>Hasil carian terdahulu</b> hanyalah petunjuk daripada carian automatik, bukan bukti.</li>
<li>Tandakan satu kotak: <b>Disahkan</b> (teks, sumber dan darjat betul seperti tertulis), <b>Dibetulkan</b> (tulis pembetulan pada ruang catatan) atau <b>Dibuang</b> (tidak patut disiarkan).</li>
<li>Nombor dan kod di sebelah tajuk (siri/episod/hadis) digunakan untuk memasukkan semula tanda ke dalam nota.</li>
</ul>
</section>
{''.join(body)}
{timeline_html()}
{script}
</body></html>
"""
    return doc, len(rows)


if __name__ == "__main__":
    text, count = render(
        LOOKUP.read_text() if LOOKUP.exists() else None,
        QR_LIB.read_text() if QR_LIB.exists() else None,
    )
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(text)
    print(f"{count} unverified hadith -> {OUT.relative_to(ROOT)}")
    if not LOOKUP.exists():
        print("No private/hadith-lookup.md, so the pack has no search candidates.")
    if not QR_LIB.exists():
        print("No node_modules/qrcode-generator (run npm install), so the pack has no QR codes.")
