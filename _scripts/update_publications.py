#!/usr/bin/env python3
"""Refresh _data/publications.json from the lab's Google Scholar profile.

Google Scholar has no API and blocks scripts, so this reads the UC Davis
Scholar feed that the lab site already used. It runs weekly on GitHub
(.github/workflows/update-publications.yml) and can be run by hand:

    python3 _scripts/update_publications.py

- Each paper links to the journal (its DOI), never to Google Scholar. DOIs come
  from the lab's ORCID record, then Crossref; when ORCID has the published
  version of a paper Scholar still lists as a preprint, the journal version is
  shown. Links found are cached, and can be set by hand, in
  _data/publication_links.json.
- Topics come from the keyword rules below. To correct a paper, add its title
  to _data/publication_topics.json. To leave an item off the page (e.g. a
  talk), add its title under "exclude" in the same file.
- Species, genus and locus names are put in italics.
- Scholar shortens long author lists; the full list comes from Crossref (by
  DOI) and is used for the page's search.
- Reviews are recognized from Europe PMC (PubMed) publication types and
  review-only journals (Trends in..., Current Opinion...); add others under
  "reviews" in _data/publication_topics.json.
- Books and book chapters are recognized from Crossref's record type; set
  "type" on a "manual" entry in _data/publication_links.json when Crossref
  doesn't say.
- If the feed fails or returns too few papers, the existing file is kept.

Standard library only, so the GitHub job needs no installs.
"""
from __future__ import annotations

import difflib
import html
import json
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

SCHOLAR_USER = "p50Pg0gAAAAJ"
ORCID_ID = "0000-0002-4858-1508"
FEED = "https://web.bftv.ucdavis.edu/googlescholar/scholar.php?user={user}&cstart={start}"
PAGE_SIZE = 100
MAX_PAGES = 10
MIN_EXPECTED = 50  # refuse to overwrite the site with a suspiciously short list
MAX_CROSSREF_LOOKUPS = 80  # per run; results are cached between runs
MAX_AUTHOR_LOOKUPS = 200  # per run; full author lists, cached between runs
TITLE_MATCH = 0.93  # how similar two titles must be to count as the same paper
PREPRINT_DOI_PREFIXES = ("10.1101/", "10.64898/", "10.21203/", "10.20944/")
USER_AGENT = "cantulab-website/1.0"

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "_data" / "publications.json"
OVERRIDES = ROOT / "_data" / "publication_topics.json"
LINKS = ROOT / "_data" / "publication_links.json"

TOPIC_LABELS = {
    "genomes": "Genomes and evolution",
    "pathogens": "Pathogens, pests and microbiomes",
    "traits": "Traits and domestication",
    "singlecell": "Single-cell and spatial",
    "reviews": "Reviews",
    "books": "Books and chapters",
}
# Crossref record types counted as books and as book chapters
BOOK_TYPES = {"book", "edited-book", "monograph", "reference-book"}
CHAPTER_TYPES = {"book-chapter", "book-part", "book-section"}
# Lab head (initial, surname): the News page lists papers with him as first or last author
LAB_HEAD = ("d", "cantu")
# Journals that publish only reviews
REVIEW_JOURNALS = ("trends in", "current opinion", "annual review")
MAX_REVIEW_LOOKUPS = 200  # per run; Europe PMC answers are cached between runs

# A paper gets every topic whose keywords appear in its title (lower case).
TOPIC_RULES = {
    "singlecell": ["single-cell", "single cell", "single-nucle", "single nucle", "spatial"],
    "pathogens": [
        "pathogen", "mildew", "disease", "resistan", "botrytis", "xylella", "esca",
        "mealybug", "phytophthora", " rot", "virulence", "microbiome", "fung",
        "trunk", "effector", "pierce", "erysiphe", "phyllosticta", "biocontrol",
        "endophyt", "infection", "pest", "virus", "blotch", "plasmopara",
        "phytoplasma", "botryosphaeri", "biotic stress", "immune", "defense", "defence",
    ],
    "traits": [
        "aroma", "terpene", "linalool", "monoterpene", "smoke", "sex", "dioecy",
        "hermaphrodit", "graft", "boron", "chloride", "irrigation", "yield",
        "compactness", "flower", "berry", "ripening", "flavor", "flavour",
        "anthocyanin", "drought", "domestication", "tps ", "fruit", "postharvest",
        "shelf-life", "shelf life", "volatile", "stilben", "phenylpropanoid",
        "senescence", "rooting",
    ],
    "genomes": [
        "genome", "genomic", "pangenom", "phylogenom", "haplotyp", "assembl",
        "introgression", "evolution", "phased", "epigenom", "methylation", "clonal",
        "clones", "diversity", "graph", "chromosome", "annotation", "population",
        "gwas", "sequenc", "transcriptom", "genotyping", "snp", "nomenclature",
        "germplasm",
    ],
}

