#!/usr/bin/env python3
"""QA validator for FlyClaim India. Non-strict: placeholders are warnings.
--strict: fails while YOUR_* placeholders remain. Exit 0 = pass."""
import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BASE = "https://vaseem241.github.io/flyclaim-india"
SCHEMA_KEYS = {"slug", "title", "meta_desc", "badge", "h1", "intro",
               "quick_answer", "is_eu_uk", "steps", "faqs"}
SECRET_PATTERNS = [
    r"rzp_(live|test)_[A-Za-z0-9]{8,}", r"sk-[A-Za-z0-9]{20,}",
    r"AKIA[0-9A-Z]{16}", r"-----BEGIN (RSA |EC )?PRIVATE KEY-----",
    r"(?i)(api[_-]?key|secret|password)\s*[:=]\s*['\"][^'\"]{8,}['\"]",
]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--strict", action="store_true",
                    help="fail while YOUR_* placeholders remain")
    args = ap.parse_args()
    errors, warnings = [], []

    def err(msg): errors.append(msg)
    def warn(msg): warnings.append(msg)

    # --- SEO matrix schema ---
    matrix_path = ROOT / "data" / "seo_matrix.json"
    if not matrix_path.exists():
        err("data/seo_matrix.json missing")
        entries = []
    else:
        try:
            entries = json.loads(matrix_path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as e:
            err(f"seo_matrix.json invalid JSON: {e}")
            entries = []
    if not isinstance(entries, list):
        err("seo_matrix.json must be a JSON array")
        entries = []
    if len(entries) != 80:
        err(f"seo_matrix.json must contain exactly 80 entries, found {len(entries)}")
    slugs = []
    for e in entries:
        slug = e.get("slug", "<missing>")
        slugs.append(slug)
        if set(e.keys()) != SCHEMA_KEYS:
            err(f"{slug}: keys {sorted(e.keys())} != schema {sorted(SCHEMA_KEYS)}")
        if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", str(slug)):
            err(f"{slug}: slug not lowercase-hyphenated")
        title = e.get("title", "")
        if len(title) >= 62 or "2026" not in title:
            err(f"{slug}: title must be <62 chars and include 2026 ({len(title)} chars)")
        meta = e.get("meta_desc", "")
        if not 140 <= len(meta) <= 155:
            err(f"{slug}: meta_desc {len(meta)} chars, need 140-155")
        qa_words = len(e.get("quick_answer", "").split())
        if not 45 <= qa_words <= 60:
            err(f"{slug}: quick_answer {qa_words} words, need 45-60")
        if len(e.get("steps", [])) != 5:
            err(f"{slug}: steps must have exactly 5 items")
        faqs = e.get("faqs", [])
        if len(faqs) != 3 or any(set(f.keys()) != {"q", "a"} for f in faqs):
            err(f"{slug}: faqs must be exactly 3 {{q,a}} objects")
        if not isinstance(e.get("is_eu_uk"), bool):
            err(f"{slug}: is_eu_uk must be boolean")
    dupes = {s for s in slugs if slugs.count(s) > 1}
    if dupes:
        err(f"duplicate slugs: {sorted(dupes)}")
    eu_count = sum(1 for e in entries if e.get("is_eu_uk"))
    if eu_count != 20:
        err(f"expected 20 is_eu_uk=true entries, found {eu_count}")

    # --- Generated pages, canonicals, caveat ---
    for e in entries:
        page = ROOT / "pages" / f"{e['slug']}.html"
        if not page.exists():
            err(f"generated page missing: pages/{e['slug']}.html (run build_seo.py)")
            continue
        text = page.read_text(encoding="utf-8")
        canonical = f'<link rel="canonical" href="{BASE}/pages/{e["slug"]}.html" />'
        if canonical not in text:
            err(f"{e['slug']}: canonical link missing or wrong")
        if e["is_eu_uk"] and "generally NOT covered" not in text:
            err(f"{e['slug']}: EU/UK direction/carrier caveat missing")
        if "YOUR_" in text:
            err(f"{e['slug']}: placeholder leaked into generated page")

    # --- Manifest, sitemap, robots consistency ---
    manifest_path = ROOT / "data" / "pages_manifest.json"
    if not manifest_path.exists():
        err("data/pages_manifest.json missing (run build_seo.py)")
    else:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        if [m["slug"] for m in manifest] != slugs:
            err("pages_manifest.json slugs do not match seo_matrix.json order")
    sitemap_path = ROOT / "sitemap.xml"
    if not sitemap_path.exists():
        err("sitemap.xml missing (run build_seo.py)")
    else:
        sitemap = sitemap_path.read_text(encoding="utf-8")
        for slug in slugs:
            if f"{BASE}/pages/{slug}.html" not in sitemap:
                err(f"sitemap.xml missing {slug}")
        if sitemap.count("<url>") != len(entries) + 2:
            err(f"sitemap.xml has {sitemap.count('<url>')} URLs, expected {len(entries) + 2}")
    robots = (ROOT / "robots.txt").read_text(encoding="utf-8") if (ROOT / "robots.txt").exists() else ""
    if f"Sitemap: {BASE}/sitemap.xml" not in robots:
        err("robots.txt sitemap pointer missing or wrong")

    # --- Required files ---
    for rel in ["index.html", "styles.css", "app.js", "data/rules.js", "privacy.html",
                "404.html", "robots.txt", "AGENTS.md", "README.md", "SOURCES.md",
                "LAUNCH_PACK.md", "build_seo.py", "qa_check.py",
                "worker/razorpay_unlock.js", "worker/wrangler.toml",
                ".github/workflows/deploy.yml"]:
        if not (ROOT / rel).exists():
            err(f"required file missing: {rel}")

    # --- Placeholders & secrets ---
    placeholder_files = []
    for path in ROOT.rglob("*"):
        if not path.is_file() or "pages" in path.parts:
            continue
        if path.suffix not in {".js", ".html", ".md", ".toml", ".yml", ".py", ".txt", ".json"}:
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        rel = str(path.relative_to(ROOT))
        # app.js only contains the "YOUR_" detection string, not a placeholder value.
        if "YOUR_" in text and rel not in {"qa_check.py", "AGENTS.md", "README.md", "SOURCES.md", "app.js"}:
            placeholder_files.append(rel)
        for pat in SECRET_PATTERNS:
            if re.search(pat, text):
                err(f"possible secret in {rel} matching /{pat}/")
    if placeholder_files:
        msg = f"YOUR_* placeholders remain in: {', '.join(sorted(set(placeholder_files)))}"
        if args.strict:
            err(msg + " (strict mode)")
        else:
            warn(msg + " — owner setup required before monetisation goes live")

    rules = (ROOT / "data" / "rules.js").read_text(encoding="utf-8") \
        if (ROOT / "data" / "rules.js").exists() else ""
    if re.search(r"demoMode\s*:\s*true", rules):
        err("demoMode is true in data/rules.js — must ship disabled")

    for w in warnings:
        print(f"WARN: {w}")
    for e in errors:
        print(f"ERROR: {e}")
    print(f"QA {'FAILED' if errors else 'PASSED'}: {len(entries)} entries, "
          f"{eu_count} EU/UK, {len(errors)} errors, {len(warnings)} warnings"
          f"{' (strict)' if args.strict else ''}")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
