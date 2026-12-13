#!/bin/sh
# Ship PGlite's filesystem bundle gzip-compressed under a .bin name (artifact hosting only serves known file types, so it uses a .wasm name).
set -e
rm -f dist-preview/assets/*.data dist-preview/assets/nodefs-*.js
gzip -9 -c node_modules/@electric-sql/pglite/dist/pglite.data > dist-preview/assets/pglite-fs.gz.wasm
