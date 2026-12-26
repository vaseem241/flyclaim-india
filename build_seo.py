#!/usr/bin/env python3
"""Generate pages/*.html, sitemap.xml and data/pages_manifest.json from data/seo_matrix.json."""
import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BASE = "https://vaseem241.github.io/flyclaim-india"
EU_CAVEAT = (
    "EU/UK 261 direction rule: flights departing the EU/UK are covered on any carrier; "
    "flights arriving in the EU/UK are covered only on EU/UK carriers. India to EU/UK on an "
    "Indian carrier is generally NOT covered; EU/UK to India is generally covered. Compensation "
    "up to EUR600 (EU261) or GBP520 (UK261) applies only where eligible. Gulf connections depend on the operating carrier "
    "and final-destination delay on a single booking."
)


def esc(s):
    return html.escape(str(s), quote=True)


def page_html(entry, related):
    slug = entry["slug"]
    canonical = f"{BASE}/pages/{slug}.html"
    faq_ld = {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": [
            {"@type": "Question", "name": f["q"],
             "acceptedAnswer": {"@type": "Answer", "text": f["a"]}}
            for f in entry["faqs"]
        ],
    }
    steps = "\n".join(f"<li>{esc(s)}</li>" for s in entry["steps"])
    faqs = "\n".join(
        f"<h3>{esc(f['q'])}</h3>\n<p>{esc(f['a'])}</p>" for f in entry["faqs"])
    from urllib.parse import quote as _q
    share_text = _q(entry["title"] + " — check your DGCA rights free: " + canonical)
    caveat = f'<div class="caveat"><strong>Important:</strong> {esc(EU_CAVEAT)}</div>' if entry["is_eu_uk"] else ""
    related_links = "\n".join(
        f'<li><a href="{esc(r["slug"])}.html">{esc(r["title"])}</a></li>' for r in related)
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>{esc(entry['title'])}</title>
<meta name="description" content="{esc(entry['meta_desc'])}" />
<link rel="canonical" href="{esc(canonical)}" />
<link rel="stylesheet" href="../styles.css" />
<script defer src="../analytics.js"></script>
<script type="application/ld+json">{json.dumps(faq_ld, ensure_ascii=False)}</script>
</head>
<body>
<main class="container"><article class="page">
<p><a href="../">FlyClaim checker</a> · <span class="badge">{esc(entry['badge'])}</span></p>
<h1>{esc(entry['h1'])}</h1>
<p>{esc(entry['intro'])}</p>
<div class="quick-answer"><strong>Quick answer:</strong> {esc(entry['quick_answer'])}</div>
{caveat}
<h2>What to do, step by step</h2>
<ol>
{steps}
</ol>
<p><a class="btn btn-primary" href="../">Check your exact rights and generate a free letter</a>
<a class="btn btn-outline" target="_blank" rel="noopener" href="https://wa.me/?text={share_text}">Share on WhatsApp</a></p>
<h2>Frequently asked questions</h2>
{faqs}
<h2>Related guides</h2>
<ul>
{related_links}
</ul>
<hr class="divider" />
<p class="fine-print">FlyClaim is an independent self-help utility, not affiliated with DGCA,
MoCA, AirSewa or any airline, and not legal advice. Rules summarised from DGCA CAR Section 3,
Series M, Part IV (Rev. 4, effective 15 Feb 2023) and Part II (Rev. 3, effective 26 Mar 2026).
Verify current airline officer details on official pages before sending. Official redressal:
<a href="https://airsewa.gov.in">AirSewa</a> · NCH 1915 ·
<a href="https://e-jagriti.gov.in">e-Jagriti</a> · <a href="../privacy.html">Privacy &amp; disclosure</a></p>
</article></main>
</body>
</html>
"""


def main():
    matrix_path = ROOT / "data" / "seo_matrix.json"
    entries = json.loads(matrix_path.read_text(encoding="utf-8"))
    pages_dir = ROOT / "pages"
    pages_dir.mkdir(exist_ok=True)
    # Remove stale generated pages so the sitemap always matches disk.
    for old in pages_dir.glob("*.html"):
        old.unlink()
    for i, entry in enumerate(entries):
        related = [entries[(i + k) % len(entries)] for k in (1, 2, 3)]
        (pages_dir / f"{entry['slug']}.html").write_text(
            page_html(entry, related), encoding="utf-8")
    manifest = [{"slug": e["slug"], "title": e["title"], "badge": e["badge"],
                 "is_eu_uk": e["is_eu_uk"]} for e in entries]
    (ROOT / "data" / "pages_manifest.json").write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    urls = [f"{BASE}/", f"{BASE}/privacy.html"] + \
           [f"{BASE}/pages/{e['slug']}.html" for e in entries]
    sitemap = ['<?xml version="1.0" encoding="UTF-8"?>',
               '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    sitemap += [f"  <url><loc>{esc(u)}</loc></url>" for u in urls]
    sitemap.append("</urlset>")
    (ROOT / "sitemap.xml").write_text("\n".join(sitemap) + "\n", encoding="utf-8")
    print(f"Built {len(entries)} pages, sitemap with {len(urls)} URLs, manifest with {len(manifest)} entries.")


if __name__ == "__main__":
    main()
