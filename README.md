Website of the Dario Cantu's lab @ UC Davis.

Live at **https://cantulab.github.io**. This file explains how the site is built and how to change it by hand.

---

## Contents

1. [How the site works](#1-how-the-site-works)
2. [Where to change what](#2-where-to-change-what)
3. [Common edits, step by step](#3-common-edits-step-by-step)
4. [Publications (automatic)](#4-publications-automatic)
5. [Look and feel: colors, fonts, dark mode](#5-look-and-feel-colors-fonts-dark-mode)
6. [Publishing a change](#6-publishing-a-change)
7. [Running the site on your Mac](#7-running-the-site-on-your-mac)
8. [Sharing a preview before publishing](#8-sharing-a-preview-before-publishing)
9. [Rules of thumb and pitfalls](#9-rules-of-thumb-and-pitfalls)
10. [Leftover files from the old theme](#10-leftover-files-from-the-old-theme)

---

## 1. How the site works

- The site is built with **Jekyll**, which turns templates plus content files into plain web pages.
- **GitHub Pages** builds and hosts it. Every push to the `master` branch of `CantuLab/cantulab.github.com` is rebuilt and live in about a minute. There is no server to manage.
- **Content and design are separate:**
  - Words, people, papers and links live in **data files** in `_data/` (YAML or JSON). Most edits only touch these.
  - Page structure lives in **templates** (`_layouts/`, `_includes/` and the page files `*.html`).
  - All styling is one plain CSS file, `assets/css/site.css`. There is no build step, Bootstrap or Sass.
- **Publications update themselves:** every Monday a GitHub Action reads Google Scholar, finds each paper's journal link and rebuilds the site (see [section 4](#4-publications-automatic)).

```
_config.yml                 site title, description, Google Analytics id
_data/                      CONTENT (edit these)
  home.yml                  home page: hero text, three cards, "Recent work"
  research.yml              research areas (home page + Research page)
  news.yml                  News page: Resources and Lab news
  sitetext.yml              current team (People page) and footer social links
  alumni.yml                alumni (People page)
  publications.json         publication list: AUTOMATIC, don't edit
  publication_topics.json   publication corrections: topics, reviews, hidden items
  publication_links.json    publication corrections: journal links
_layouts/                   page frames
  default.html              every page: head, header, footer, small scripts
  home.html                 home page layout
  page.html                 simple text pages (privacy, terms, 404)
_includes/                  pieces shared by all pages
  site-head.html            <head>: title, icons, fonts, stylesheet, dark-mode start
  site-header.html          logo, menu, light/dark switch
  site-footer.html          contact, address, map link, follow links
  icon.html                 the five research-area icons
index.md                    home page (uses _layouts/home.html)
research.html  news.html  people.html  publications.html   the four main pages
legal.md  terms.md  principles.md  404.html                 small text pages
assets/css/site.css         ALL styles (colors at the top)
assets/js/publications.js   Publications page filters and search
assets/img/                 images (hero photo, team photos, icons)
_scripts/                   update_publications.py (weekly), render_icons.swift
.github/workflows/          update-publications.yml (the weekly job)
```

---

## 2. Where to change what

| I want to change… | Edit this |
|---|---|
| Home page headline, aim, methods sentence, hero photo | `_data/home.yml` → `hero:` |
| The three cards under the photo (grapegenomics, atlas, publications) | `_data/home.yml` → `cards:` |
| "Recent work" highlights on the home page | `_data/home.yml` → `recent_work:` |
| Methods timeline on the home page (years, text, papers) | `_data/home.yml` → `methods:` |
| Research areas (names, descriptions, papers listed under each) | `_data/research.yml` |
| News page: Resources and Lab news | `_data/news.yml` |
| News page: Papers column | Automatic: the 5 newest papers with Dario Cantu as first or last author |
| Current team: names, roles, photos, profile links | `_data/sitetext.yml` → `team:` → `people:` |
| Alumni | `_data/alumni.yml` |
| A publication's topic, or marking it as a review | `_data/publication_topics.json` |
| A publication's journal link, journal name, or book/chapter type | `_data/publication_links.json` → `manual` |
| Hiding a publication (e.g. a talk listed on Scholar) | `_data/publication_topics.json` → `exclude` |
| Menu items | `_includes/site-header.html` |
| Footer address, email, map link | `_includes/site-footer.html` |
| Footer follow links (Bluesky, X, Facebook, GitHub, Instagram) | `_data/sitetext.yml` → `footer:` → `social:` |
| Colors, spacing, fonts, dark colors | `assets/css/site.css` (fonts are loaded in `_includes/site-head.html`) |
| Site title, description, Google Analytics | `_config.yml` |
| Privacy policy / terms text | `legal.md`, `terms.md` |
| Browser-tab icon (grape) | `assets/img/favicon.svg`, then regenerate (see [section 3](#change-the-browser-tab-icon)) |

---

## 3. Common edits, step by step

All data files are **YAML**. Keep the indentation (spaces, never tabs) and copy an existing entry as the starting point. Put text in `"double quotes"`. Use `<i>…</i>` for species and locus names (*Vitis*), and `<br>` for a line break in a role.

### Add a news item

In `_data/news.yml`, add an entry at the **top** of `resources:` or `lab_news:` (newest first):

```yaml
lab_news:
  - date: "January 2027"
    title: "Short headline"
    text: "One or two plain sentences."
    link:                      # optional
      label: "UC Davis News"
      url: "https://…"
```

### Add a team member

1. Put a **square** photo (about 500 × 500 px, JPEG) in `assets/img/team/`, e.g. `firstname.jpg`. To make one on a Mac:
   `sips -s format jpeg -s formatOptions 75 -Z 500 photo.jpg --out assets/img/team/firstname.jpg` (crop it to a square first, for example in Preview).
2. In `_data/sitetext.yml`, under `team:` → `people:`, copy an existing person and edit it:

```yaml
      - name: "First Last"
        role: "Postdoc"
        image: assets/img/team/firstname.jpg
        social:                                  # optional; any of these
          - url: https://scholar.google.com/citations?user=XXXX
            icon: fa-brands fa-google-scholar     # shown as "Google Scholar"
          - url: https://orcid.org/0000-0000-0000-0000
            icon: fa-brands fa-orcid              # shown as "ORCID"
```

The link label comes from the `icon` text: `google-scholar` shows as Google Scholar, `orcid` as ORCID, `bluesky` as Bluesky, `twitter` as X, and anything else as "Link".

### Move someone to alumni

Delete their entry from `_data/sitetext.yml` (team) and add them to the right group in `_data/alumni.yml`:

```yaml
      - name: "First Last"
        role: "PhD, Horticulture and Agronomy, 2026"
        now: "Postdoc, Somewhere"      # optional
```

Groups: *Postdocs and researchers*, *Graduate students*, *Staff and interns*, *Visiting students*. Keep each group newest first. A person can appear in more than one group (e.g. PhD and then postdoc).

### Change the papers listed under a research area

In `_data/research.yml`, each area has `papers:`. Each paper looks like this:

```yaml
      - title: "Title with <i>Vitis</i> in italics"
        meta: "Lin et al. · Journal of Experimental Botany · 2026"
        url: "https://doi.org/10.xxxx/yyyy"
```

To show two links under one entry (e.g. code and paper), add `links:` with `label` and `url` items (see HaploSync in the Resources area).

### Change the "Recent work" highlights on the home page

In `_data/home.yml` → `recent_work:`, the order in the file is the order on the page. `icon` is one of `genomes`, `pathogens`, `traits`, `singlecell` or `resources`.

### Change the methods timeline on the home page

In `_data/home.yml` → `methods:` → `steps:`, each step is one year on the track (oldest first):

```yaml
    - year: "2020"
      label: "Sex locus"            # short, shown under the year
      icon: sexlocus                # drawing from _includes/method-icon.html
      title: "Phased haplotypes of the sex locus"
      text: "One or two plain sentences."
      papers:
        - label: "Massonnet et al. · Nature Communications · 2020"
          url: "https://doi.org/10.1038/s41467-020-16700-z"
```

- **Adding or removing steps:** the track adjusts to any number of steps. Above about 9 steps, it scrolls sideways on smaller laptops too.
- **Drawings:** available drawings are `unzip`, `longreads`, `phasing`, `sexlocus`, `graph`, `locus`, `epigraph`, `infection`, `insect` and `cells`. Add new ones in `_includes/method-icon.html`.
- **Playback:** the timeline plays on its own (`assets/js/timeline.js`; `STEP_MS` at the top sets the seconds per step). It pauses while the pointer is over it, stops when a year is clicked or tapped, and has a Pause/Play button. It doesn't start by itself for visitors who have reduced motion switched on.

### Change the hero photo

1. Make a web-size copy (longest side 2400 px or less, JPEG quality around 70):
   `sips -s format jpeg -s formatOptions 70 -Z 2400 original.jpg --out assets/img/backgrounds/new-photo.jpg`
2. In `_data/home.yml`, set `hero: image:` to `/assets/img/backgrounds/new-photo.jpg` and update `image_alt` (a short description for screen readers).
3. Don't commit full-size originals; they're slow to load and public once pushed.

### Add or rename a menu item

Edit the `<li>` lines in `_includes/site-header.html`. Internal links are written as `{{ '/page.html' | relative_url }}`.

### Change the browser-tab icon

Edit `assets/img/favicon.svg`, then regenerate the PNG and ICO versions on a Mac:

```bash
swift _scripts/render_icons.swift assets/img/favicon.svg assets/img
sips -s format ico assets/img/favicon-48.png --out favicon.ico
```

---

## 4. Publications (automatic)

**What happens every Monday** (`.github/workflows/update-publications.yml`, 13:17 UTC):

1. `_scripts/update_publications.py` reads the lab's Google Scholar profile through the UC Davis Scholar feed. Scholar has no API and blocks scripts; this feed is how the site reads it.
2. For each paper it finds the **journal link (DOI)**: first from the lab's ORCID record, then from Crossref. Papers link to the journal, never to Scholar.
3. It assigns **topics** from title keywords (the `TOPIC_RULES` list near the top of the script).
4. It gets the **full author list** from Crossref, so search finds every author, not only the first few that Scholar shows. It also flags papers with Dario Cantu as **first or last author**; only these appear in the News page's Papers column. The name it looks for is `LAB_HEAD` near the top of the script.
5. It marks **reviews**, using Europe PMC (PubMed) publication types and review-only journals (Trends in…, Current Opinion…).
6. It marks **books and chapters**, using Crossref's record type.
7. It puts species names in *italics* (the `ITALIC` list in the script).
8. It saves everything to `_data/publications.json`, commits it and rebuilds the site.

Answers from ORCID, Crossref and Europe PMC are cached in `_data/publication_links.json`, so each week only new papers are looked up. If the Scholar feed fails or returns too few papers, the existing list is kept.

**Don't edit `publications.json` by hand**: the next run overwrites it. Make corrections in these two files instead; the weekly job keeps them.

`_data/publication_topics.json`:

```json
{
  "titles":  { "Paper title": ["reviews", "genomes"] },   // use EXACTLY these topics
  "reviews": [ "Paper title" ],                             // also tag as a review
  "exclude": [ "Title of a talk or abstract" ]              // leave off the page
}
```

- Topic names: `genomes`, `pathogens`, `traits`, `singlecell`, `reviews`, `books`.
- Titles must match Scholar's title, but capitalization and punctuation don't matter.
- The `//` comments above are only for this explanation; JSON files can't contain comments.

`_data/publication_links.json` → `manual` sets a link by hand, when none was found or the wrong version was picked:

```json
"manual": {
  "Paper title as on Scholar": {
    "url": "https://doi.org/10.xxxx/yyyy",
    "venue": "Journal name",      // optional: overrides the journal name
    "preprint": false,            // optional
    "type": "book-chapter"        // optional: "book" or "book-chapter"
  }
}
```

The weekly job prints the papers it couldn't link; you can read that output in the repository's **Actions** tab.

**To update now instead of waiting for Monday**, do either of these:
- On GitHub: **Actions** → **Update publications** → **Run workflow**.
- On your Mac: `python3 _scripts/update_publications.py`, then commit `_data/publications.json` and `_data/publication_links.json`. It uses only the standard library, so nothing needs installing.

**The Publications page itself** (`publications.html` + `assets/js/publications.js`):
- It opens on the three most recent years that have papers. Earlier years open with a button, or automatically when a filter or search only matches older papers.
- The topic buttons come from the research areas that have a `topic:` in `_data/research.yml`, plus Reviews and Books and chapters.
- Search ignores case and accents ("cantu" finds "Cantù").

---

## 5. Look and feel: colors, fonts, dark mode

**Colors** are CSS variables at the top of `assets/css/site.css`:

| Variable | Light | Used for |
|---|---|---|
| `--plum` | `#702050` | links, accents, logo berries |
| `--accent-fill` | `#702050` | filled buttons |
| `--stone` | `#F3EDE8` | page background |
| `--sand` | `#E9DED6` | page headings band, "Recent work" band |
| `--lilac` | `#DCCAD6` | "Research areas" band |
| `--surface` | `#fff` | cards, header |
| `--footer` | `#4A1838` | footer |
| `--ink` / `--text` / `--muted` | dark greys | main, secondary and small text |

**Dark mode.** The block `:root[data-theme="dark"]` right below redefines the same variables with dark values.
- A small script in `_includes/site-head.html` picks the theme before the page appears: the visitor's saved choice, or else their device setting.
- The sun/moon button in the header switches it, and the choice is remembered on that device.
- If you change a color, change its dark counterpart too, and keep text readable: a contrast of at least 4.5:1 against its background.

**Fonts:** Archivo (headings) and Inter (text), loaded from Google Fonts in `_includes/site-head.html`.

**Layout:** works from phones to wide screens, with layout changes at 900 px (tablet) and 600 px (phone). These are the `@media` blocks at the end of `site.css`. Check changes on a phone as well as a computer.

---

## 6. Publishing a change

Anything pushed to `master` goes live in about a minute. Three ways to make a change:

**A. On github.com (simplest, for text edits).** Open the file on GitHub, click the pencil icon, edit, then **Commit changes**. Good for news items, alumni and roles.

**B. From your Mac, after checking locally** ([section 7](#7-running-the-site-on-your-mac)):

```bash
git add -A
git commit -m "Add January news"
git push origin master
```

**C. For bigger changes:** work on a branch, preview it ([section 8](#8-sharing-a-preview-before-publishing)), then merge into `master`.

**Checking it went live:**
- On GitHub, **Actions** shows a "pages build and deployment" run, which turns green when done.
- If the build fails, the previous version stays online. Open the failed run to see the error; it's usually a YAML indentation or quote mistake.
- Browsers keep pages for up to 10 minutes; reload if you don't see the change. Stylesheets and scripts get a new version number with every build, so a reload is enough.

---

## 7. Running the site on your Mac

You need Ruby 3.3 (from Homebrew) and Bundler 2.7. One-time setup:

```bash
brew install ruby@3.3
export PATH="/opt/homebrew/opt/ruby@3.3/bin:/opt/homebrew/lib/ruby/gems/3.3.0/bin:$PATH"
gem install bundler -v 2.7.2
bundle _2.7.2_ install
```

Then, from the site folder, each time:

```bash
export PATH="/opt/homebrew/opt/ruby@3.3/bin:/opt/homebrew/lib/ruby/gems/3.3.0/bin:$PATH"
bundle _2.7.2_ exec jekyll serve
```

Open **http://127.0.0.1:4000**. Saved changes rebuild automatically; reload the browser. Edits to `_config.yml` need a restart (Ctrl-C, then run again).

**If `bundle install` fails while compiling a gem** (an error from `ld` about a `.tbd` file): this is a known mismatch between the newest macOS command-line tools and their SDK. Point to an older SDK that's installed and retry:

```bash
ls /Library/Developer/CommandLineTools/SDKs/          # pick an older MacOSX*.sdk
export SDKROOT=/Library/Developer/CommandLineTools/SDKs/MacOSX26.5.sdk
bundle _2.7.2_ install
```

**Two Jekyll versions are involved.** Locally the site runs on Jekyll 4.3. GitHub Pages builds it with Jekyll 3.10. The templates only use features both support; keep it that way (see [section 9](#9-rules-of-thumb-and-pitfalls)).

---

## 8. Sharing a preview before publishing

For larger changes you can publish a test copy at **https://cantulab.github.io/dev/**. It comes from the separate repository `CantuLab/dev` (branch `gh-pages`) and shows a "Preview, not live yet" banner. Search engines are told not to index it.

1. Create a file outside the site folder, e.g. `~/preview/_config_preview.yml`:

   ```yaml
   preview: true
   url: "https://cantulab.github.io"
   baseurl: "/dev"
   ```

2. Build into a checkout of the preview repository and push it:

   ```bash
   git clone -b gh-pages https://github.com/CantuLab/dev.git ~/preview/site    # first time only
   JEKYLL_ENV=production bundle _2.7.2_ exec jekyll build \
     --config _config.yml,$HOME/preview/_config_preview.yml -d ~/preview/site
   cd ~/preview/site && touch .nojekyll && git add -A && git commit -m "Preview" && git push
   ```

The preview is optional. Once a redesign is live, the `CantuLab/dev` repository can be archived.

---

## 9. Rules of thumb and pitfalls

- **YAML:** indent with spaces and match the entries around yours. Quote any text that contains a colon (`:`), `#`, or starts with a special character. If the site stops building, an indentation or quote error is the most likely cause.
- **Internal links:**
  - In templates, write `{{ '/research.html' | relative_url }}`.
  - In data files, write `/research.html`; the templates add the rest.
  - This keeps links working on the `/dev` preview too.
- **External links** open in a new tab automatically; nothing to add.
- **Images:** keep photos small (hero 2400 px or less, team 500 × 500 px). Everything committed is public, including originals.
- **Jekyll 3 compatibility:** GitHub Pages uses Jekyll 3.10. Avoid Liquid features that are new in Jekyll 4, such as the `find` filter or the `render` tag. If a change works locally but the GitHub build fails, check this first.
- **New files at the top level** (notes, spreadsheets) are published as part of the website unless they start with `_` or are listed under `exclude:` in `_config.yml`.
- **Publications:** never edit `_data/publications.json` directly; use the two correction files ([section 4](#4-publications-automatic)).
- **Tone:** the site copy is plain and factual, with no marketing language.

---

## 10. Leftover files from the old theme

The site was redesigned in December 2026 from a Bootstrap "Agency" theme. These files are **no longer used** by any page. They can be deleted in a later clean-up; until then, ignore them:

- `_includes/`: `about.html`, `clients.html`, `contact.html`, `contact_old.html`, `footer.html`, `head.html`, `join.html`, `logo.html`, `modals.html`, `nav.html`, `navheader.html`, `portfolio_grid.html`, `research.html`, `services.html`, `team.html`, `timeline.html`
- `_sass/`, `_portfolio/`, `assets/webfonts/`, `assets/img/timeline/`, `assets/img/portfolio/`, `assets/img/clients/`
- `assets/img/`: `header-bg*`, `header.png`, `map-image.png`, `contact.png`, and the `.png`/`.svg` team photos (the site uses the `.jpg` ones)
- `assets/css/`: `agency.scss`, `bootstrap.min.css`, `all.min.css` (only `site.css` is used)
- `assets/js/`: everything except `publications.js`
- `_data/navigation.yml`, `_data/style.yml`
- In `_data/sitetext.yml`, everything except `team:` and `footer:`

`Gemfile` and `jekyll-agency.gemspec` **are still used**: they tell Bundler which Jekyll version to install for local builds.
