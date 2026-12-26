// FlyClaim rule engine + letter generator. XSS-safe: all user input is
// escaped before insertion via innerHTML; letter text uses textContent/value.
(function () {
  "use strict";
  var DATA = (typeof window !== "undefined" && window.FLYCLAIM_DATA) ||
             (typeof globalThis !== "undefined" && globalThis.FLYCLAIM_DATA);
  if (!DATA) { return; }
  var airlines = DATA.airlines, gov = DATA.govEscalation,
      citations = DATA.citations, config = DATA.config;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function isConfigured(url) { return !!url && url.indexOf("YOUR_") === -1; }
  function inr(n) { return "Rs." + Number(n).toLocaleString("en-IN"); }

  var MEAL_THRESHOLD = { up_to_1h: 2, "1_to_2h": 2, "2_to_2p5h": 2, "2p5_to_5h": 3, over_5h: 4 };
  var CANCEL_CAP = { up_to_1h: 5000, "1_to_2h": 7500, "2_to_2p5h": 10000, "2p5_to_5h": 10000, over_5h: 10000 };

  function addWorkingDays(dateStr, numDays) {
    if (!dateStr) { return null; }
    var d = new Date(dateStr + "T09:00:00"), added = 0;
    while (added < numDays) {
      d.setDate(d.getDate() + 1);
      if (d.getDay() !== 0 && d.getDay() !== 6) { added++; }
    }
    return d;
  }
  function formatDate(d) {
    return d ? d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "[select date]";
  }

  // Pure rule engine (also unit-tested under Node via module.exports below).
  function computeRights(input) {
    var bullets = [], bannerTitle = "Rights assessment", bannerValue = "",
        isWarn = false, legalClause = citations.disruptions, askDemand = "",
        deadline = null, deadlineLabel = "";
    var fare = Number(input.basicFare) || 0;

    if (input.issueType === "delay") {
      var h = Number(input.delayHours) || 0;
      var mealAt = MEAL_THRESHOLD[input.blockTime] || 2;
      var hotel = h >= 24 || (input.overnight === "yes" && h >= 6);
      bullets.push(h >= mealAt
        ? "<strong>Free meals &amp; refreshments:</strong> your " + esc(h) + "-hour delay meets the " + mealAt + "-hour threshold for this block time."
        : "<strong>Meal threshold:</strong> free meals apply once the delay reaches " + mealAt + " hours for this block time.");
      if (input.flightType === "domestic" && h >= 6) {
        bullets.push("<strong>Alternate flight or full refund:</strong> domestic delays of 6+ hours give you this choice under DGCA CAR Part IV.");
      }
      if (hotel) {
        bullets.push("<strong>Free hotel + airport transfers:</strong> applies for delays of 24+ hours, or 6+ hours when the scheduled departure is between 20:00 and 03:00.");
      }
      bullets.push("<strong>No cash compensation for a pure domestic delay</strong> under DGCA rules — the entitlement is care (meals/hotel) plus refund or rebooking at 6+ hours.");
      bannerTitle = h >= mealAt ? "Eligible for mandatory facilities" : "Below the facility threshold for now";
      bannerValue = hotel ? "Free hotel + meals + refund/alternate option"
        : h >= 6 && input.flightType === "domestic" ? "Free meals + alternate flight / full refund"
        : h >= mealAt ? "Free meals & refreshments"
        : "Meals start at " + mealAt + " hours of delay";
      isWarn = h < mealAt;
      askDemand = h >= 6
        ? "reimbursement of reasonable meal/hotel expenses, or a full ticket refund to the original payment method"
        : "the mandatory meals/refreshments (or reimbursement of reasonable meal receipts)";
    }

    if (input.issueType === "cancellation") {
      if (input.forceMajeure === "yes") {
        bannerTitle = "Extraordinary circumstance (force majeure)";
        bannerValue = "Full refund or alternate flight — no cash compensation";
        isWarn = true;
        bullets.push("Weather, fog, ATC or security events generally exempt the airline from cash compensation, but <strong>not</strong> from offering a full refund or an alternate flight.");
        bullets.push("A credit shell cannot be imposed by default; it is the passenger's choice only (DGCA Part II Rev. 3).");
        askDemand = "a full monetary refund to the original payment method (or an alternate flight) plus written confirmation of the extraordinary circumstance";
      } else if (input.cancelNotice === "lt24h") {
        var cap = CANCEL_CAP[input.blockTime] || 10000;
        var est = fare > 0 ? Math.min(cap, fare) : cap;
        bannerTitle = "Likely eligible on the details entered: cash compensation + refund/alternate — airline must confirm facts";
        bannerValue = fare > 0 ? "Up to " + inr(est) + " plus refund/alternate"
                               : "Up to " + inr(cap) + " (or one-way basic fare + fuel, whichever is lower)";
        bullets.push("<strong>Cancellation compensation:</strong> the lower of " + inr(cap) + " or your one-way basic fare + fuel charge, because notice was under 24 hours and no force majeure applies.");
        bullets.push("<strong>Plus</strong> an alternate flight or a full refund to the original payment method.");
        if (input.forceMajeure === "unsure") {
          bullets.push("If the airline claims force majeure, ask for written proof of the cancellation cause.");
        }
        askDemand = "a full ticket refund / alternate flight plus statutory cancellation compensation of " + inr(est) + " under DGCA CAR Part IV";
      } else {
        bannerTitle = input.cancelNotice === "24h_2w" ? "24 hours to 2 weeks' notice" : "Over 2 weeks' notice";
        bannerValue = "Full refund or alternate flight";
        bullets.push("No statutory cash compensation applies when the airline gave 24+ hours' notice; claim a full refund or an acceptable alternate flight.");
        askDemand = "a full refund to the original payment method or an acceptable alternate flight without deduction";
      }
    }

    if (input.issueType === "denied_boarding") {
      if (input.altFlightWait === "within1h") {
        bannerTitle = "Alternate flight within 1 hour";
        bannerValue = "Alternate flight only — no cash compensation";
        isWarn = true;
        bullets.push("DGCA cash compensation does not apply when the alternate flight departs within 1 hour of the original.");
        askDemand = "written confirmation of the denied-boarding reason and the alternate booking";
      } else if (input.altFlightWait === "within24h") {
        var est24 = fare > 0 ? Math.min(10000, fare * 2) : 10000;
        bannerTitle = "Possible 200% denied-boarding compensation (cap Rs.10,000) — airline must confirm facts";
        bannerValue = "Up to " + inr(est24) + " (cap Rs.10,000) plus alternate flight";
        bullets.push("Involuntary denied boarding with an alternate within 24 hours: <strong>200% of one-way basic fare + fuel, capped at Rs.10,000</strong>.");
        askDemand = "denied-boarding compensation of " + inr(est24) + " plus the alternate flight";
      } else {
        var estAfter = fare > 0 ? Math.min(20000, fare * 4) : 20000;
        bannerTitle = "Possible 400% denied-boarding compensation (cap Rs.20,000) — airline must confirm facts";
        bannerValue = "Up to " + inr(estAfter) + " (cap Rs.20,000)";
        bullets.push("Alternate flight after 24 hours, or you declined it: <strong>400% of one-way basic fare + fuel, capped at Rs.20,000</strong>, plus a full refund if you declined.");
        askDemand = "denied-boarding compensation of " + inr(estAfter) + " plus a full ticket refund";
      }
    }

    if (input.issueType === "late_refund") {
      legalClause = citations.refunds;
      if (input.bookingChannel === "card_direct") {
        var dl = input.cancelDate ? new Date(input.cancelDate + "T09:00:00") : null;
        if (dl) { dl.setDate(dl.getDate() + 7); deadline = dl; deadlineLabel = "7-day card refund deadline (" + (input.pnr || "flight") + ")"; }
        bannerValue = "7 calendar days (by " + formatDate(dl) + ")";
        bullets.push("<strong>Credit-card refunds</strong> must be completed within <strong>7 calendar days</strong> of cancellation (by " + formatDate(dl) + ").");
      } else if (input.bookingChannel === "agent_ota") {
        var dlOta = addWorkingDays(input.cancelDate, 14);
        if (dlOta) { deadline = dlOta; deadlineLabel = "14-working-day OTA refund deadline (" + (input.pnr || "flight") + ")"; }
        bannerValue = "14 working days (by " + formatDate(dlOta) + ")";
        bullets.push("<strong>Agent/OTA bookings:</strong> refund within <strong>14 working days</strong> (by " + formatDate(dlOta) + ") and the <strong>airline remains responsible</strong> — ask the airline for the refund release date and ARN.");
      } else {
        bannerValue = "Immediate at the airline office";
        bullets.push("<strong>Cash tickets</strong> bought at an airline office must be refunded immediately at that office.");
      }
      bullets.push("Statutory taxes plus UDF/ADF/PSF are refundable even on non-refundable tickets; a credit shell is your choice only, never the default.");
      bannerTitle = "DGCA 2026 refund deadline";
      askDemand = "immediate release of the full refund (including statutory taxes and UDF/ADF/PSF) to the original payment method, with the ARN/transaction reference";
    }

    if (input.issueType === "lookin_48h") {
      legalClause = citations.refunds;
      if (input.daysBeforeDep === "eligible") {
        bannerTitle = "Eligible under the March 2026 rule";
        bannerValue = "No extra fee (48-hour look-in / 24-hour name fix)";
        bullets.push("<strong>48-hour look-in:</strong> cancel or amend within 48 hours of a direct airline-website booking with no extra charge (fare difference applies on rebooking), when departure is 7+ days away (domestic) or 15+ days (international).");
        bullets.push("<strong>24-hour name correction:</strong> no fee for fixing a same-person name error reported within 24 hours of a direct booking.");
        askDemand = "fee-free cancellation/amendment under the 48-hour look-in option, or a free name correction under the 24-hour rule";
      } else {
        bannerTitle = "Outside the 48-hour look-in window";
        bannerValue = "Standard fare rules apply";
        isWarn = true;
        bullets.push("Departures inside 7 days (domestic) or 15 days (international) from booking are excluded from the 48-hour look-in waiver.");
        bullets.push("Even on non-refundable fares, statutory taxes plus UDF/ADF/PSF remain refundable.");
        askDemand = "refund of all statutory taxes and UDF/ADF/PSF, with a clear fare-rule breakup";
      }
    }

    if (input.issueType === "medical_emergency") {
      legalClause = citations.refunds;
      bannerTitle = "Medical emergency provision (2026)";
      bannerValue = "Refund or credit-shell option on hospitalisation proof";
      bullets.push("When the passenger or a family member on the same PNR is hospitalised during the travel period, the airline may offer a refund or a credit shell on proof (DGCA Part II Rev. 3, Para 3(m)).");
      bullets.push("Attach hospital admission/discharge documents and keep the tax/UDF/ADF/PSF breakup.");
      askDemand = "consideration of a full refund (or my preferred credit shell) on medical hospitalisation grounds under DGCA CAR Part II Rev. 3, with supporting documents attached";
    }

    var showEu = input.flightType === "intl_eu_uk";
    if (showEu) {
      bullets.push("<strong>EU/UK 261 dual-check:</strong> " + esc(DATA.euCaveat));
    }
    return { bannerTitle: bannerTitle, bannerValue: bannerValue, isWarn: isWarn,
             bullets: bullets, legalClause: legalClause, askDemand: askDemand,
             showEu: showEu, deadline: deadline, deadlineLabel: deadlineLabel };
  }

  function buildLetter(stage, input, res) {
    var a = airlines[input.airline] || airlines.other;
    var name = input.paxName || "[Your full name]";
    var pnr = (input.pnr || "[PNR]").toUpperCase();
    var flt = (input.flightNum || "[Flight no.]").toUpperCase();
    var rt = input.route || "[Origin to destination]";
    var dt = input.flightDate || "[Travel date]";
    var caseRef = input.caseId || "[Previous case ID]";
    var paxEmail = input.paxEmail || "[Your email]";
    var to, subject, intro;
    if (stage === "l2") {
      to = a.name + " nodal officer" + (a.nodalEmail ? " <" + a.nodalEmail + ">" : "") + " (confirm current officer on: " + a.portal + ")";
      subject = "ESCALATION TO NODAL OFFICER: unresolved claim | Case " + caseRef + " | PNR " + pnr;
      intro = "Further to my initial complaint (Case ID: " + caseRef + ") regarding " + a.name +
        " flight " + flt + " (" + rt + ", " + dt + ", PNR: " + pnr + "), which remains unresolved, " +
        "I formally escalate this grievance to the nodal officer under DGCA provisions.";
    } else if (stage === "l3") {
      to = a.name + " appellate authority" + (a.appellateEmail ? " <" + a.appellateEmail + ">" : "") + " (confirm current officer on: " + a.portal + ")";
      subject = "APPELLATE APPEAL: unresolved DGCA grievance | Case " + caseRef + " | PNR " + pnr;
      intro = "Despite prior correspondence with customer support and the nodal officer (Case ID: " +
        caseRef + "), my grievance regarding flight " + flt + " (" + rt + ", " + dt + ", PNR: " + pnr +
        ") remains unresolved. Please treat this as my formal appeal before AirSewa and e-Jagriti escalation.";
    } else {
      to = a.name + " customer support (official page: " + a.portal + ")";
      subject = "DGCA claim — " + input.issueType.replace(/_/g, " ") + " | PNR " + pnr + " | Flight " + flt;
      intro = "I am writing regarding my booking on " + a.name + " (" + flt + ", route: " + rt +
        ", date: " + dt + ", PNR: " + pnr + ").";
    }
    var body = "Dear Sir/Madam,\n\n" + intro + "\n\n" +
      "Grievance summary:\n- Passenger name: " + name + "\n- PNR / booking reference: " + pnr +
      "\n- Flight & route: " + flt + " (" + rt + ") on " + dt +
      "\n- Applicable regulation: " + res.legalClause + "\n\n" +
      "Relief requested:\nUnder the above DGCA Civil Aviation Requirements, I formally request " +
      res.askDemand + ".\n\n" +
      "Please acknowledge with a case ID and resolve at the earliest; where DGCA prescribes a " +
      "refund timeline, please meet it and share the ARN/transaction reference. Failing resolution, I will escalate " +
      "to AirSewa (airsewa.gov.in), DGCA (feedback-dgca@gov.in), the National Consumer Helpline " +
      "(1915) and e-Jagriti (e-jagriti.gov.in).\n\n" +
      "Attachments: e-ticket, boarding pass, delay/cancellation notice, receipts (if applicable).\n\n" +
      "Sincerely,\n" + name + "\nEmail: " + paxEmail;
    return { to: to, subject: subject, body: body };
  }

  // Node test hook (no DOM in tests).
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { computeRights: computeRights, buildLetter: buildLetter, esc: esc, isConfigured: isConfigured };
    return;
  }
  if (typeof document === "undefined") { return; }

  var $ = function (id) { return document.getElementById(id); };
  var airlineSel = $("airline"), issueSel = $("issueType"), form = $("claimForm");
  var lastResult = null, currentStage = "l1";

  Object.keys(airlines).forEach(function (key) {
    var opt = document.createElement("option");
    opt.value = key; opt.textContent = airlines[key].name;
    airlineSel.appendChild(opt);
  });

  // Monetisation: only render live links when the owner has replaced placeholders.
  if (isConfigured(config.airhelpAffiliateUrl)) {
    var euLink = $("euAffiliateLink");
    euLink.href = config.airhelpAffiliateUrl; euLink.classList.remove("hidden");
  }
  if (isConfigured(config.insuranceAffiliateUrl)) {
    $("insuranceAffiliateLink").href = config.insuranceAffiliateUrl;
    $("partnerStrip").classList.remove("hidden");
  }
  var paidLive = isConfigured(config.razorpayPaymentUrl) && isConfigured(config.unlockApiUrl);
  if (paidLive) {
    var rb = $("razorpayBtn");
    rb.href = config.razorpayPaymentUrl; rb.classList.remove("hidden");
    $("proNotLive").classList.add("hidden");
    $("unlockRow").classList.remove("hidden");
  }

  // SEO guide directory generated by build_seo.py.
  fetch("data/pages_manifest.json")
    .then(function (r) { return r.ok ? r.json() : []; })
    .then(function (list) {
      if (!Array.isArray(list) || !list.length) { return; }
      $("guideLinks").innerHTML = list.slice(0, 18).map(function (item) {
        return '<a href="pages/' + encodeURIComponent(item.slug) + '.html">' + esc(item.title) + "</a>";
      }).join("");
    })
    .catch(function () { /* guides are progressive enhancement */ });

  function syncFields() {
    var v = issueSel.value;
    $("delayFields").classList.toggle("hidden", v !== "delay");
    $("cancelFields").classList.toggle("hidden", v !== "cancellation");
    $("deniedFields").classList.toggle("hidden", v !== "denied_boarding");
    $("refundFields").classList.toggle("hidden", v !== "late_refund");
    $("lookinFields").classList.toggle("hidden", v !== "lookin_48h");
    $("medicalFields").classList.toggle("hidden", v !== "medical_emergency");
  }
  issueSel.addEventListener("change", syncFields);
  syncFields();

  function renderLetter() {
    if (!lastResult) { return; }
    var letter = buildLetter(currentStage, lastResult.input, lastResult.res);
    $("emailTo").textContent = letter.to;
    $("emailSubject").textContent = letter.subject;
    $("emailBody").value = "Subject: " + letter.subject + "\n\n" + letter.body;
  }
  document.querySelectorAll(".pill").forEach(function (btn) {
    btn.addEventListener("click", function () {
      document.querySelectorAll(".pill").forEach(function (b) { b.classList.remove("active"); });
      btn.classList.add("active");
      currentStage = btn.getAttribute("data-stage");
      renderLetter();
    });
  });

  function download(filename, text, type) {
    var blob = new Blob([text], { type: type || "text/plain;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var input = {
      flightType: $("flightType").value, airline: airlineSel.value,
      issueType: issueSel.value, blockTime: $("blockTime").value,
      delayHours: $("delayHours").value, overnight: $("overnight").value,
      cancelNotice: $("cancelNotice").value, forceMajeure: $("forceMajeure").value,
      altFlightWait: $("altFlightWait").value, bookingChannel: $("bookingChannel").value,
      cancelDate: $("cancelDate").value, daysBeforeDep: $("daysBeforeDep").value,
      paxName: $("paxName").value.trim(), pnr: $("pnr").value.trim(),
      flightNum: $("flightNum").value.trim(), route: $("route").value.trim(),
      flightDate: $("flightDate").value, basicFare: $("basicFare").value,
      caseId: $("caseId").value.trim(), paxEmail: $("paxEmail").value.trim()
    };
    var res = computeRights(input);
    lastResult = { input: input, res: res };
    if (window.flyclaimTrack) { window.flyclaimTrack("checker_submit", { issue_type: input.issueType, airline: input.airline, route_type: input.flightType }); }

    $("emptyState").classList.add("hidden");
    $("resultContent").classList.remove("hidden");
    var banner = $("statusBanner");
    banner.classList.toggle("warn", !!res.isWarn);
    $("statusTitle").textContent = res.bannerTitle;
    $("statusValue").textContent = res.bannerValue;
    $("entitlementDetails").innerHTML =
      "<ul>" + res.bullets.map(function (b) { return "<li>" + b + "</li>"; }).join("") + "</ul>" +
      "<p class='fine-print'>Based only on the details you entered. The airline may dispute cause, notice or fare breakup; keep evidence.</p>" +
      "<p class='fine-print'>Rule reference: " + esc(res.legalClause) + "</p>";
    $("icsWrap").classList.toggle("hidden", !res.deadline);
    $("euBox").classList.toggle("hidden", !res.showEu);
    if (res.showEu) { $("euCaveatText").textContent = DATA.euCaveat; }

    var a = airlines[input.airline] || airlines.other;
    var contacts = [
      { label: "Step 1 — " + a.name + " customer care", url: a.portal },
      { label: "Step 2 — Nodal officer" + (a.nodalEmail ? ": " + a.nodalEmail : ""), url: a.portal },
      { label: "Step 3 — Appellate authority" + (a.appellateEmail ? ": " + a.appellateEmail : ""), url: a.portal },
      { label: "Step 4 — " + gov.airsewa.name, url: gov.airsewa.url },
      { label: "Step 4 — " + gov.dgca.name, url: gov.dgca.url },
      { label: "Step 4 — " + gov.nch.name, url: gov.nch.url },
      { label: "Step 5 — " + gov.ejagriti.name, url: gov.ejagriti.url }
    ];
    $("contactsList").innerHTML = contacts.map(function (c) {
      return '<div class="contact-item"><strong>' + esc(c.label) + '</strong>' +
        '<a href="' + esc(c.url) + '" target="_blank" rel="noopener">' + esc(c.url) + "</a></div>";
    }).join("");

    currentStage = "l1";
    document.querySelectorAll(".pill").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-stage") === "l1");
    });
    renderLetter();
    $("resultSection").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  $("downloadIcsBtn").addEventListener("click", function () {
    if (!lastResult || !lastResult.res.deadline) { return; }
    var d = lastResult.res.deadline;
    function stamp(x) {
      return x.getUTCFullYear() + String(x.getUTCMonth() + 1).padStart(2, "0") +
        String(x.getUTCDate()).padStart(2, "0") + "T" +
        String(x.getUTCHours()).padStart(2, "0") + String(x.getUTCMinutes()).padStart(2, "0") + "00Z";
    }
    var end = new Date(d.getTime() + 60 * 60 * 1000);
    var ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//FlyClaim//Refund Deadline//EN",
      "BEGIN:VEVENT", "UID:" + Date.now() + "@flyclaim-india",
      "DTSTAMP:" + stamp(new Date()), "DTSTART:" + stamp(d), "DTEND:" + stamp(end),
      "SUMMARY:FlyClaim — " + lastResult.res.deadlineLabel,
      "DESCRIPTION:DGCA refund deadline reached. If unpaid, escalate: nodal officer, appellate authority, AirSewa (airsewa.gov.in), e-Jagriti (e-jagriti.gov.in).",
      "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    if (window.flyclaimTrack) { window.flyclaimTrack("deadline_ics_download"); }
    download("flyclaim-refund-deadline.ics", ics, "text/calendar;charset=utf-8");
  });

  $("copyEmailBtn").addEventListener("click", function () {
    if (window.flyclaimTrack) { window.flyclaimTrack("letter_copy", { stage: currentStage }); }
    var text = $("emailBody").value;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        $("copyEmailBtn").textContent = "Copied";
        setTimeout(function () { $("copyEmailBtn").textContent = "Copy letter"; }, 2000);
      });
    } else { $("emailBody").select(); document.execCommand("copy"); }
  });
  $("downloadLetterBtn").addEventListener("click", function () {
    if (window.flyclaimTrack) { window.flyclaimTrack("letter_download", { stage: currentStage }); }
    download("flyclaim-letter.txt", $("emailBody").value);
  });
  $("printLetterBtn").addEventListener("click", function () { if (window.flyclaimTrack) { window.flyclaimTrack("letter_print", { stage: currentStage }); } window.print(); });

  $("unlockBtn").addEventListener("click", function () {
    var code = $("unlockCode").value.trim().toUpperCase();
    var msg = $("unlockMsg");
    if (!paidLive) { msg.textContent = "Paid packet is not live yet."; return; }
    if (config.demoMode && config.demoPreviewCode && code === config.demoPreviewCode) {
      msg.textContent = "Demo preview unlocked (local development only).";
      return;
    }
    if (!code) { msg.textContent = "Enter the unlock code from your payment confirmation."; return; }
    msg.textContent = "Verifying code...";
    fetch(config.unlockApiUrl.replace(/\/$/, "") + "/verify", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: code })
    }).then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (data) {
        msg.textContent = data && data.ok
          ? "Unlocked. Your full packet download will begin."
          : "That code is invalid or already used. Check the payment email or contact support.";
        if (data && data.ok && lastResult) {
          var stages = ["l1", "l2", "l3"].map(function (s) {
            var l = buildLetter(s, lastResult.input, lastResult.res);
            return "==== " + s.toUpperCase() + " ====\nTo: " + l.to + "\nSubject: " + l.subject + "\n\n" + l.body;
          }).join("\n\n");
          download("flyclaim-escalation-packet.txt",
            stages + "\n\nEvidence checklist: e-ticket, boarding pass, delay/cancellation notice, " +
            "meal/hotel receipts, refund emails, case IDs, ARN if any.\n" +
            "Next steps if unresolved: AirSewa (airsewa.gov.in), NCH 1915, e-Jagriti (e-jagriti.gov.in).");
        }
      })
      .catch(function () { msg.textContent = "Could not reach the verification service. Try again shortly."; });
  });
})();
