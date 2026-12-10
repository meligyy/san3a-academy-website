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
4. `node scripts/journals/convert.mjs`: writes the content files and the images (all journals in `out/`).
5. `python3 scripts/journals/covers.py`, then `node scripts/journals/covers.mjs`: covers from each showcase
   page's "Project Shots"; check the contact sheet it writes (`contact.jpg`) for covers that aren't the project.

New labels (themes, product types, tech) need an Arabic name in `src/lib/journals.js`.
