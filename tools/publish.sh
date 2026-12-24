#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
git diff --quiet HEAD -- public tools/share.html tools/share.mjs tools/artwork.webp || { echo "Commit site and artwork changes before publishing"; exit 1; }
parent=()
if git ls-remote --exit-code origin refs/heads/gh-pages >/dev/null; then
    git fetch origin gh-pages
    parent=(-p FETCH_HEAD)
fi
export CHROME="${CHROME:-$(git config --get bloodwatch.chrome || echo chromium)}"
tree=$(node tools/share.mjs --publish)
commit=$(git commit-tree "$tree" "${parent[@]}" -m "Publish $(git rev-parse --short HEAD)")
git push origin "${commit:?}:refs/heads/gh-pages"