ITALIC = re.compile(
    r"\b(Vitis vinifera|Vitis arizonica|Vitis piasezkii|Vitis riparia|Vitis rupestris|"
    r"Erysiphe necator|Plasmopara viticola|Phytophthora theobromicola|Planococcus ficus|"
    r"Xylella fastidiosa|Phyllosticta ampelicida|Coffea arabica|Botrytis cinerea|"
    r"Neofusicoccum parvum|Eutypa lata|Persea americana|Vitis|"
    r"Ren6|Ren7|PdR1|Rpv3|TPS)\b"
)

PREPRINT_MARKERS = ("biorxiv", "arxiv", "research square", "preprints", "ssrn")


def norm(text: str) -> str:
    text = re.sub(r"<[^>]+>", "", html.unescape(text or ""))  # drop <i> tags etc.
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()


def get_json(url: str) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as resp:
        return json.load(resp)


def fetch_page(start: int) -> list[dict]:
    data = get_json(FEED.format(user=SCHOLAR_USER, start=start))
    return data.get("publications") or []


def is_preprint_doi(doi: str) -> bool:
    return doi.lower().startswith(PREPRINT_DOI_PREFIXES)


def fetch_orcid() -> dict[str, list[dict]]:
    """Normalized title -> ORCID records with a DOI (journal versions first)."""
    data = get_json(f"https://pub.orcid.org/v3.0/{ORCID_ID}/works")
    index: dict[str, list[dict]] = {}
    for group in data.get("group", []):
        for s in group.get("work-summary", []):
            title = ((s.get("title") or {}).get("title") or {}).get("value") or ""
            ids = (s.get("external-ids") or {}).get("external-id") or []
            doi = next((i.get("external-id-value") for i in ids
                        if i.get("external-id-type") == "doi" and i.get("external-id-value")), None)
            if not title or not doi:
                continue
            index.setdefault(norm(title), []).append({
                "doi": doi.lower(),
                "venue": ((s.get("journal-title") or {}).get("value") or "").strip(),
            })
    for recs in index.values():
        recs.sort(key=lambda r: is_preprint_doi(r["doi"]))  # journal versions first
    return index


def crossref_search(title: str, author: str) -> dict | None:
    query = urllib.parse.urlencode({
        "query.bibliographic": title, "query.author": author, "rows": 3,
        "select": "DOI,title,container-title",
    })
    items = get_json(f"https://api.crossref.org/works?{query}")["message"]["items"]
    for item in items:
        found = (item.get("title") or [""])[0]
        if difflib.SequenceMatcher(None, norm(found), norm(title)).ratio() >= TITLE_MATCH:
            return {"doi": item["DOI"].lower(), "venue": (item.get("container-title") or [""])[0]}
    return None


def crossref_venue(doi: str) -> str:
    msg = get_json("https://api.crossref.org/works/" + urllib.parse.quote(doi))["message"]
    return html.unescape((msg.get("container-title") or [""])[0])


def crossref_work(doi: str) -> tuple[str, str]:
    """Full author list in Scholar's style ("JF Garcia, D Cantu"; "" if Crossref
    has none) and the record type (e.g. "journal-article", "book-chapter")."""
    msg = get_json("https://api.crossref.org/works/" + urllib.parse.quote(doi))["message"]
    names = []
    for a in msg.get("author") or []:
        if a.get("family"):
            initials = "".join(part[0].upper() for part in re.split(r"[\s.\-]+", a.get("given") or "") if part)
            names.append(f"{initials} {a['family']}".strip())
        elif a.get("name"):  # consortium
            names.append(a["name"])
    return html.unescape(", ".join(names)), msg.get("type", "")


