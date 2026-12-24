"""Rebuild public/catalog.json from the sibling awesome-blood checkout."""

import json
import re
from datetime import datetime
from html import unescape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT.parent / "awesome-blood"
ENTRY = re.compile(
    r"- \[(?P<name>(?:\\.|[^\\\]])+)\]"
    r"\((?P<url>https://github\.com/(?P<repo>[\w.-]+/[\w.-]+)(?:/(?:\\.|[^)\\])*)?)\)"
    r" \(\[`@(?P<owner>[\w.-]+)`\]\(https://github\.com/[\w.-]+/?\)\)"
    r" — (?P<description>.+) · `(?P<loc>[\d,]+) LOC`"
)
ROW = re.compile(r"\| \[([\w.-]+/[\w.-]+)\]\(https://github\.com/\1\) \| ([\d,]+) \|")


def number(value):
    return int(value.replace(",", ""))


def plain(text):
    return unescape(re.sub(r"\\([\[\]()\\*_\x60])", r"\1", text.replace("`", "")))


def build(readme, table):
    snapshot = re.search(r"Snapshot taken (\d+ \w+ \d{4})", table)
    if not snapshot:
        raise ValueError("Missing snapshot date in BLOOD_LOC.md")
    date = datetime.strptime(snapshot[1], "%d %B %Y").date().isoformat()
    counts = {}
    for i, line in enumerate(table.splitlines(), 1):
        if line.startswith("| ["):
            row = ROW.match(line)
            if not row or row[1].lower() in counts:
                raise ValueError(f"BLOOD_LOC.md:{i} invalid or duplicate repository")
            counts[row[1].lower()] = number(row[2])

    # The December snapshot uses the earlier name for this repository.
    old, new = "lassenordahl/blood-earcut", "lassenordahl/bleeding-earcut"
    if old in counts and new not in counts and f"github.com/{new})" in readme:
        counts[new] = counts.pop(old)

    entries, categories = [], []
    for i, line in enumerate(readme.splitlines(), 1):
        if line == "## Contributing":
            break
        if line.startswith("## "):
            categories.append(line[3:].strip())
        if not line.startswith("- "):
            continue
        match = ENTRY.fullmatch(line)
        if not match or not categories:
            raise ValueError(f"README.md:{i} invalid project entry")
        repo = match["repo"]
        owner = repo.split("/")[0]
        loc = counts.get(repo.lower())
        if loc != number(match["loc"]) or owner.lower() != match["owner"].lower():
            raise ValueError(f"README.md:{i} inconsistent LOC or owner for {repo}")
        # Drop trailing demo calls to action in the plain-text card descriptions.
        description = re.sub(r" \[[^]]+\]\(https?://.+\)$", "", match["description"])
        entries.append(dict(name=plain(match["name"]), owner=owner, repo=repo,
                            url=plain(match["url"]), description=plain(description),
                            category=categories[-1], loc=loc))

    total = sum(counts.values())
    if {entry["repo"].lower() for entry in entries} != counts.keys():
        raise ValueError("README and LOC repository lists differ")
    for value, label in [(len(entries), "entries"), (len(categories), "categories"),
                         (len(counts), "repositories"), (total, "lines of Blood")]:
        if f"{value:,} {label}" not in readme.split("## ", 1)[0]:
            raise ValueError(f"README summary does not match {value:,} {label}")
    return dict(entries=entries, totalLoc=total, repoCount=len(counts),
                categories=categories, date=date)


if __name__ == "__main__":
    catalog = build((SOURCE / "README.md").read_text(encoding="utf-8"),
                    (SOURCE / "BLOOD_LOC.md").read_text(encoding="utf-8"))
    output = ROOT / "public" / "catalog.json"
    output.parent.mkdir(exist_ok=True)
    output.write_text(json.dumps(catalog, ensure_ascii=False, separators=(",", ":")) + "\n",
                      encoding="utf-8")
    print(f"{len(catalog['entries'])} entries, {catalog['repoCount']} repositories, "
          f"{len(catalog['categories'])} categories, {catalog['totalLoc']:,} LOC")
