const files=['./','index.html','app.js','vault.js','cloud.js','style.css','app.webmanifest','192.png','512.png','lernen.ics','francais.txt','english.txt','eng.traineddata.gz','worker.min.js','tesseract.min.js','tesseract-core-lstm.wasm.js','fra.traineddata.gz','deu.traineddata.gz']
self.oninstall=e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(files.map(f=>new Request(new URL(f,self.location),{cache:'reload'})))))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('bunny-')&&k!==cacheName).map(k=>caches.delete(k)))))
self.onfetch=e=>{
 if(files.some(f=>new URL(f,self.location).href===e.request.url))
 e.respondWith(caches.open(cacheName).then(c=>c.match(e.request)).then(r=>r||fetch(e.request)))
}