def fill_crossref_details(pubs: list[dict], links: dict) -> int:
    """Scholar cuts long author lists ("A, B, C, ..."); add the full list from
    Crossref as "authors_all" so search finds every author, and note each
    record's type to find books and chapters. Returns lookups made."""
    cache: dict = links.setdefault("cache", {})
    lookups = 0
    for p in pubs:
        p["authors_all"] = p["authors"]
        doi = p["link"].split("doi.org/", 1)[1] if "doi.org/" in p["link"] else ""
        if not doi:
            continue
        a_key, t_key = "authors:" + doi, "type:" + doi
        if (a_key not in cache or t_key not in cache) and lookups < MAX_AUTHOR_LOOKUPS:
            lookups += 1
            try:
                cache[a_key], cache[t_key] = crossref_work(doi)
            except (urllib.error.URLError, KeyError, TimeoutError):
                pass
            time.sleep(0.2)  # be gentle with the public API
        if cache.get(a_key):
            p["authors_all"] = cache[a_key]
        p.setdefault("record_type", cache.get(t_key, ""))  # a type set by hand wins
    return lookups


def is_lab_head(name: str) -> bool:
    """True for "D Cantu" / "D Cantù" (not other Cantus, e.g. "A Cantu")."""
    folded = "".join(c for c in unicodedata.normalize("NFD", name) if unicodedata.category(c) != "Mn")
    parts = folded.lower().split()
    return len(parts) >= 2 and parts[-1] == LAB_HEAD[1] and parts[0].startswith(LAB_HEAD[0])


def mark_lab_lead(pubs: list[dict]) -> None:
    """Flag papers with Dario Cantu as first or last author; the News page
    lists only these. A shortened list ("A, B, ...") has no known last author."""
    for p in pubs:
        names = [n.strip() for n in p["authors_all"].split(",") if n.strip()]
        shortened = bool(names) and names[-1] in ("...", "…")
        p["cantu_first_or_last"] = bool(names) and (
            is_lab_head(names[0]) or (not shortened and is_lab_head(names[-1])))


def europepmc_is_review(doi: str) -> bool:
    """True if Europe PMC (which includes PubMed) lists the paper as a review."""
    query = urllib.parse.urlencode({"query": f'DOI:"{doi}"', "format": "json", "resultType": "core"})
    results = get_json(f"https://www.ebi.ac.uk/europepmc/webservices/rest/search?{query}")["resultList"]["result"]
    types = ((results[0].get("pubTypeList") or {}).get("pubType") or []) if results else []
    return any("review" in t.lower() for t in types)


def mark_reviews(pubs: list[dict], links: dict, overrides: dict[str, list[str]], listed: set[str]) -> None:
    """Add the "reviews" topic to papers Europe PMC lists as reviews, to papers
    in review-only journals, and to the "reviews" titles in
    publication_topics.json. Titles under "titles" there keep exactly the
    topics given."""
    cache: dict = links.setdefault("cache", {})
    lookups = 0
    for p in pubs:
        if norm(p["title"]) in overrides or "reviews" in p["topics"]:
            continue
        review = norm(p["title"]) in listed or p["venue"].lower().startswith(REVIEW_JOURNALS)
        doi = p["link"].split("doi.org/", 1)[1] if "doi.org/" in p["link"] else ""
        if doi and not review and not p["preprint"]:
            key = "review:" + doi
            if key not in cache and lookups < MAX_REVIEW_LOOKUPS:
                lookups += 1
                try:
                    cache[key] = europepmc_is_review(doi)
                except (urllib.error.URLError, KeyError, IndexError, TimeoutError):
                    pass
                time.sleep(0.2)  # be gentle with the public API
            review = bool(cache.get(key))
        if review:
            p["topics"].append("reviews")


