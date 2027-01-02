"""Rebuild public/catalog.json from the repository root."""

import json
import re
from datetime import datetime
from html import unescape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT.parent
ENTRY = re.compile(
    r"- \[(?P<name>(?:\\.|[^\\\]])+)\]"
    r"\((?P<url>https://github\.com/(?P<repo>[\w.-]+/[\w.-]+)(?:/(?:\\.|[^)\\])*)?)\)"
    r" \(\[`@(?P<owner>[\w.-]+)`\]\(https://github\.com/[\w.-]+/?\)\)"
    r" — (?P<description>.+) · `(?P<loc>[\d,]+) LOC`"
)
# Only reviewed external resources may bypass the repository and LOC checks.
RESOURCES = {
    "https://blood-lang-book.netlify.app/": ("Learning", "jah2488"),
    "https://bloodbuilds.com": ("Developer tools", "yashdesigncode"),
}
GUIDE = re.compile(
    r"- \[(?P<name>[^\]]+)\]\((?P<url>https://[^) ]+)\)"
    r" \(\[`@(?P<owner>[\w-]+)`\]\(https://github\.com/(?P=owner)\)\)"
    r" — (?P<description>.+) · `LOC unavailable`"
)
ROW = re.compile(r"\| \[([\w.-]+/[\w.-]+)\]\(https://github\.com/\1\) \| ([\d,]+) \| ([\d,]+) \|")


def number(value):
    return int(value.replace(",", ""))


def plain(text):
    return unescape(re.sub(r"\\([\[\]()\\*_\x60])", r"\1", text.replace("`", "")))


def expand_sections(readme):
    """Expand linked categories in place so their order matches the README."""
    if len(readme.encode("utf-8")) > 500 * 1024:
        raise ValueError("README exceeds GitHub's 500 KiB display limit")
    for title in ("Web apps", "Desktop apps", "Games", "AI and coding agents",
                  "Command line", "Libraries", "Developer tools"):
        filename = title.upper().replace(" ", "_") + ".md"
        section = (SOURCE / filename).read_text(encoding="utf-8")
        rows = [line for line in section.splitlines() if line.startswith("- ")]
        link = f"## {title}\n\n[Browse all {len(rows):,} {title.lower()}]({filename})."
        if not rows or readme.count(link) != 1:
            raise ValueError(f"{filename} link or entry count is inconsistent")
        readme = readme.replace(link, f"## {title}\n\n" + "\n".join(rows))
    return readme


def build(readme, table):
    snapshot = re.search(r"Snapshot taken (\d+ \w+ \d{4})", table)
    if not snapshot:
        raise ValueError("Missing snapshot date in BLOOD_LOC.md")
    date = datetime.strptime(snapshot[1], "%d %B %Y").date().isoformat()
    counts = {}
    files = 0
    for i, line in enumerate(table.splitlines(), 1):
        if line.startswith("| ["):
            row = ROW.match(line)
            if not row or row[1].lower() in counts:
                raise ValueError(f"BLOOD_LOC.md:{i} invalid or duplicate repository")
            counts[row[1].lower()] = number(row[2])
            files += number(row[3])


    entries, categories = [], []
    for i, line in enumerate(readme.splitlines(), 1):
        if line == "## Contributing":
            break
        if line.startswith("## "):
            categories.append(line[3:].strip())
        if not line.startswith("- "):
            continue
        guide = GUIDE.fullmatch(line)
        if guide and categories and RESOURCES.get(guide["url"]) == (categories[-1], guide["owner"]):
            entries.append(dict(name=plain(guide["name"]), owner=guide["owner"], repo=None,
                                url=guide["url"], description=plain(guide["description"]),
                                category=categories[-1], loc=None))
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

    if len({entry["url"].lower() for entry in entries}) != len(entries):
        raise ValueError("Duplicate project URL")
    total = sum(counts.values())
    summary = f"**{total:,} lines** across **{files:,} Blood files** in **{len(counts):,} repositories**."
    if summary not in table.split("## ", 1)[0]:
        raise ValueError("BLOOD_LOC.md summary does not match the repository table")
    if {entry["repo"].lower() for entry in entries if entry["repo"]} != counts.keys():
        raise ValueError("README and LOC repository lists differ")
    for value, label in [(len(entries), "entries"), (len(categories), "categories"),
                         (len(counts), "repositories"), (total, "lines of Blood")]:
        if f"{value:,} {label}" not in readme.split("## ", 1)[0]:
            raise ValueError(f"README summary does not match {value:,} {label}")
    return dict(entries=entries, totalLoc=total, repoCount=len(counts),
                categories=categories, date=date)


if __name__ == "__main__":
    catalog = build(expand_sections((SOURCE / "README.md").read_text(encoding="utf-8")),
                    "\n".join((SOURCE / name).read_text(encoding="utf-8")
                              for name in ("BLOOD_LOC.md", "BLOOD_LOC_2.md")))
    output = ROOT / "public" / "catalog.json"
    output.parent.mkdir(exist_ok=True)
    output.write_text(json.dumps(catalog, ensure_ascii=False, separators=(",", ":")) + "\n",
                      encoding="utf-8")
    print(f"{len(catalog['entries'])} entries, {catalog['repoCount']} repositories, "
          f"{len(catalog['categories'])} categories, {catalog['totalLoc']:,} LOC")
