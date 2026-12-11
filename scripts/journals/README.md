# Maker Journals importer

The blog's **Maker Journals** section (`/blog/journals/`) is built from the Maker Diploma graduates' own
journals: public Google Sites listed in the Drive sheet **"Maker Diploma – Final Project Index"** (sheet
"Projects"). These scripts copy each published final-project journal into the site:

- `src/content/journals/<slug>.json`: the maker's text, as they wrote it, under the journal template's
  sections, plus the round, theme, product type, tech, the demo video and links back to their site
- `public/journals/<slug>/`: `cover.jpg` (1000 px) and up to six photos (`NN.webp`, 800 px). Google's
  image links expire within minutes, so the photos are stored here rather than linked.

Contact lines (emails, phone numbers, WhatsApp links, "Get in touch at …") are left out: they stay on the
student's own site. Journals under 150 words are `thin`: their pages are `noindex` and stay out of the sitemap.

## Adding a new round

Work in a folder outside the repo or in `.journals-work/` (git-ignored); set `JOURNALS_WORK` to use another one.
You need Python 3 with `beautifulsoup4`, `curl`, and the repo's `npm install` (for `sharp`).

1. Export the sheet's "Projects" tab to `$JOURNALS_WORK/index.json`: an array of
   `{ round, name, project, theme, type, tech, status, page, site }`, one per row.
2. `python3 scripts/journals/index.py`: the published rows go into `keys.json`.
3. `python3 scripts/journals/pipeline.py [key …]`: fetches each page, parses it and downloads its photos.
   After a change to `parse.py`, `pipeline.py --cached` parses the pages fetched last time and reuses their photos,
   without going online.
3b. `python3 scripts/journals/links.py`: checks every Drive/Docs/Sites link, Drive video, YouTube video and YouTube
   link without signing in (results in `links.json`, which the next step reads), and notes each YouTube video's
   channel (`yt-authors.json`). `--recheck` checks again the links that failed last time.
4. `node scripts/journals/convert.mjs`: writes the content files and the images (all journals in `out/`).
5. `python3 scripts/journals/covers.py`, then `node scripts/journals/covers.mjs`: covers from each showcase
   page's "Project Shots" when they are a real photo (and 480 px card thumbnails); check the contact sheet it
   writes (`contact.jpg`) for covers that aren't the project, and list those in `exclude.json` (`"cover": "build"`).
6. `node scripts/journals/og.mjs`: 1200×630 link-preview images.

`exclude.json`, per journal (by slug):
- `"skip": true` leaves the whole journal out; `"drop": [patterns]` leaves out lines that match;
- `"images": [fingerprints]` leaves out photos that aren't the maker's (stock shots, logos, memes);
- `"cover"`: `"build"` (the best photo of the build), `"showcase"` (the showcase page's photo, even a render),
  `"none"`, or a photo's fingerprint;
- `"demo"`: a video id for "Watch the demo", or `"none"`.

A photo's fingerprint is in `$JOURNALS_WORK/manifest.json` (written by `convert.mjs`: slug → photo file → fingerprint).

The makers' code goes in code boxes. Google Sites keeps pasted code as one paragraph per line, so `code.mjs` (run by
`convert.mjs`) finds runs of code lines and makes each run one code block; a line with code then an explanation
("pinMode(BUZZER, OUTPUT); declaring the buzzer as output") is split, and "code: what it does" lines stay text with
the code set as code. The page colours the code at build time (`src/lib/codehl.js`). After changing `code.mjs`,
`node scripts/journals/code.mjs` re-runs it on the content files already written (running it twice changes nothing).

"Watch the demo" opens a video from the journal's Integration & testing part made by the maker: a video they uploaded
to Drive, or one on a YouTube channel with their name. Other videos (inspiration, tutorials) stay in the text as
"Play the video". Drive and Docs files embedded in a journal become links when they open without sign-in.

New labels (themes, product types, tech) need an Arabic name in `src/lib/journals.js`.