def mark_books(pubs: list[dict]) -> None:
    """Add the "books" topic, with a "Book" or "Book chapter" tag, and refresh
    every paper's tag labels."""
    for p in pubs:
        rtype = p.pop("record_type", "")
        kind = "Book" if rtype in BOOK_TYPES else "Book chapter" if rtype in CHAPTER_TYPES else ""
        if kind and "books" not in p["topics"]:
            p["topics"].append("books")
        p["topic_labels"] = [(kind or TOPIC_LABELS["books"]) if t == "books" else TOPIC_LABELS[t]
                             for t in p["topics"]]


def load_links() -> dict:
    if LINKS.exists():
        return json.loads(LINKS.read_text(encoding="utf-8"))
    return {}


def resolve_links(pubs: list[dict], orcid: dict[str, list[dict]], links: dict) -> dict[str, int]:
    """Set each paper's link to its journal page; return counts by source."""
    manual = {norm(t): v for t, v in (links.get("manual") or {}).items()}
    cache: dict = links.setdefault("cache", {})
    orcid_keys = list(orcid)
    counts = {"manual": 0, "orcid": 0, "crossref": 0, "none": 0}
    lookups = 0
    for p in pubs:
        key = norm(p["title"])
        p["link"] = ""
        if key in manual:
            entry = manual[key]
            p["link"] = entry.get("url", "")
            if "venue" in entry:
                p["venue"] = entry["venue"]
            if "preprint" in entry:
                p["preprint"] = bool(entry["preprint"])
            if "type" in entry:  # e.g. "book-chapter" when Crossref doesn't say
                p["record_type"] = entry["type"]
            counts["manual"] += 1
            continue
        match = orcid.get(key)
        if not match:
            close = difflib.get_close_matches(key, orcid_keys, n=1, cutoff=TITLE_MATCH)
            match = orcid.get(close[0]) if close else None
        if match:
            rec = match[0]
            p["link"] = "https://doi.org/" + rec["doi"]
            if not is_preprint_doi(rec["doi"]) and p["preprint"]:
                # ORCID has the published version: show the journal, not the preprint.
                venue = rec["venue"] or cache.get("venue:" + rec["doi"])
                if not venue:
                    try:
                        venue = crossref_venue(rec["doi"])
                        cache["venue:" + rec["doi"]] = venue
                    except (urllib.error.URLError, KeyError, TimeoutError):
                        venue = ""
                p["preprint"], p["venue"] = False, venue or p["venue"]
            counts["orcid"] += 1
            continue
        if key not in cache and lookups < MAX_CROSSREF_LOOKUPS:
            lookups += 1
            try:
                cache[key] = crossref_search(p["title"], p["first_author"])
            except (urllib.error.URLError, KeyError, TimeoutError):
                pass
            time.sleep(0.2)  # be gentle with the public API
        hit = cache.get(key)
        if hit:
            p["link"] = "https://doi.org/" + hit["doi"]
            counts["crossref"] += 1
        else:
            counts["none"] += 1
    return counts


def fetch_all() -> list[dict]:
    pubs: list[dict] = []
    seen: set[tuple[str, str]] = set()
    for page in range(MAX_PAGES):
        batch = fetch_page(page * PAGE_SIZE)
        new = [p for p in batch if (p.get("title", ""), p.get("link", "")) not in seen]
        if not new:
            break
        for p in new:
            seen.add((p.get("title", ""), p.get("link", "")))
        pubs.extend(new)
        if len(batch) < PAGE_SIZE:
            break
    return pubs


def load_overrides() -> dict[str, list[str]]:
    if not OVERRIDES.exists():
        return {}
    data = json.loads(OVERRIDES.read_text(encoding="utf-8"))
    return {norm(title): topics for title, topics in data.get("titles", {}).items()}


def load_title_list(name: str) -> set[str]:
    """A list of titles in publication_topics.json ("exclude" or "reviews")."""
    if not OVERRIDES.exists():
        return set()
    data = json.loads(OVERRIDES.read_text(encoding="utf-8"))
    return {norm(title) for title in data.get(name, [])}


def topics_for(title: str, overrides: dict[str, list[str]]) -> list[str]:
    key = norm(title)
    if key in overrides:
        return [t for t in overrides[key] if t in TOPIC_LABELS]
    low = f" {title.lower()} "
    return [topic for topic, words in TOPIC_RULES.items() if any(w in low for w in words)]


