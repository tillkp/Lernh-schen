const main=document.querySelector('main')
const enc=new TextEncoder()
const random=n=>crypto.getRandomValues(new Uint8Array(n))
const prefix='lernhaeschen-v1/'
let profile,key,id,last,words,started
function add(tag,text=''){
 const e=document.createElement(tag)
 e.textContent=text
 main.append(e)
 return e
}
function page(title){
 main.replaceChildren()
 add('h1',title)
 scrollTo(0,0)
}
function button(label,fn,primary=false){
 const b=add('button',label)
 if(primary)b.className='primary'
 b.onclick=async()=>{
  b.disabled=true
  try{await fn()}catch(err){alert(err.message)}finally{b.disabled=false}
 }
 return b
}
function field(label,type='text'){
 const e=add('input')
 e.type=type
 e.placeholder=label
 e.setAttribute('aria-label',label)
 e.autocomplete='off'
 return e
}
function select(label,values){
 const s=add('select')
 s.setAttribute('aria-label',label)
 values.forEach(v=>s.add(new Option(v,v)))
 return s
}
const parse=s=>s.split('\n').filter(Boolean).map(line=>{
 const match=line.match(/^([^|]+)\|([^|]+)\|(.+)$/)
 if(!match)throw Error('Ungültiges Wortpaar')
 return match.slice(1)
})
function validate(p){
 if(!p||typeof p.custom!=='string'||typeof p.items!=='string'||!Number.isSafeInteger(p.hearts)||!Number.isSafeInteger(p.coins))throw Error('Unbekannte Sicherung')
 parse(p.custom)
 return p
}
async function derive(password,salt){
 const base=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',salt:new Uint8Array(salt),iterations:600000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
async function unlock(raw,password){
 const {salt,iv,data}=JSON.parse(raw)
 const k=await derive(password,salt)
 try{
  const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(iv)},k,new Uint8Array(data))
  return [k,validate(JSON.parse(new TextDecoder().decode(bytes)))]
 }catch{throw Error('Passwort falsch oder Sicherung beschädigt.')}
}
async function save(salt=JSON.parse(last).salt){
 const iv=random(12)
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify(profile)))
 const raw=JSON.stringify({salt,iv:[...iv],data:[...new Uint8Array(data)]})
 if(localStorage.getItem(id)!==last)throw Error('Profil in anderem Tab geändert. Bitte neu öffnen.')
 try{localStorage.setItem(id,raw)}catch{throw Error('Speichern fehlgeschlagen. Bitte Speicherplatz prüfen.')}
 last=raw
}
function login(name=''){
 page(name?'Profil öffnen':'Willkommen!')
 if(!name){
  add('p','Wähle ein Profil oder starte bei null.')
  for(const k of Object.keys(localStorage).filter(k=>k.startsWith(prefix))){
   button(k.slice(prefix.length),()=>login(k.slice(prefix.length)))
  }
 }
 const nick=name?add('p',name):field('Spitzname ohne echten Namen')
 if(!name)nick.maxLength=24
 const pw=field('Passwort','password')
 const repeat=name?null:field('Passwort wiederholen','password')
 if(!name)add('p','Mindestens 8 Zeichen. Merke dir das Passwort mit deinen Eltern. Es lässt sich nicht zurücksetzen. Nur der Spitzname bleibt sichtbar.')
 const go=button(name?'Öffnen':'Neues Profil anlegen',async()=>{
  id=prefix+(name||nick.value.trim())
  last=localStorage.getItem(id)
  if(name){
   ;[key,profile]=await unlock(last,pw.value)
  }else{
   if(id===prefix||last)throw Error('Bitte einen neuen Spitznamen wählen.')
   if(pw.value.length<8||pw.value!==repeat.value)throw Error('Beide Passwörter müssen übereinstimmen und mindestens 8 Zeichen haben.')
   profile={custom:'',items:'',hearts:0,coins:0}
   const salt=[...random(16)]
   key=await derive(pw.value,salt)
   await save(salt)
  }
  home()
 },true)
 ;(repeat||pw).onkeydown=e=>{if(e.key==='Enter')go.click()}
 if(name)button('Zurück',()=>login())
}
function today(){
 const d=new Date()
 return 'min-'+[d.getFullYear(),d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,'0')).join('-')
}
function score(){
 add('p','💗 '+profile.hearts+' Herzen  ·  🪙 '+profile.coins+(profile.coins===1?' Münze':' Münzen'))
}
function home(){
 page('Hallo, '+id.slice(prefix.length)+'!')
 const mins=profile[today()]||0
 add('p','Heute gelernt · '+mins+' / 15 Minuten')
 const bar=add('progress')
 bar.max=15
 bar.value=mins
 bar.setAttribute('aria-label','Tagesziel')
 score()
 button('Französisch lernen',()=>lessons(false),true)
 button('Latein lernen',()=>lessons(true),true)
 button('Wörter & Fotoimport',review)
 button('Mein Häschen & Zimmer',buddy)
 button('Sicherung & Erinnerung',settings)
 button('Profil sperren',()=>location.reload())
}
function back(){button('Zurück',home)}
function norm(s){
 return s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ß','ss').replace(/[.!?’']/g,'').replace(/\s*\/\s*/g,'/').replace(/\s*-\s*/g,'').replace(/\s+/g,' ').trim()
}
function german(s){
 const n=norm(s).replace(/^(ein|eine|einen|einem|einer|eines|der|die|das|den|dem|des)\s+/,'')
 return [['opa','grossvater','grosspapa'],['oma','grossmutter','grossmama'],['mama','mutti','mutter'],['papa','vati','vater'],['fussball','fussballspielen']].find(g=>g.includes(n))?.[0]||n
}
function lessons(latin){
 page(latin?'Latein':'Französisch')
 const list=words.concat(parse(profile.custom)).filter(w=>w[0].startsWith('Latein')===latin)
 if(!list.length){
  add('p','Lege deine ersten Wortpaare an.')
  button('Wörter hinzufügen',()=>review(true))
  return back()
 }
 const unit=select('Lektion',['Alle Lektionen',...new Set(list.map(w=>w[0]))])
 button('Lernen starten',()=>{
  const q=list.filter(w=>!unit.selectedIndex||w[0]===unit.value)
  for(let i=q.length-1;i>0;i--){
   const j=Math.floor(Math.random()*(i+1))
   ;[q[i],q[j]]=[q[j],q[i]]
  }
  started=Date.now()
  card(q,latin,0,0)
 },true)
 back()
}
function countTime(){
 const elapsed=Math.floor((Date.now()-started)/1000)+(profile.seconds||0)
 profile.seconds=elapsed%60
 profile[today()]=(profile[today()]||0)+Math.floor(elapsed/60)
 started=Date.now()
}
function card(q,latin,pos,right){
 const w=q[pos%q.length],reverse=Math.random()<.5
 const expected=w[reverse?1:2],french=reverse&&!latin
 page('Karte '+(pos%q.length+1)+' / '+q.length)
 add('p','Richtig · '+right+' / '+pos)
 add('strong',w[reverse?2:1])
 if(!reverse&&!latin)button('Anhören',()=>{
  const voice=window.speechSynthesis?.getVoices().find(v=>v.localService&&v.lang.startsWith('fr'))
  if(!voice)throw Error('Bitte eine lokale französische Stimme installieren.')
  const u=new SpeechSynthesisUtterance(w[1])
  u.voice=voice
  u.lang=voice.lang
  speechSynthesis.speak(u)
 })
 const answer=field(reverse?(latin?'Latein':'Französisch'):'Deutsch')
 answer.spellcheck=false
 answer.autocapitalize='none'
 const check=button('Antwort prüfen',async()=>{
  const a=answer.value.trim()
  if(!a)return
  const ok=[expected,...expected.split(/[;/]/)].some(o=>norm(o)===norm(a)||(!french&&german(o)===german(a)))
  countTime()
  if(ok){profile.hearts+=2;profile.coins++;right++}else q.push(w)
  profile.attempts=(profile.attempts||0)+1
  profile.correct=(profile.correct||0)+Number(ok)
  page(ok?'Richtig!':'Noch nicht ganz')
  add('strong',expected)
  add('p','Deine Antwort · '+a)
  if(ok&&french&&expected.toLowerCase()!==a.toLowerCase())add('p','Achte auch auf Artikel, Bindestriche und Akzente.')
  add('p',ok?'+2 Herzen und +1 Münze':'Diese Karte kommt später noch einmal.')
  await save()
  button('Weiter',()=>card(q,latin,pos+1,right),true)
  button('Beenden',home)
 },true)
 answer.onkeydown=e=>{if(e.key==='Enter')check.click()}
 button('Lernen beenden',async()=>{countTime();await save();home()})
}
function buddy(){
 page('Mein Häschen')
 const items=['🎀 Rosa Schleife','🌷 Blumentopf','⭐ Sternenlampe','☁️ Wolkenkissen']
 const owned=i=>profile.items.includes(','+i+',')
 add('strong','🐰 '+items.filter((_,i)=>owned(i)).map(v=>v.split(' ')[0]).join(' '))
 score()
 add('p','Dein Häschen bleibt auch in Lernpausen glücklich.')
 items.forEach((v,i)=>{
  const price=[10,20,25,30][i]
  button(v+(owned(i)?' ✓':' · '+price+' 🪙'),async()=>{
   if(profile.coins<price)throw Error('Noch nicht genug Münzen.')
   profile.coins-=price
   profile.items+=','+i+','
   await save()
   buddy()
  }).disabled=owned(i)
 })
 back()
}
function review(latin=false){
 page('Wörter hinzufügen')
 const unit=select('Lektion',[...new Set(words.map(w=>w[0])),'Latein: Eigene Lektion'])
 if(latin)unit.selectedIndex=unit.length-1
 add('p','Eine Zeile pro Wortpaar. Prüfe den erkannten Text vor dem Speichern.')
 const edit=add('textarea')
 edit.rows=6
 edit.placeholder='bonjour | Guten Tag'
 const file=field('Foto','file')
 file.accept='image/*'
 const status=add('p','Das Foto bleibt auf diesem Gerät.')
 const raw=add('details')
 addRaw('summary','Erkannten Text anzeigen')
 const result=addRaw('pre','')
 function addRaw(tag,value){
  const node=document.createElement(tag)
  node.textContent=value
  raw.append(node)
  return node
 }
 file.onchange=async()=>{
  const image=file.files[0]
  if(!image)return
  file.disabled=true
  status.textContent='Foto wird gelesen …'
  let worker
  try{
   worker=await Tesseract.createWorker(['fra','deu'],1,{workerPath:'./worker.min.js',corePath:'./tesseract-core-lstm.wasm.js',langPath:'./',workerBlobURL:false,cacheMethod:'none'})
   result.textContent=(await worker.recognize(image)).data.text
   status.textContent='Erkennung abgeschlossen'
   raw.open=true
  }catch{status.textContent='Erkennung fehlgeschlagen. Bitte von Hand eingeben.'}
  finally{worker?.terminate();file.disabled=false}
 }
 button('Erkannten Text übernehmen',()=>{edit.value+=result.textContent})
 button('Wortpaare speichern',async()=>{
  const pairs=edit.value.trim().split('\n').filter(l=>l.trim()).map(line=>{
   const parts=line.split('|').map(v=>v.trim())
   if(parts.length!==2||parts.some(v=>!v))throw Error('Bitte jede Zeile als Wort | Übersetzung eingeben.')
   return unit.value+'|'+parts.join('|')+'\n'
  })
  if(!pairs.length)throw Error('Bitte Wortpaare eingeben.')
  profile.custom+=pairs.join('')
  await save()
  home()
 },true)
 back()
}
function download(url,name){
 const link=document.createElement('a')
 link.href=url
 link.download=name
 link.click()
}
function settings(){
 page('Mein Lernstand')
 add('p','Richtig in der Web-App · '+(profile.correct||0)+' / '+(profile.attempts||0))
 button('Verschlüsselte Kopie sichern',()=>{
  const url=URL.createObjectURL(new Blob([last],{type:'application/json'}))
  download(url,'lernhaeschen.backup.json')
  setTimeout(()=>URL.revokeObjectURL(url),30000)
 })
 if(!profile.custom&&!profile.attempts&&!profile.hearts&&!profile.coins&&!profile.items&&!Object.keys(profile).some(k=>k.startsWith('min-'))){
  add('p','Android-Export oder Web-Sicherung in dieses leere Profil übernehmen')
  const file=field('Sicherung','file')
  const pw=field('Altes Passwort (nur Web)','password')
  button('Importieren',async()=>{
   if(!file.files[0])throw Error('Bitte Datei wählen.')
   const raw=await file.files[0].text()
   const p=JSON.parse(raw)
   const source=p.salt?(await unlock(raw,pw.value))[1]:validate(p)
   const imported=Object.fromEntries(Object.entries(source).filter(([k,v])=>['items','custom'].includes(k)||(/^(hearts|coins|seconds|correct|attempts|min-\d{4}-\d\d-\d\d)$/.test(k)&&Number.isSafeInteger(v)&&v>=0)))
   profile=validate(imported)
   await save()
   home()
  })
 }
 add('p','Für die tägliche Erinnerung um 15 Uhr öffne die Datei im Kalender. Prüfe dort die Benachrichtigung.')
 button('Kalenderdatei laden',()=>download('./lernen.ics','lernen.ics'))
 button('Erinnerung testen',async()=>{
  if(!window.Notification||await Notification.requestPermission()!=='granted')return alert('Zeit für 15 Minuten Vokabeln!')
  await (await navigator.serviceWorker.ready).showNotification('Zeit für 15 Minuten Vokabeln!')
 })
 back()
 button('Profil löschen',()=>{
  if(confirm('Dieses Profil und alle seine Daten auf diesem Gerät endgültig löschen?')){
   localStorage.removeItem(id)
   location.reload()
  }
 })
}
try{
 if(!crypto.subtle)throw Error()
 const response=await fetch('./francais.txt')
 if(!response.ok)throw Error()
 words=parse(await response.text())
 window.speechSynthesis?.getVoices()
 login()
 if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>add('p','Offline-Modus nicht verfügbar.'))
}catch{page('Bitte Speicher erlauben und über HTTPS neu laden.')}
