# San3a Academy website · صنعة أكاديمي

> **The site moved (13 Dec 2026).** It is now live at **https://san3aacademy.com**, built and published with
> GitHub Pages from [san3atech/san3a-academy-website](https://github.com/san3atech/san3a-academy-website):
> every push to that repository's `main` builds, checks and publishes it (a Cloudflare Workers copy at
> san3a-academy-website.san3atech.workers.dev is built from the same branch and points search engines to
> san3aacademy.com). This repository's GitHub Pages address only forwards visitors there (`moved/`, published
> by `.github/workflows/deploy.yml`); make site changes in the San3a Tech repository. The rest of this README
> describes the setup as it was here, which still applies to the code.

The public website of **San3a Academy**: a multi-page, bilingual (English default, Arabic under `/ar/`) site in the direction of Udacity (program catalog, rich program pages, audience "schools", partners/enterprise, blog), built on the **San3a Academy Brand Manual v1.2**.

It is built and hosted **in the cloud**. Every push to `main` triggers GitHub Actions, which builds the site and publishes it to GitHub Pages. Nothing has to be built on anyone's computer.

| | |
|---|---|
| Stack | [Astro 5](https://astro.build) static site · plain CSS design tokens · no client framework |
| Hosting | GitHub Pages via `.github/workflows/deploy.yml` (on push + hourly) |
| Editing | [Pages CMS](https://pagescms.org) (`.pages.yml`) or the GitHub web editor |
| Applications | Tally forms, embedded on every program page (UTM & `fbclid` forwarded automatically) |
| Live stats | Google Apps Script "Live API" (aggregate counts only) + hourly snapshot (`public/live/snapshot.json`) |

---

## 1. One-time setup (≈ 5 minutes)

1. **Make the repository public:** Settings → General → Danger Zone → *Change visibility*. GitHub Pages on the free plan needs this.
2. **Turn on Pages:** Settings → Pages → *Build and deployment* → Source: **GitHub Actions**.
3. Re-run the workflow: Actions → *Build & deploy (GitHub Pages)* → *Run workflow*.
   The site goes live at `https://meligyy.github.io/san3a-academy-website/`.
4. **Custom domain** (when ready): follow the runbook in [§9 Domain cutover](#9-domain-cutover-san3aacademycom). Setting the domain does not rebuild the site, so the workflow must be run by hand right after it.

If a build fails, the workflow writes its log to the **`ci-logs`** branch (`build.log`).
After the build, CI runs `npm run check:links` and `npm run check:seo`. A broken internal link, a page missing from `sitemap.xml`, a canonical or hreflang that doesn't point at the page itself, or JSON-LD that doesn't parse stops the deploy, and the live site stays as it was. Long titles and descriptions only print warnings.

## 2. Editing content (no code)

Open **<https://app.pagescms.org>**, sign in with GitHub and choose this repository. You can edit:

- **Programs:** one file per program (`src/content/programs/*.json`), with English and Arabic side by side: card text, key facts, syllabus modules, projects, FAQs, fees, the Tally form and the pre-selected product.
- **Blog (English / Arabic):** Markdown articles with SEO fields (`src/content/blog/{en,ar}/*.md`). Covers are 1600×900 in `public/images/blog/`.
- **News & events, Alumni stories, Home, Kids/Youth/Educators, About, Impact, Partners** pages.

Every save is a commit. The site rebuilds and goes live in about 1–2 minutes.

**To add a program:** duplicate a program file and change the `slug`, `audience`, `type`, `status`, texts and Tally form. It then appears in the catalog, the mega-menu, its audience page, the footer and the sitemap automatically.

## 3. Applications (Tally)

Program pages embed their Tally form (`site.js → tally`):

| Key | Form |
|---|---|
| `bootcamps` | `jaQ1O4` Employability & Upskilling Bootcamps (ESP32, IoT, Physical AI, CAD, Jewelry) |
| `makerDiploma` | `obyQ8e` Maker Diploma application |
| `girlsMake` | `VL2xLJ` Girls Make scholarship application |
| `eduMakers` | `7XqaE2` EduMakers application (teachers) |
| `studios` | `WObLzk` Learning Studios (parents) |

The embed forwards the page's query string to the form's hidden fields (`utm_*`, `fbclid`, `originPage`). Each program can pre-select its product through `tally.product`. For this to work, the form's product question must use the `product` hidden field as its default answer.

## 4. Live stats (aggregate only)

Commercial product pages show a **LIVE** strip with these figures:
- sign-ups this week / in the last 30 days
- a 14-day trend
- time of the last sign-up
- governorates reached
- next round, with "few seats left" or "round full" (never seat numbers)

The **catalog cards** show a live badge, and the **home page** shows a live ticker.

**Quickest way (no Google setup):** create a Tally API key (Tally → Settings → API keys) and save it as the repository secret **`TALLY_API_KEY`** (GitHub → Settings → Secrets and variables → Actions). The hourly job then runs `scripts/live-tally.mjs`, which reads only the timestamps of completed submissions and writes the counts into the build. Windows are whole calendar days in Cairo time (7 and 30 days ending today), so the numbers match Tally's own dashboard. Nothing is committed, and no names, phones, e-mails or answers are stored or printed.

The fuller option (next-round dates, seat status, governorates) is the Apps Script Live API. Setup is in [`apps-script/README.md`](apps-script/README.md). In short: deploy `apps-script/LiveApi.gs` as a public web app, then put its URL in `src/data/site.js → liveApi` and in the repository variable **`LIVE_API_URL`**, which the hourly snapshot uses. The API never returns names, phones, e-mails or prices, and it suppresses counts below 3.
Counts older than `liveMaxAgeHours` (6 hours) are hidden, so a stale snapshot never shows as live.

## 5. Analytics

Set `ga4Id` and/or `metaPixelId` in `src/data/site.js`. The site then sends these funnel events, with no personal data:
- `apply_click`
- `form_view` (Tally embed loaded)
- `form_start` (the visitor focuses the form or moves past its first page)
- `generate_lead` (Tally submitted). This event also fires a Meta `Lead`.

## 6. Brand & design system

Every brand value is a CSS token at the top of [`src/styles/global.css`](src/styles/global.css):
- colours: Red, Crimson, Wine, Night, Blush, Plum, plus the audience colours
- the eight-step **stripes**
- shapes, radii and type

Fonts use the brand manual's own free look-alikes (Montserrat ≈ Big John, Arvo, Source Sans 3 ≈ Myriad Pro, Alexandria ≈ GE SS Two). They are self-hosted in `public/fonts/` (SIL OFL, see `OFL.txt`) and declared in `src/lib/fonts.js`, together with size-matched local fallbacks so text doesn't jump when the web font arrives. To switch to the licensed fonts, add the web-licensed files to `public/fonts/`, list them in `src/lib/fonts.js` and change the `--f-*` tokens. Because everything runs on tokens, the upcoming TBG rebrand only needs a token update.

## 7. Structure

```
src/
  content/programs/*.json     programs (EN + AR)
  content/blog/{en,ar}/*.md   blog articles
  content/news/*.json         news & events
  content/stories/*.json      alumni stories & testimonials
  content/pages/*.json        editable page copy (home, audiences, about, impact, partners)
  data/site.js                contact, socials, numbers, Tally ids, live API, analytics
  i18n/ui.js                  interface strings (EN/AR)
  views/*.astro               page templates (one per page type, shared by EN and AR)
  pages/                      routes (EN at /, AR at /ar/)
public/
  images/                     photos, brand assets, blog covers
  js/site.js · js/live.js     menus, filters, Tally embeds, analytics · live stats
  live/snapshot.json          live-stats fallback (refreshed hourly in CI)
apps-script/                  Live API (Google Apps Script) + setup guide
```

## 8. Search engines and link previews

- **One place for the address and the organisation:** `src/data/site.js` → `venue`, `email`, `phone`, `whatsapp`, `socials`, `description`. The footer, the contact page and the structured data (Organization `#org`, WebSite `#website`) all read them. Keep them identical to the Google Business Profile. `phone` and `whatsapp` are empty until a number is published; once filled, the phone and WhatsApp links appear on their own and the number goes into the structured data.
- **Titles:** pages get the ` | San3a Academy` suffix only when the whole title stays within 60 characters. For a long title, give the content an `seoTitle` (programs, blog posts) rather than letting search results cut it.
- **Link previews (WhatsApp, Facebook, LinkedIn):** `scripts/og-images.mjs` (part of `npm run build`) makes a 1200×630 crop in `public/images/og/` for every page photo that is portrait, 4:3 or over 300 KB, framed by the photo's `imageFocus`. Add `ogFocus` (e.g. `"50% 40%"`) next to `image` in a program, case or news file to frame the preview differently from the page.
- **Sitemap dates:** `sitemap.xml` dates each page from its content (`date`/`updated` on posts, `publishedAt`/`updatedAt` on news, an optional `"updated": "YYYY-MM-DD"` on a program or case file), otherwise from the last commit to its content file. Hubs take the newest date of what they list.
- **Feeds:** `/blog/rss.xml` and `/ar/blog/rss.xml` (posts and news).

## 9. Domain cutover (san3aacademy.com)

`san3aacademy.com` still serves the previous site. Its four URLs (`/`, `/edumakers-diploma`, `/get-in-touch`, `/learning-experiences`) are mapped to the new pages in `astro.config.mjs` → `redirects`, so old links, bios and QR codes keep working.

**Before**
1. Check the old site's analytics (or ask whoever runs it) for any other URL that still gets visits, and add it to `redirects`.
2. In Google Search Console, add a **Domain** property for `san3aacademy.com` (DNS TXT record).

**Cutover (do steps 3–5 together)**

3. At the DNS provider: apex `A` records `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153` (optionally `AAAA` `2606:50c0:8000::153` … `8003::153`), and `www` as a `CNAME` to `meligyy.github.io`. Remove the old site's records. If the DNS is on Cloudflare, set these records to *DNS only* (grey cloud) so GitHub can issue the certificate.
4. GitHub → Settings → Pages → Custom domain: `san3aacademy.com` → Save. When the DNS check passes, tick **Enforce HTTPS**.
5. **Immediately** run Actions → *Build & deploy (GitHub Pages)* → *Run workflow*. Until this run finishes, the live files still have `/san3a-academy-website/` in every link and canonicals on `meligyy.github.io`. The run picks up the new origin and base path from GitHub automatically (`SITE_ORIGIN`, `BASE_PATH`); a CI build without them fails on purpose.

**Check (after the run)**

6. `https://san3aacademy.com/`, `/ar/` and `/programs/maker-diploma/` load with styles and fonts. In the page source, `canonical`, `hreflang`, `og:url`, `og:image` and the JSON-LD `@id`s all start with `https://san3aacademy.com/`. Quick test: `curl -s https://san3aacademy.com/ | grep -c meligyy` prints `0`.
7. `https://san3aacademy.com/robots.txt` names `https://san3aacademy.com/sitemap.xml`, and the sitemap's URLs use the new domain.
8. Old addresses: `https://www.san3aacademy.com/` and `http://san3aacademy.com/` redirect to `https://san3aacademy.com/`; `https://meligyy.github.io/san3a-academy-website/programs/maker-diploma/` redirects to `https://san3aacademy.com/programs/maker-diploma/`; `/edumakers-diploma`, `/get-in-touch` and `/learning-experiences` (with and without the trailing slash) end on the EduMakers, Contact and Programs pages.
9. Search Console: submit `https://san3aacademy.com/sitemap.xml`, inspect the home page, and run the Rich Results Test on the home page, one program, one blog post and one case study.
10. Update the website link on the Google Business Profile, Facebook, Instagram, LinkedIn and Linktree.
11. Afterwards, in `astro.config.mjs` change the local fallback origin to `https://san3aacademy.com`.

**Rollback:** remove the custom domain in Settings → Pages and run the workflow again; the site is back at `meligyy.github.io/san3a-academy-website/`.

The redirects for old URLs are HTML redirects (GitHub Pages can't send server redirects). If real 301s are ever needed, put Cloudflare in front of GitHub Pages and use its Redirect Rules.

## 9b. Accounts and sign-in (/login/)

The header's **Sign in** opens `/login/` (Arabic `/ar/login/`): Google, Apple, Facebook and email, with sign-in
and "create account" on one card. It is `noindex` and not in the sitemap. Everything is set in
`src/data/site.js` → `auth`:

| `mode` | What happens |
|---|---|
| `soon` (now) | Every option works up to the last step, which says accounts open with the LMS and offers the waitlist (Tally). |
| `lms` | Each option goes to the learning platform's own sign-in, so learners have **one account** everywhere. Recommended with Odoo. |
| `firebase` | People sign in on this site with Firebase Authentication. |

**With the Odoo LMS (recommended).** Learners' accounts live in Odoo, so the sign-in should too:
1. In Odoo, install *OAuth Authentication* and turn on Google (Settings → Integrations → OAuth). Facebook and Apple are
   added as OAuth providers with their own app IDs (an Odoo partner such as Softobia can set these up).
2. In `site.js`: `mode: 'lms'` and `lms: { signin: 'https://<lms>/web/login', signup: 'https://<lms>/web/signup' }`
   (add `google`, `apple`, `facebook` with each provider's direct sign-in link if you want one tap, otherwise they open
   the LMS sign-in page). The email field is passed on as `login`, so the LMS form arrives filled in.
3. Set `lmsUrl` and `afterSignIn` to the LMS home.

**Without the LMS (Firebase).** Free up to tens of thousands of monthly users and works on GitHub Pages:
1. console.firebase.google.com → new project → Build → Authentication → Sign-in method: enable Email/Password
   (and Email link), Google, Facebook, Apple.
2. Authentication → Settings → Authorized domains: add `meligyy.github.io` (and `san3aacademy.com` after the cutover).
3. Project settings → Your apps → Web app: copy the config into `site.js` → `firebase: { apiKey, authDomain, projectId, appId }`
   (these values are public by design), and set `mode: 'firebase'`.
4. Providers: **Google** needs nothing more. **Facebook**: create an app at developers.facebook.com (Facebook Login),
   paste its App ID and secret into Firebase, and add Firebase's redirect URL to the app. **Apple**: needs the Apple
   Developer Program (USD 99 a year): a Services ID with "Sign in with Apple", its key, and Firebase's redirect URL.
5. Facebook and Apple ask for a **privacy policy URL** before going live: publish one (e.g. `/privacy/`) first.

Remove a provider from `methods` to hide its button. The page remembers the last method used ("Last used"),
suggests Google for Gmail and Apple for iCloud addresses, catches common email typos, has show/hide password, a
Caps Lock warning, a strength meter on sign-up, sign-in links by email and password reset (Firebase), and returns
people to `?next=/path` after signing in.

## 10. Launch checklist (target: Sun 20 Dec 2026)

- [ ] Repo public, Pages on, custom domain + HTTPS (runbook: §9)
- [ ] Live API deployed; `liveApi` + `LIVE_API_URL` set; dashboard access restricted
- [ ] Tally hidden fields `product` / `originPage` published on all embedded forms
- [ ] GA4 / Meta Pixel ids set; conversions marked in GA4 (`generate_lead`)
- [ ] WhatsApp number and phone in `site.js` (enables the WhatsApp and phone links and adds the number to the structured data)
- [ ] Google Business Profile created or claimed with the same name, address and phone as `site.js`; then replace `mapUrl` with its share link
- [ ] Confirm Maker Diploma Winter 2027 fees text and bootcamp round dates/seats
- [ ] Submit `sitemap.xml` in Google Search Console
