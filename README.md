# FlyClaim India

Independent, free self-help utility for Indian air passengers: DGCA delay / cancellation /
denied-boarding / refund checker, escalation-letter generator, refund-deadline calendar
reminder, EU/UK 261 routing with the direction/carrier caveat, and 80 SEO guide pages.
Static site, zero backend; the checker runs entirely in the browser and never uploads a PNR.

Live URL (after owner enables Pages): https://vaseem241.github.io/flyclaim-india/

## Repository layout
- `index.html`, `styles.css`, `app.js`, `data/rules.js` — checker, letter generator, .ics
  deadline reminder, EU/UK box. Monetisation buttons render only after the owner replaces
  the `YOUR_*` placeholders in `data/rules.js`; demo mode ships OFF.
- `data/seo_matrix.json` — exactly 80 guide entries (schema enforced by `qa_check.py`).
- `build_seo.py` — generates `pages/*.html`, `sitemap.xml`, `data/pages_manifest.json`.
- `qa_check.py` — schema/length/canonical/sitemap/robots/secret/placeholder validation.
- `privacy.html`, `404.html`, `robots.txt` — disclosure page, fallback, crawler pointer.
- `worker/` — Cloudflare Worker: Razorpay webhook HMAC verification, single-use unlock
  codes in KV, `/verify` endpoint. Secrets come from the environment, never the repo.
- `.github/workflows/deploy.yml` — build + QA + GitHub Pages deploy (official actions).
- `LAUNCH_PACK.md` — X replies, Reels/Shorts scripts, Reddit drafts, Search Console QA list.
- `SOURCES.md` — official sources checked, and what could not be verified.
- `AGENTS.md` — accuracy and build guardrails for future edits.

## Local build & QA
```bash
python3 build_seo.py
python3 qa_check.py            # must exit 0; placeholders are warnings
python3 qa_check.py --strict   # use after replacing all YOUR_* placeholders
python3 -m http.server 8000    # preview at http://localhost:8000
```

## Owner-only account steps — NOT done yet
These need the owner's login/KYC and were deliberately not performed by the build:
1. **GitHub Pages:** create/push the repo, then Settings -> Pages -> Source: GitHub Actions.
   The workflow in `.github/workflows/deploy.yml` builds, QA-checks and deploys on push to `main`.
2. **Razorpay:** create the account/KYC and a Rs.99 Payment Link; paste it into
   `data/rules.js` (`razorpayPaymentUrl`). Create the Cloudflare Worker + KV namespace
   (`worker/wrangler.toml`), set `RAZORPAY_WEBHOOK_SECRET` and `ADMIN_TOKEN` via
   `wrangler secret put`, point the Razorpay webhook at `https://<worker>/webhook`, and set
   `unlockApiUrl` in `data/rules.js`. Decide how buyers receive their unlock code (email
   provider or success-page flow using `GET /code` with the admin token).
3. **AirHelp affiliate:** apply to the AirHelp affiliate programme; only after approval paste
   the tracking URL into `airhelpAffiliateUrl`. Commission rates/cookie terms: **verify at
   signup** — they are not stated as verified anywhere in this repo.
4. **Search Console / Bing:** verify the property and submit
   `https://vaseem241.github.io/flyclaim-india/sitemap.xml` (see LAUNCH_PACK.md checklist).
5. Replace the insurance affiliate placeholder or leave it; the partner strip stays hidden
   while the placeholder remains. Add an owner contact to `privacy.html` before charging
   money or running ads. Razorpay pricing/fees: **verify at signup**.

## Accuracy policy
Rules follow DGCA CAR Section 3, Series M, Part IV (Rev. 4, eff. 15 Feb 2023) and Part II
(Rev. 3, eff. 26 Mar 2026); see `AGENTS.md` and `SOURCES.md`. Airline officer names/emails
are never printed unless verified on an official page — the site links official
contact/grievance pages instead. This is general information, not legal advice.
