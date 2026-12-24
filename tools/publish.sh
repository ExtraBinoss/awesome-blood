#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
git diff --quiet HEAD -- public || { echo "Commit public/ changes before publishing"; exit 1; }
parent=()
if git ls-remote --exit-code origin refs/heads/gh-pages >/dev/null; then
    git fetch origin gh-pages
    parent=(-p FETCH_HEAD)
fi
tree=$(git rev-parse HEAD:public)
commit=$(git commit-tree "$tree" "${parent[@]}" -m "Publish $(git rev-parse --short HEAD)")
git push origin "${commit:?}:refs/heads/gh-pages"
