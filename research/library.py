"""Keep immutable, locally numbered source snapshots. See README.md for schema 1."""

import hashlib
import re
import sqlite3
from contextlib import closing, contextmanager
from pathlib import Path
from time import gmtime, strftime

MAX_BYTES = 1_000_000
STOP = {
    "as",
    "at",
    "be",
    "by",
    "do",
    "in",
    "is",
    "it",
    "of",
    "on",
    "or",
    "to",
    "and",
    "are",
    "can",
    "does",
    "for",
    "from",
    "how",
    "the",
    "that",
    "their",
    "this",
    "what",
    "when",
    "where",
    "which",
    "who",
    "why",
    "with",
}


class ResearchError(ValueError):
    """An actionable diagnostic safe to display without provider output."""


def required(value: object, field: str, limit: int) -> str:
    if (
        not isinstance(value, str)
        or not value.strip()
        or "\0" in value
        or len(value) > limit
    ):
        raise ResearchError(f"Expected nonempty {field} up to {limit} characters.")
    return value.strip()


def terms(text: str) -> set[str]:
    words = set(re.findall(r"\w+(?:[.-]\w+)*", text.casefold()))
    pieces = {part for word in words for part in re.split("[.-]", word)}
    return {term for term in words | pieces if len(term) > 1} - STOP


@contextmanager
def library(directory: Path):
    directory.mkdir(mode=0o700, parents=True, exist_ok=True)
    path = directory / "sources.sqlite3"
    if path.is_symlink():
        raise ResearchError("Use a library without a symlinked database.")
    with closing(sqlite3.connect(path)) as db:
        db.row_factory = sqlite3.Row
        db.execute("BEGIN IMMEDIATE")
        version = db.execute("PRAGMA user_version").fetchone()[0]
        if version == 0 and not db.execute("SELECT 1 FROM sqlite_master").fetchone():
            with db:
                db.execute("""CREATE TABLE sources (
                    id INTEGER PRIMARY KEY, schema_version INTEGER NOT NULL CHECK(schema_version=1),
                    origin TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL,
                    sha256 TEXT NOT NULL, captured TEXT NOT NULL)""")
                db.execute("CREATE INDEX revisions ON sources(origin, id)")
                db.execute("PRAGMA user_version=1")
        elif version != 1:
            raise ResearchError(
                "Unsupported library schema. Use a different library or upgrade the CLI."
            )
        db.commit()
        yield db


def local_file(path: Path) -> tuple[str, str, str]:
    if path.suffix.lower() not in {".txt", ".md", ".vtt", ".srt"} or not path.is_file():
        raise ResearchError("Choose a regular UTF-8 .txt, .md, .vtt or .srt file.")
    with path.open("rb") as file:
        data = file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise ResearchError("Split files larger than 1 MB before importing.")
    return path.resolve().as_uri(), path.stem, data.decode("utf-8-sig")


def save(db, documents):
    records = []
    with db:
        db.execute("BEGIN IMMEDIATE")
        for origin, title, body in documents:
            origin = required(origin, "source URI", 8192)
            title = required(title, "title", 1024)
            body = required(body, "source text", MAX_BYTES)
            digest = hashlib.sha256(body.encode()).hexdigest()
            last = db.execute(
                "SELECT * FROM sources WHERE origin=? ORDER BY id DESC LIMIT 1",
                (origin,),
            ).fetchone()
            if last:
                checked(last)
            changed = not last or last["sha256"] != digest or last["title"] != title
            if changed:
                number = db.execute(
                    "INSERT INTO sources VALUES (NULL, 1, ?, ?, ?, ?, ?)",
                    (
                        origin,
                        title,
                        body,
                        digest,
                        strftime("%Y-%m-%dT%H:%M:%SZ", gmtime()),
                    ),
                ).lastrowid
            else:
                number = last["id"]
            records.append(
                {"id": number, "title": title, "origin": origin, "added": changed}
            )
    if not records:
        raise ResearchError("No sources to save.")
    return records


def checked(row):
    record = dict(row)
    if (
        record["schema_version"] != 1
        or hashlib.sha256(record["body"].encode()).hexdigest() != record["sha256"]
    ):
        raise ResearchError(
            "Damaged or incompatible source snapshot. Restore a known good library."
        )
    return record


def current(db):
    rows = db.execute(
        "SELECT * FROM sources WHERE id IN (SELECT max(id) FROM sources GROUP BY origin) ORDER BY id DESC"
    )
    for row in rows:
        yield checked(row)


def find(db, question: str, limit=6):
    query = terms(question)
    if not query:
        raise ResearchError("Include at least one subject in the search.")
    hits = []
    for record in current(db):
        body = record.pop("body")
        # Overlap windows so a phrase straddling a cut stays readable in a single passage.
        windows = (body[i : i + 1600] for i in range(0, len(body), 1300))
        score, excerpt = max(
            ((len(query & terms(w)), w) for w in windows), key=lambda pair: pair[0]
        )
        score += len(query & terms(record["title"]))
        if score:
            hits.append((score, record | {"passage": excerpt}))
    ranked = sorted(hits, key=lambda hit: hit[0], reverse=True)
    distinct = {}
    for _, record in ranked:
        distinct.setdefault(record["sha256"], record)
    return list(distinct.values())[:limit]


def show(db, number):
    row = db.execute("SELECT * FROM sources WHERE id=?", (number,)).fetchone()
    if not row:
        raise ResearchError("No snapshot with that id. Run find first.")
    page = checked(row)
    topics = terms(page["title"] + " " + page["body"])
    links = []
    for other in current(db):
        if other["origin"] == page["origin"] or other["sha256"] == page["sha256"]:
            continue
        shared = sorted(topics & terms(other["title"] + " " + other["body"]))
        if len(shared) >= 2:
            links.append({"id": other["id"], "title": other["title"], "terms": shared})
    links.sort(key=lambda link: len(link["terms"]), reverse=True)
    return page | {
        "related": [link | {"terms": link["terms"][:8]} for link in links[:3]]
    }
