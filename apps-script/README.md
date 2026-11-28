# Live stats for the website (Google Apps Script)

The website shows **live, aggregate-only** numbers on commercial product pages:

| Shown on the site | Where it comes from |
|---|---|
| Sign-ups this week / last 30 days, 14-day trend | Tally → *Employability Courses Tally Leads Hub* sheet (date + product columns only) |
| "Last sign-up 12 minutes ago" | same (rounded down to 5 minutes, only when ≥ 3 sign-ups in 30 days) |
| Governorates reached in the last 30 days | same (governorate column, counted, never listed) |
| Next round date + "few seats left" / "round full" (no seat numbers) | *San3a Website Live Data* sheet (`rounds` tab, + optional `rounds_auto` from the dashboard) |

Nothing else leaves Google: **no names, phones, e-mails, prices, advisors, payments, seat numbers, waitlist or blacklist.**
Headline counts below 3 are suppressed, and the 14-day trend is only published when the last 7 days reach 3.

## 1. Deploy the Live API (once)

1. Go to <https://script.google.com> → **New project** → name it `San3a Website Live API`.
2. Paste [`LiveApi.gs`](LiveApi.gs). In **Project Settings** tick *Show appsscript.json* and paste [`appsscript.json`](appsscript.json).
   Still in **Project Settings → Script properties**, add `SOURCES_JSON`: the lead sheets to read, so their ids never sit in this public repo. Same shape as `CONFIG.SOURCES`, for example:
   ```json
   [{ "name": "Bootcamps (Tally jaQ1O4)", "sheetId": "<Leads Hub sheet id>", "tab": "Tally", "dateHeader": "Submitted at",
      "productHeader": "مهتم تشارك في ايه؟", "cityHeader": "المدينة او المحافظة", "groupKey": "bootcamps-all" }]
   ```
3. Run **`setup`** once and authorise. The log prints the URL of the new **San3a Website Live Data** sheet.
4. **Deploy → New deployment → Web app** · *Execute as:* **Me** · *Who has access:* **Anyone** → copy the `/exec` URL.
5. Put the URL in the website:
   - `src/data/site.js` → `liveApi: 'https://script.google.com/macros/s/…/exec'`, and
   - GitHub repo → **Settings → Secrets and variables → Actions → Variables** → `LIVE_API_URL` (used for the hourly snapshot).

Test: open the `/exec` URL in a browser — you should see JSON like:

```json
{ "ok": true, "generatedAt": "…", "totals": { "d30": 603 }, "products": { "esp32-for-beginners": { "d7": 41, "d30": 160, "lastSignupAt": "…", "governorates30": 14, "daily": [ … ], "nextRound": { "start": "2026-12-12", "status": "few" } } } }
```

## 2. Keep "next round" up to date

In the **San3a Website Live Data** sheet → `rounds` tab, one row per upcoming round:

| product_slug | round_name | start_date | end_date | capacity | enrolled | status |
|---|---|---|---|---|---|---|
| esp32-for-beginners | Round 8 | 2026-12-12 | 2027-02-20 | 20 | *(empty = automatic)* | open |

`status`: `open`, `waitlist` (or `full`) or `hidden`. `capacity` and `enrolled` stay inside Google: the API publishes only a status.
With 2 or fewer seats left (`CONFIG.FEW_SEATS`) the site shows *few seats left*; when `enrolled` reaches `capacity`, or the status is `waitlist`/`full`, it shows *Round full — join the waitlist*.

### Optional: automatic enrolled counts from the dashboard

Paste [`DashboardExport.gs`](DashboardExport.gs) into the **dashboard** project, add the script property
`LIVE_DATA_SHEET_ID`, run `installPublicRoundsTrigger()`. Every 15 minutes it copies *course, round, start, end, number of people*
into `rounds_auto` — nothing else.

## 3. Add more products or forms

Edit `CONFIG.PRODUCTS` (slug + text patterns that match the Tally answer) and the `SOURCES_JSON` script property
(e.g. the Learning Studios responses sheet with `"fixedProduct": "learning-studios"`, or the Maker Diploma sheet with `"fixedProduct": "maker-diploma"`). Re-deploy (**Manage deployments → Edit → New version**).

The site reads these keys under `products`: `esp32-for-beginners`, `iot-explorers-bootcamp`, `physical-ai-bootcamp`, `cad-digital-fabrication`,
`3d-print-to-jewelry`, `design-thinking-bootcamp`, `learning-studios`, `bootcamps-all` (youth page; every row of a source with `"groupKey": "bootcamps-all"`)
and `maker-diploma`. A key with no source simply stays hidden on the site.

`totals` counts every configured source. The home/catalog ticker is labelled *people applied to San3a Academy bootcamps* (`live_ticker` in `src/i18n/ui.js`):
change that label when you add a non-bootcamp source. When you add a source, also add its key to the `need` list in `.github/workflows/deploy.yml`.
