# AGENTS.md — FlyClaim India Autonomous Build Rules

## Objective
Build, validate and prepare `flyclaim-india` for zero-backend deployment on GitHub Pages
(`https://vaseem241.github.io/flyclaim-india/`). This repo is an independent self-help
utility. It is not affiliated with DGCA, MoCA, AirSewa or any airline, and it is not legal advice.

## Verified regulatory accuracy constraints (do not violate or invent rules)
1. **Domestic delays:** NO statutory cash compensation for pure domestic delays. Meals/refreshments
   after 2h (block time up to 2.5h), 3h (2.5–5h) or 4h (>5h); alternate flight or full refund at
   6+ hours (domestic); hotel + transfers for 24+ hour delays or 6+ hour delays on departures
   scheduled 20:00–03:00 (DGCA CAR Section 3, Series M, Part IV, Rev. 4, effective 15 Feb 2023).
2. **Cancellations (<24h notice, non-force-majeure):** compensation capped at Rs.5,000 / Rs.7,500 /
   Rs.10,000 by block time or one-way basic fare + fuel charge, whichever is lower, plus alternate
   flight or full refund. Force majeure (weather/fog/ATC/security) exempts cash compensation,
   NOT the refund/alternate-flight right.
3. **Denied boarding:** alternate within 1h = no cash; within 24h = 200% of one-way basic fare +
   fuel, cap Rs.10,000; after 24h or declined = 400%, cap Rs.20,000 (plus full refund if declined).
4. **Refunds (DGCA CAR Section 3, Series M, Part II, Rev. 3, effective 26 Mar 2026):**
   credit card 7 calendar days; cash at airline office immediate; travel agent/OTA 14 working
   days with the airline remaining responsible; statutory taxes + UDF/ADF/PSF refundable even on
   non-refundable/no-show tickets; 48-hour look-in free cancel/amend on direct bookings when
   departure is 7+ days (domestic) / 15+ days (international) away; 24-hour free same-person name
   correction on direct bookings; credit shell is the passenger's choice only; medical
   hospitalisation (passenger/family on same PNR) refund or credit-shell option.
5. **Escalation ladder:** airline customer care -> nodal officer -> appellate authority ->
   AirSewa (airsewa.gov.in) / DGCA / National Consumer Helpline 1915 -> e-Jagriti
   (e-jagriti.gov.in, Rs.0 court fee where amount paid is up to Rs.5 lakh).
6. **Contacts:** never invent airline emails or officer names. Link the airline's official
   contact/grievance page unless an email is verified on an official page (see SOURCES.md).
7. **EU/UK 261:** up to EUR600 (EU261) or GBP520 (UK261) only where eligible. Every EU/UK page must carry the
   direction/carrier caveat: departing EU/UK = any carrier covered; arriving EU/UK = only
   EU/UK carriers; India->EU/UK on an Indian carrier is generally NOT covered; EU/UK->India is
   generally covered. Set `"is_eu_uk": true` only on EU/UK routes.
8. **Monetisation claims:** do not state AirHelp commission rates, Razorpay fee offers or
   earnings as verified unless checked on official pages; otherwise mark "verify at signup".

## Build & verification loop (run after every edit)
1. `python3 build_seo.py`
2. `python3 qa_check.py` (must exit 0; `--strict` only after the owner replaces all `YOUR_*`
   placeholders in `data/rules.js`)
3. Check `git status`; never stage secrets, API keys or `.env` files.
4. Demo unlock must stay OFF in production defaults. Payment/affiliate buttons must not render
   as live links while their config values still contain `YOUR_*` placeholders.
