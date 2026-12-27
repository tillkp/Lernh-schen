#!/bin/bash
set -eu
mkdir dist
cp web/{index.html,style.css,english.txt,vault.js,cloud.js,app.js,app.webmanifest,192.png,512.png,lernen.ics} app/src/main/assets/francais.txt dist/
cp node_modules/tesseract.js/dist/{worker.min.js,tesseract.min.js} node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js node_modules/@tesseract.js-data/{fra,deu,eng}/4.0.0_best_int/*.gz dist/
cat node_modules/tesseract.js-core/LICENSE node_modules/tesseract.js/dist/*.LICENSE.txt > dist/licenses.txt
echo 'Tesseract language data fra/deu/eng © Tesseract contributors, Apache-2.0 https://github.com/tesseract-ocr/tessdata_fast' >> dist/licenses.txt
cd dist
echo "const cacheName='bunny-$(sha256sum * ../web/sw.js | sha256sum | cut -c1-16)'" > sw.js
cat ../web/sw.js >> sw.js
