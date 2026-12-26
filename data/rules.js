// FlyClaim India — verified rule citations, escalation links and site config.
// Contacts policy: nodal/appellate emails below were verified on official airline
// grievance pages on 25 Dec 2026 (see SOURCES.md). Officer names are not printed;
// re-verify emails on the official page before relying on them.
(function (global) {
  "use strict";
  var DATA = {
    config: {
      siteName: "FlyClaim India",
      baseUrl: "https://vaseem241.github.io/flyclaim-india",
      // OWNER SETUP REQUIRED: replace these placeholders after creating the accounts.
      // While a value contains "YOUR_", app.js hides that monetisation button/link.
      airhelpAffiliateUrl: "https://www.airhelp.com/?aff=YOUR_AIRHELP_ID",
      insuranceAffiliateUrl: "https://YOUR_INSURANCE_AFFILIATE_LINK",
      razorpayPaymentUrl: "https://rzp.io/l/YOUR_RAZORPAY_PAYMENT_LINK",
      unlockApiUrl: "https://YOUR_WORKER_SUBDOMAIN.workers.dev",
      // WARNING: demoMode must remain false in production. It exists only for local
      // development previews; enabling it lets anyone preview the paid packet free.
      demoMode: false,
      demoPreviewCode: ""
    },
    airlines: {
      indigo: { name: "IndiGo (6E)", portal: "https://www.goindigo.in/contact-us.html", nodalEmail: "nodalofficer@goindigo.in", appellateEmail: "appellateauthority@goindigo.in" },
      airindia: { name: "Air India (AI)", portal: "https://www.airindia.com/in/en/passenger-rights.html", nodalEmail: "nodalofficer@airindia.com", appellateEmail: "appellateauthority@airindia.com" },
      aix: { name: "Air India Express (IX)", portal: "https://www.airindiaexpress.com/support/faqs/booking", nodalEmail: "nodal@airindiaexpress.com", appellateEmail: "appellate@airindiaexpress.com" },
      akasa: { name: "Akasa Air (QP)", portal: "https://www.akasaair.com/customer-support/grievance-redressal-process", nodalEmail: "nodalofficer@akasaair.com", appellateEmail: "appellateauthority@akasaair.com" },
      spicejet: { name: "SpiceJet (SG)", portal: "https://corporate.spicejet.com/ContactUs.aspx", nodalEmail: "nodalofficer@spicejet.com", appellateEmail: "appellateauthority@spicejet.com" },
      starair: { name: "Star Air (S5)", portal: "https://starair.in/Home/Appellate", nodalEmail: "nodalofficer@starair.in", appellateEmail: "appellateauthority@starair.in" },
      other: { name: "Other airline operating to/from India", portal: "https://airsewa.gov.in" }
    },
    govEscalation: {
      airsewa: { name: "AirSewa portal (MoCA)", url: "https://airsewa.gov.in" },
      dgca: { name: "DGCA (feedback-dgca@gov.in)", url: "https://www.dgca.gov.in/" },
      nch: { name: "National Consumer Helpline 1915", url: "https://consumerhelpline.gov.in" },
      ejagriti: { name: "e-Jagriti consumer commission (Rs.0 fee where amount paid is up to Rs.5 lakh)", url: "https://e-jagriti.gov.in" }
    },
    citations: {
      disruptions: "DGCA CAR Section 3, Series M, Part IV (Rev. 4, effective 15 Feb 2023)",
      refunds: "DGCA CAR Section 3, Series M, Part II (Rev. 3, effective 26 Mar 2026)"
    },
    euCaveat: "EU/UK 261 direction rule: flights departing the EU/UK are covered on any carrier; " +
      "flights arriving in the EU/UK are covered only on EU/UK carriers. India to EU/UK on an " +
      "Indian carrier is generally NOT covered; EU/UK to India is generally covered. " +
      "Compensation up to EUR600 (EU261) or GBP520 (UK261) applies only where eligible (distance, delay at final " +
      "destination, notice and extraordinary circumstances all matter)."
  };
  global.FLYCLAIM_DATA = DATA;
  if (typeof module !== "undefined" && module.exports) { module.exports = DATA; }
})(typeof window !== "undefined" ? window : globalThis);
