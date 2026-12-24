#!/usr/bin/env bash
# Build the browser surface with the compiler and UI package from the same release.
set -euo pipefail
cd "$(dirname "$0")/.."
version=0.0.22
cache="${XDG_CACHE_HOME:-$HOME/.cache}/blood-watch"
mkdir -p "$cache" .blood public

fetch() {
    local archive="$cache/$1" url="$2" digest="$3"
    if [[ ! -f "$archive" ]]; then
        curl -fLsS --retry 3 "$url" -o "$archive.part"
        mv "$archive.part" "$archive"
    fi
    local check=(sha256sum)
    if ! command -v sha256sum >/dev/null; then check=(shasum -a 256); fi
    printf '%s  %s\n' "$digest" "$archive" | "${check[@]}" -c -
}

export BLOOD_TOOLCHAIN=local BLOOD_TOOLCHAIN_AUTO=0
compiler="${BLOOD:-$cache/blood}"
if [[ -z "${BLOOD:-}" && ! -x "$compiler" && "$(blood --version 2>/dev/null || true)" == "blood $version "* ]]; then
    compiler=blood
fi
if [[ -z "${BLOOD:-}" && "$compiler" == "$cache/blood" && ! -x "$compiler" ]]; then
    if [[ "$(uname -sm)" != 'Linux x86_64' ]]; then
        echo "Set BLOOD to the path of a Blood $version compiler." >&2
        exit 1
    fi
    file="blood-$version-linux-x86_64.tar.gz"
    fetch "$file" "https://github.com/anomalyco/blood/releases/download/v$version/$file" \
        f2189452575967f00d754e8a9c67dc6a915f9d8e8110b65514dcf52547e20b7b
    tar -xzf "$cache/$file" -C "$cache"
fi
if [[ "$("$compiler" --version)" != "blood $version "* ]]; then
    echo "Expected Blood $version. Set BLOOD to the correct compiler." >&2
    exit 1
fi

if [[ -z "${BLOOD_WASM_LD:-}" ]] && ! command -v wasm-ld >/dev/null; then
    if command -v rustc >/dev/null; then
        export BLOOD_WASM_LD="$(rustc --print target-libdir)/../bin/gcc-ld/wasm-ld"
    fi
    if [[ ! -x "${BLOOD_WASM_LD:-}" ]]; then
        echo 'Install LLVM lld or set BLOOD_WASM_LD to wasm-ld.' >&2
        exit 1
    fi
fi

if [[ ! -e "pkg/.release-$version" ]]; then
    fetch "blood-$version-source.tar.gz" "https://codeload.github.com/anomalyco/blood/tar.gz/refs/tags/v$version" \
        ea5e116076cce0174282de8d9c7b2ba24ef6f4e2511085ef8c5291ae9c4f0fcb
    tar -xzf "$cache/blood-$version-source.tar.gz" --strip-components=1 "blood-$version"/pkg/{ui,verify,abi}
    touch "pkg/.release-$version"
fi
"$compiler" --db .blood/db load .
"$compiler" --db .blood/db build watch --emit cdylib --target wasm32-unknown-unknown -o public/watch.wasm

# Opt in with WASMSHAKE=/path/to/wasmshake. Keep every exported function.
if [[ -n "${WASMSHAKE:-}" ]]; then
    "$WASMSHAKE" shake public/watch.wasm -o .blood/static.wasm --static-only
    "$WASMSHAKE" verify-shake public/watch.wasm .blood/static.wasm
    mv .blood/static.wasm public/watch.wasm
fi
