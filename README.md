# EcoTrack — Smart Energy Intelligence & Savings Platform

EcoTrack is a zero-build, responsive SaaS web application built for **Indian households**, **students in rented rooms or hostels**, and **small residential communities**. It turns appliance wattages and daily/monthly electricity logs into transparent bill estimates (₹), spike analytics, interactive savings simulations, multilingual navigation (`EN | हिंदी | मराठी`), and print-ready monthly reports.

- **Live Deployment (Vercel):** `https://<your-vercel-deployment>.vercel.app` *(replace with your active Vercel URL after deploying)*
- **Transparency Notice:** Pre-loaded figures are clearly marked with a **Sample Demo Data** badge for demonstration purposes. EcoTrack uses manual entry and appliance-formula calculations—it does **not** connect to real-time IoT or smart-meter hardware. Estimated bills are educational only and do not replace official DISCOM bills.

---

## Tech Stack (Zero-Build / No Node.js Required)

- **Markup & Styling:** Pure **HTML5** + **Tailwind CSS (CDN)**
- **Application Logic:** Modular **Vanilla JavaScript** (`js/awsConfig.js`, `js/data.js`, `js/storageService.js`, `js/charts.js`, `js/app.js`)
- **Visualizations & Icons:** **Chart.js (CDN)** + **Lucide Icons (CDN)**
- **Localization:** Lightweight client-side dictionary supporting **English (`EN`)**, **Hindi (`हिंदी`)**, and **Marathi (`मराठी`)**, persisted in `localStorage`

Open `index.html` directly in any modern browser—no build step, bundler, or Node.js runtime is required.

---

## 7 Working Modules

1. **Dashboard** — Monthly consumption (kWh), estimated slab bill (₹), average daily usage (kWh/day), month-over-month change (%), interactive Current vs. Previous Month Bar/Line Chart.js comparison, calculation basis filter (`All Tracked` / `Appliances` / `Usage Logs`), and Top Energy-Saving Insights.
2. **Usage Tracker** — Tabbed form to add/edit Indian household appliances (with live `(Watts × Hours × Qty) / 1000` preview and presets) or log daily/monthly kWh readings, plus a searchable/filterable history table that recalculates the Dashboard immediately.
3. **Bill Estimator** — Indian Telescopic Slab mode (editable `0–100`, `101–300`, `301–500`, `500+` unit slabs, state reference presets, fixed charge, and electricity duty %) and Custom Flat Rate mode, with one-click loading of tracked usage and an itemized ₹ breakdown.
4. **Energy Analytics** — Daily, Weekly, and Monthly consumption trend charts, appliance-wise Doughnut/Bar energy share charts, peak consumption period highlights, and unusual usage detection (>25% above rolling daily average).
5. **What-If Simulator** — Interactive sliders to adjust daily AC hours and standby/load trim percentages and immediately preview projected kWh, ₹/month savings, and estimated CO₂ reduction (`0.82 kg CO₂/kWh` India grid factor).
6. **Smart Recommendations** — Actionable energy-saving tips tailored for Indian appliances (AC thermostat tuning, geyser timer scheduling, phantom load reduction) with estimated monthly ₹ impact.
7. **Monthly Reports** — Live monthly summary card showing total kWh, estimated ₹ bill, and >25% daily spike threshold with one-click **Print / Save PDF** support.

---

## Honest Architecture & Cloud Readiness

Currently, **Browser `localStorage` is active** for all persistence (energy entries, appliances, bill estimator settings, language selection, and demo/preview auth session).

The data and configuration layers are intentionally decoupled so the app can connect to a serverless AWS backend without rewriting UI logic:

| Layer | Current Active Implementation | Cloud-Ready Integration Hooks |
| --- | --- | --- |
| **Config & Auth** | `js/awsConfig.js` (`AuthService` Demo Mode & Cognito Preview stub) | **AWS Cognito** User Pool & Identity Pool (`ap-south-1` Mumbai) |
| **API & Persistence** | `js/storageService.js` (`localStorage` keys `ecotrack_energy_data_v1`, `ecotrack_bill_config_v1`) | **Amazon API Gateway + AWS Lambda** REST endpoints (`/v1/appliances`, `/v1/usage-logs`) |
| **Database Schema** | Client-side JSON collections (`appliances`, `usageLogs`) | **Amazon DynamoDB** (`EcoTrack_Appliances`, `EcoTrack_UsageLogs`, `EcoTrack_UserProfiles` in `ap-south-1`) |
| **Static Hosting** | Opens directly via `index.html` or static host | **Vercel** static deployment / Amazon S3 + CloudFront |