def clean_venue(venue: str, preprint: bool) -> str:
    venue = (venue or "").strip()
    if preprint:
        return "bioRxiv preprint" if "biorxiv" in venue.lower() else "Preprint"
    # Scholar gives "Journal 12 (3), 456-789, 2025" or "Journal, erag448, 2026":
    # keep the journal name only.
    name = re.split(r",|\s+\d", venue, maxsplit=1)[0].strip()
    return name.replace("|", ", ")


def first_author(authors: str) -> str:
    """Surname of the first author, e.g. "JR Munoz Jr" -> "Munoz"."""
    words = (authors or "").split(",")[0].split()
    while len(words) > 1 and words[-1].rstrip(".").lower() in {"jr", "sr", "ii", "iii", "iv"}:
        words.pop()
    return words[-1] if words else ""


def build(raw: list[dict], overrides: dict[str, list[str]], excluded: set[str]) -> list[dict]:
    out = []
    for p in raw:
        # The feed escapes some characters (e.g. "&#8209;"); decode them first.
        title = html.unescape(p.get("title") or "").strip()
        if not title or norm(title) in excluded:
            continue
        venue = html.unescape(p.get("venue") or "")
        authors = html.unescape(p.get("authors") or "").strip()
        preprint = any(m in venue.lower() for m in PREPRINT_MARKERS)
        topics = topics_for(title, overrides)
        year = p.get("year")
        out.append({
            "title": title,
            "title_html": ITALIC.sub(r"<i>\1</i>", html.escape(title, quote=False)),
            "authors": authors,
            "first_author": first_author(authors),
            "venue": clean_venue(venue, preprint),
            "year": int(year) if str(year or "").isdigit() else None,
            "preprint": preprint,
            "topics": topics,
            "topic_labels": [TOPIC_LABELS[t] for t in topics],
            "citations": p.get("citations") or 0,
            "link": "",
        })
    # Newest year first; keep Scholar's order within a year; undated last.
    out.sort(key=lambda x: -(x["year"] or 0))
    return out


def main() -> int:
    try:
        raw = fetch_all()
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as err:
        print(f"Could not read the Scholar feed: {err}. Keeping the existing list.", file=sys.stderr)
        return 1
    if len(raw) < MIN_EXPECTED:
        print(f"Feed returned only {len(raw)} papers; keeping the existing list.", file=sys.stderr)
        return 1

    overrides = load_overrides()
    pubs = build(raw, overrides, load_title_list("exclude"))

    links = load_links()
    try:
        orcid = fetch_orcid()
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as err:
        print(f"Could not read ORCID ({err}); using cached and manual links only.", file=sys.stderr)
        orcid = {}
    counts = resolve_links(pubs, orcid, links)
    fill_crossref_details(pubs, links)
    mark_lab_lead(pubs)
    mark_reviews(pubs, links, overrides, load_title_list("reviews"))
    mark_books(pubs)
    for p in pubs:
        # Scholar and ORCID spell this journal several ways ("G3: Genes", "G3 Genes, ...").
        if re.match(r"g3\b", p["venue"].lower()):
            p["venue"] = "G3: Genes, Genomes, Genetics"
    LINKS.write_text(json.dumps(links, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

    payload = {
        "updated": date.today().isoformat(),
        "source": "Google Scholar (via the UC Davis Scholar feed)",
        "count": len(pubs),
        "publications": pubs,
    }
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

    untagged = sum(1 for p in pubs if not p["topics"])
    missing_year = sum(1 for p in pubs if p["year"] is None)
    print(f"Saved {len(pubs)} publications to {OUT.relative_to(ROOT)} "
          f"({untagged} without a topic, {missing_year} without a year).")
    print(f"Journal links: {counts['orcid']} from ORCID, {counts['crossref']} from Crossref, "
          f"{counts['manual']} set by hand, {counts['none']} not found "
          f"(add these under \"manual\" in {LINKS.relative_to(ROOT)}):")
    for p in pubs:
        if not p["link"]:
            print(f"  - {p['year']}: {p['title'][:100]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
