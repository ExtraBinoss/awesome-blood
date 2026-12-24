# Blood Watch

[Open Blood Watch](https://extrabinoss.github.io/blood-watch/) · [Submit a project](https://github.com/ExtraBinoss/awesome-blood/issues/new?template=submit.yml)

A searchable directory built from [Awesome Blood](https://github.com/ExtraBinoss/awesome-blood). The snapshot date is displayed in the footer. The code counts cover entire repositories and shared repositories count once toward the total. The default order puts additional projects from shared repositories at the end. Bar lengths use a square root scale.

## Run locally

Serve the checked-in site with `python3 -m http.server 8080 -d public`. Open http://localhost:8080. No backend or API token is needed. Avatars load from GitHub as projects enter the viewport.

## Rebuild

- Run `./tools/wasm.sh` with Bash, curl, tar and wasm-ld available. The script downloads the pinned Blood 0.0.22 compiler on Linux x86-64 and matching packages. Set BLOOD to an installed 0.0.22 compiler on other platforms.
- Optionally set WASMSHAKE to a [wasmshake](https://github.com/sudo-kw/wasmshake) executable to run static optimization and verification.
- Refresh the snapshot with `python3 tools/catalog.py` from a sibling awesome-blood checkout containing README.md and BLOOD_LOC.md.
- Run `node tools/share.mjs` to preview the social image and metadata locally. Set `CHROME` to a Chromium executable if it is not on PATH as `chromium`.
- To save a local browser path for future deployments, run `git config bloodwatch.chrome /path/to/chromium`.
- Commit the updated catalog and run `./tools/publish.sh`. The script renders a fresh 1200 × 630 PNG from the committed snapshot with Node.js and headless Chromium, versions its Open Graph URL by content hash, and publishes to gh-pages. Discord may cache previously posted links.

## Rendering

Blood compiles to wasm32-unknown-unknown. The module owns search, sorting, category counts, pagination, layout state, the directory markup and project rows. The matching pkg/ui package supplies ui.Choice for the layout and sort controls. The browser bridge loads the module and catalog, binds events and projects the result into the DOM. CSS provides layout, grain and motion, respecting reduced motion preferences.

Anton and IBM Plex Mono are distributed under their included licenses. The heart engraving was generated for this project.
