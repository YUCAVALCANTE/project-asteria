"""Stage 19. Crossref title search, independent of ranking and notifications."""

import html
import re
import time
from collections import defaultdict
from pathlib import Path

import requests

from .batch import write
from .monitor import OUT, now, read

API = "https://api.crossref.org/works"
VERSION = "19.1"
LIMIT = 30
# Context checked against the article, never an identification of a particular flare.
CONTEXT = {"441420236": {"10.1093/mnras/stag1463": [1, 27, 95]}}
TOPICS = {
    "flare": r"\b(?:super)?flar(?:e[sd]?|ing)\b",
    "eclipse": r"\beclips(?:e[sd]?|ing)\b",
    "transit": r"\btransit(?:s|ing)?\b",
    "activity": r"\b(?:variability|activity|starspots?|rotation)\b",
}


def targets(cases, catalog):
    names = {str(c["tic"]): {f"TIC {c['tic']}"} for c in cases.values() if c["active"]}
    hosts = defaultdict(set)
    for row in catalog:
        match = re.fullmatch(r"TIC\s+(\d+)", row["tic_id"] or "")
        if match and row.get("hostname"):
            hosts[row["hostname"]].add(match[1])
    for name, ids in hosts.items():
        if len(ids) == 1 and ids <= names.keys():
            names[next(iter(ids))].add(name)
    return {tic: sorted(values) for tic, values in sorted(names.items())}


def mentions(title, name):
    tokens = re.findall(r"[A-Za-z]+|[0-9]+", name)
    if not tokens or not name.isascii():
        return False
    separator = r"[\s‐‑–−-]*"
    pattern = separator.join(tokens)
    if not any(t.isdigit() for t in tokens):
        pattern = r"[\s‐‑–−-]+".join(tokens)
    # Allow a separate planet suffix or a lower-case suffix attached to a number.
    return bool(
        re.search(
            r"(?<!\w)(?i:"
            + pattern
            + r")"
            + (r"[b-z]?" if name[-1].isdigit() else "")
            + r"(?!\w|\.\d)",
            title,
        )
    )


def clean(text):
    return " ".join(html.unescape(re.sub("<[^>]*>", "", text)).split())


def paper(item, name):
    titles = item.get("title") or []
    title = clean(titles[0]) if titles else ""
    doi = item.get("DOI", "").lower()
    if not re.fullmatch(r"10\.\d{4,9}/[-._;()/:a-z0-9]+", doi) or not mentions(
        title, name
    ):
        return None
    if re.search(
        r"\b(?:correction|erratum|retracted|corrigendum)\b", title, re.IGNORECASE
    ):
        return None
    date = item.get("published", {}).get("date-parts", [[None]])[0][0]
    return {
        "doi": doi,
        "title": title,
        "year": date,
        "name": name,
        "topics": [
            tag
            for tag, pattern in TOPICS.items()
            if re.search(pattern, title, re.IGNORECASE)
        ],
    }


def retrieve(session, query):
    time.sleep(1)
    if query.startswith("10."):
        response = session.get(API + "/" + query, timeout=15)
    else:
        response = session.get(
            API,
            params={
                "query.title": query,
                "filter": "type:journal-article",
                "rows": LIMIT,
                "select": "title,DOI,published",
            },
            timeout=15,
        )
    response.raise_for_status()
    message = response.json()["message"]
    return [message] if query.startswith("10.") else message["items"]


def sync(names, previous, lookup, stamp, pending_only=False):
    saved = previous.get("queries", {}) if previous.get("protocol") == VERSION else {}
    queries = {}
    paused = False
    deadline = time.monotonic() + 480

    def priority(tic):
        missing = any(
            saved.get(tic + ":" + a, {}).get("pending", True) for a in names[tic]
        )
        return (not missing, tic not in CONTEXT, len(names[tic]) == 1, tic)

    for tic in sorted(names, key=priority):
        aliases = names[tic]
        for query in [*aliases, *CONTEXT.get(tic, {})]:
            key = tic + ":" + query
            if pending_only and key in saved and not saved[key]["pending"]:
                queries[key] = saved[key]
                continue
            try:
                if paused or time.monotonic() >= deadline:
                    raise ValueError("provider paused")
                results = lookup(query)
                papers = []
                for item in results:
                    for name in aliases if query.startswith("10.") else [query]:
                        match = paper(item, name)
                        if match and (
                            not query.startswith("10.") or match["doi"] == query
                        ):
                            papers.append(match)
                            break
                queries[key] = {"at": stamp, "papers": papers, "pending": False}
            except (
                requests.RequestException,
                ValueError,
                KeyError,
                TypeError,
                IndexError,
                AttributeError,
            ) as exc:
                if (
                    isinstance(exc, requests.HTTPError)
                    and exc.response is not None
                    and exc.response.status_code in (403, 429)
                ):
                    paused = True
                queries[key] = {
                    **saved.get(key, {"at": None, "papers": []}),
                    "pending": True,
                }
    return {
        "protocol": VERSION,
        "at": stamp,
        "source": API,
        "limit": LIMIT,
        "names": names,
        "queries": queries,
        "context": CONTEXT,
    }


def link_cases(result, cases):
    links = {}
    for uid, case in cases.items():
        tic = str(case["tic"])
        if not case["active"] or tic not in result["names"]:
            continue
        queries = [v for k, v in result["queries"].items() if k.startswith(tic + ":")]
        topics = (
            {"flare", "activity"}
            if case["direction"] == "up"
            else {"transit", "eclipse"}
        )
        papers = {}
        for query in queries:
            for article in query["papers"]:
                doi = article["doi"]
                sectors = result["context"].get(tic, {}).get(doi, [])
                overlap = sorted(
                    {r["sector"] for r in case["rows"]}.intersection(sectors)
                )
                related = sorted(topics.intersection(article["topics"]))
                papers[doi] = {**article, "sectors": overlap, "related": related}
        links[uid] = {
            "fingerprint": case["fingerprint"],
            "pending": sum(q["pending"] for q in queries),
            "papers": sorted(
                papers.values(),
                key=lambda x: (
                    not x["sectors"],
                    not x["related"],
                    -(x["year"] or 0),
                    x["doi"],
                ),
            ),
        }
    return links


def run(pending_only=False):
    path = OUT / "literature.json"
    names = targets(
        read(OUT / "investigations.json")["cases"],
        read(Path("web/public/catalog.json"))["rows"],
    )
    prior = read(path) if path.exists() else {}
    with requests.Session() as session:
        session.headers["User-Agent"] = (
            "Asteria/19.1 (https://github.com/YUCAVALCANTE/project-asteria)"
        )
        result = sync(names, prior, lambda q: retrieve(session, q), now(), pending_only)
    result["links"] = link_cases(result, read(OUT / "investigations.json")["cases"])
    write(path, result)
    print(
        "Literatura",
        len(names),
        "estrelas. Consultas pendentes",
        sum(r["pending"] for r in result["queries"].values()),
    )


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("--pending-only", action="store_true")
    run(parser.parse_args().pending_only)
