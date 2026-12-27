import {vault,code,reader} from './vault.js'
import {endpoint} from './cloud.js'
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
 main.dataset.screen=''
 main.replaceChildren()
 add('h1',title)
 scrollTo(0,0)
}
function button(label,fn,primary=false){
 const b=add('button',label)
 if(primary)b.className='primary'
 b.onclick=async()=>{
  b.disabled=true
  main.inert=true
  try{await fn()}catch(err){alert(err.message)}finally{b.disabled=false;main.inert=false}
 }
 return b
}
function field(label,type='text'){
 const e=add('input')
 e.type=type
 e.placeholder=label
 e.setAttribute('aria-label',label)
 e.autocomplete='off'
 if(type==='password'){
  const wrap=add('div')
  wrap.className='secret'
  wrap.append(e)
  const eye=button('Anzeigen',()=>{
   e.type=e.type==='password'?'text':'password'
   eye.textContent=e.type==='password'?'Anzeigen':'Verbergen'
  })
  eye.setAttribute('aria-label',label+' anzeigen oder verbergen')
  wrap.append(eye)
 }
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
async function persist(salt=JSON.parse(last).salt,k=key){
 const storageId=id,old=last
 const snapshot=JSON.stringify(profile)
 const recovery=profile.recovery
 const iv=random(12)
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},k,enc.encode(snapshot))
 const box={salt,iv:[...iv],data:[...new Uint8Array(data)]}
 if(recovery){
  const recoveryKey=await recoveryCipher(recovery)
  const nonce=random(12)
  const backup=await crypto.subtle.encrypt({name:'AES-GCM',iv:nonce},recoveryKey,enc.encode(snapshot))
  box.rescue={iv:[...nonce],data:[...new Uint8Array(backup)]}
 }
 const raw=JSON.stringify(box)
 if(storageId!==id||old!==last)throw Error('Profil geändert. Bitte neu öffnen.')
 if(localStorage.getItem(id)!==last)throw Error('Profil in anderem Tab geändert. Bitte neu öffnen.')
 try{localStorage.setItem(id,raw)}catch{throw Error('Speichern fehlgeschlagen. Bitte Speicherplatz prüfen.')}
 last=raw
 key=k
}
async function save(salt){
 if(profile.sync)profile.sync.dirty=true
 await persist(salt)
 if(profile.sync||profile.duel||profile.list)await refresh()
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
 if(!name)add('p','Mindestens 8 Zeichen. Merke dir das Passwort mit deinen Eltern. Richte danach einen Rettungscode ein. Nur der Spitzname bleibt sichtbar.')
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
  if(name)await refresh()
  home()
 },true)
 ;(repeat||pw).onkeydown=e=>{if(e.key==='Enter')go.click()}
 if(name){
  button('Passwort vergessen?',()=>resetScreen(name))
  button('Zurück',()=>login())
 }else if(endpoint)button('Profil von anderem Gerät holen',()=>resetScreen(null))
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
 main.dataset.screen='home'
 const mins=profile[today()]||0
 add('p','Heute gelernt · '+mins+' / 15 Minuten')
 const bar=add('progress')
 bar.max=15
 bar.value=mins
 bar.setAttribute('aria-label','Tagesziel')
 score()
 add('h2','Was möchtest du heute lernen?')
 for(const language of ['Englisch','Französisch','Latein']){
  button(language+' lernen',()=>lessons(language),language!=='Latein')
 }
 button('Wörter & Fotoimport',review)
 button('Mein Häschen & Zimmer',buddy)
 button('Sicherung & Erinnerung',settings)
 button('🏆 Wochenchallenge',challenge)
 button('Profil & Familie',account)
 if(syncStatus)add('p',syncStatus)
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
function subject(unit){
 return unit.startsWith('Englisch:')?'Englisch':unit.startsWith('Latein')?'Latein':'Französisch'
}
function lessons(language){
 page(language)
 const list=words.concat(parse(profile.custom),parse(profile.list?.text||'')).filter(w=>subject(w[0])===language)
 if(!list.length){
  add('p','Lege deine ersten Wortpaare an.')
  button('Wörter hinzufügen',()=>review(language))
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
  card(q,language,0,0)
 },true)
 button('Liste oder Foto hinzufügen',()=>review(language))
 back()
}
function countTime(){
 const elapsed=Math.floor((Date.now()-started)/1000)+(profile.seconds||0)
 profile.seconds=elapsed%60
 profile[today()]=(profile[today()]||0)+Math.floor(elapsed/60)
 started=Date.now()
}
function card(q,language,pos,right){
 const w=q[pos%q.length],reverse=Math.random()<.5
 const expected=w[reverse?1:2],foreign=reverse&&language!=='Latein'
 page('Karte '+(pos%q.length+1)+' / '+q.length)
 add('p','Richtig · '+right+' / '+pos)
 add('strong',w[reverse?2:1])
 if(!reverse&&language!=='Latein')button('Anhören',()=>{
  const voice=window.speechSynthesis?.getVoices().find(v=>v.localService&&v.lang.startsWith(language==='Englisch'?'en':'fr'))
  if(!voice)throw Error('Bitte eine lokale Stimme für '+language+' installieren.')
  const u=new SpeechSynthesisUtterance(w[1])
  u.voice=voice
  u.lang=voice.lang
  speechSynthesis.speak(u)
 })
 const answer=field(reverse?language:'Deutsch')
 answer.spellcheck=false
 answer.autocapitalize='none'
 const check=button('Antwort prüfen',async()=>{
  const a=answer.value.trim()
  if(!a)return
  const ok=[expected,...expected.split(/[;/]/)].some(o=>norm(o)===norm(a)||(!foreign&&german(o)===german(a)))
  countTime()
  if(ok){profile.hearts+=2;profile.coins++;right++}else q.push(w)
  recordAnswer(ok)
  profile.attempts=(profile.attempts||0)+1
  profile.correct=(profile.correct||0)+Number(ok)
  page(ok?'Richtig!':'Noch nicht ganz')
  add('strong',expected)
  add('p','Deine Antwort · '+a)
  if(ok&&foreign&&expected.toLowerCase()!==a.toLowerCase())add('p','Achte auch auf Artikel, Bindestriche und Akzente.')
  add('p',ok?'+2 Herzen und +1 Münze':'Diese Karte kommt später noch einmal.')
  await save()
  button('Weiter',()=>card(q,language,pos+1,right),true)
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
function readRows(raw){
 const lines=raw.replace(/^\uFEFF/,'').split(/\r?\n/).filter(x=>x.trim())
 if(!lines.length)throw Error('Leere Datei.')
 const sep=['\t','|',';',','].find(x=>lines[0].includes(x))
 if(!sep)throw Error('Zwei Spalten erforderlich.')
 const rows=lines.map((line,i)=>{
  const cells=['']
  let quoted=false
  for(let n=0;n<line.length;n++){
   const ch=line[n]
   if(ch==='"'&&quoted&&line[n+1]==='"'){cells[cells.length-1]+='"';n++}
   else if(ch==='"')quoted=!quoted
   else if(ch===sep&&!quoted)cells.push('')
   else cells[cells.length-1]+=ch
  }
  if(quoted||cells.length!==2||cells.some(x=>!x.trim()||x.includes('|')))throw Error('Bitte Zeile '+(i+1)+' prüfen.')
  return cells.map(x=>x.trim()).join(' | ')
 })
 if(/^(englisch|französisch|latein|wort|fremdsprache) \| (deutsch|übersetzung)$/i.test(rows[0]))rows.shift()
 if(!rows.length)throw Error('Keine Wortpaare gefunden.')
 return rows.join('\n')
}
function review(language='Französisch'){
 page('Wörter hinzufügen')
 const unit=select('Lektion',[...new Set(words.map(w=>w[0])),'Englisch: Eigene Lektion','Latein: Eigene Lektion'])
 unit.value=language==='Französisch'?'Au début':language+': Eigene Lektion'
 const chapter=field('Optional · Buch und Kapitel')
 chapter.maxLength=80
 add('p','Eigene Liste laden · CSV, TSV oder TXT mit zwei Spalten, Fremdsprache und Deutsch. Bitte nur freigegebene Listen verwenden.')
 button('CSV-Vorlage laden',()=>{
  const example=subject(unit.value)==='Englisch'?'a book;ein Buch':subject(unit.value)==='Latein'?'aqua;Wasser':'un livre;ein Buch'
  const url=URL.createObjectURL(new Blob(['\uFEFF'+subject(unit.value)+';Deutsch\r\n'+example+'\r\n'],{type:'text/csv;charset=utf-8'}))
  download(url,'Wortliste.csv')
  setTimeout(()=>URL.revokeObjectURL(url),30000)
 })
 const upload=field('Wortliste','file')
 upload.accept='.csv,.tsv,.txt'
 upload.onchange=async()=>{
  const f=upload.files[0]
  if(!f)return
  try{
   if(f.size>150000)throw Error('Bitte kleinere Kapitel einzeln laden.')
   const rows=readRows(await f.text())
   if(!edit.value||confirm('Bisherige Eingabe ersetzen?'))edit.value=rows
  }catch(err){alert(err.message)}
 }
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
   worker=await Tesseract.createWorker([subject(unit.value)==='Englisch'?'eng':'fra','deu'],1,{workerPath:'./worker.min.js',corePath:'./tesseract-core-lstm.wasm.js',langPath:'./',workerBlobURL:false,cacheMethod:'none'})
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
   const title=chapter.value.trim()
   if(title.includes('|'))throw Error('Kapitel ohne | eingeben.')
   return (title?subject(unit.value)+': '+title:unit.value)+'|'+parts.join('|')+'\n'
  })
  if(!pairs.length)throw Error('Bitte Wortpaare eingeben.')
  const current=new Set(profile.custom.split('\n'))
  const extra=[...new Set(pairs)].filter(line=>!current.has(line.trim())).join('')
  if(!extra)throw Error('Alle Wortpaare sind schon vorhanden.')
  const before=profile.custom
  profile.custom+=(before&&!before.endsWith('\n')?'\n':'')+extra
  try{await save()}catch(err){profile.custom=before;throw err}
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
 if(!profile.sync&&!profile.duel&&!profile.list&&!profile.publisher&&!profile.custom&&!profile.attempts&&!profile.hearts&&!profile.coins&&!profile.items&&!Object.keys(profile).some(k=>k.startsWith('min-'))){
  add('p','Android-Export oder Web-Sicherung in dieses leere Profil übernehmen')
  const file=field('Sicherung','file')
  const pw=field('Altes Passwort (nur Web)','password')
  button('Importieren',async()=>{
   if(!file.files[0])throw Error('Bitte Datei wählen.')
   const raw=await file.files[0].text()
   const p=JSON.parse(raw)
   const source=p.salt?(await unlock(raw,pw.value))[1]:validate(p)
   const imported=Object.fromEntries(Object.entries(source).filter(([k,v])=>['items','custom'].includes(k)||(/^(hearts|coins|seconds|correct|attempts|min-\d{4}-\d\d-\d\d)$/.test(k)&&Number.isSafeInteger(v)&&v>=0)))
   if(p.salt&&source.weeks)imported.weeks=source.weeks
   profile={...validate(imported),recovery:profile.recovery}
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
 button('Profil löschen',removeScreen)
}
let syncStatus='',busy=false
async function recoveryCipher(token){
 if(!/^[a-f0-9]{32}$/.test(token))throw Error('Rettungscode prüfen.')
 return crypto.subtle.importKey('raw',enc.encode(token),'AES-GCM',false,['encrypt','decrypt'])
}
function passwords(){
 const a=field('Neues Passwort','password'),b=field('Neues Passwort wiederholen','password')
 return async()=>{
  if(a.value.length<8||a.value!==b.value)throw Error('Mindestens 8 Zeichen und zweimal dasselbe Passwort eingeben.')
  const salt=[...random(16)]
  return [salt,await derive(a.value,salt)]
 }
}
function resetScreen(name){
 page(name?'Passwort zurücksetzen':'Gerät verbinden')
 const nick=name?null:field('Neuer lokaler Spitzname')
 if(nick)nick.maxLength=24
 const token=field(name?'Rettungscode':'Gerätecode','password')
 const credentials=passwords()
 button('Mit neuem Passwort öffnen',async()=>{
  const [salt,k]=await credentials()
  const t=token.value.trim()
  id=prefix+(name||nick.value.trim())
  last=localStorage.getItem(id)
  if(name){
   const rescue=JSON.parse(last).rescue
   if(!rescue)throw Error('Kein Rettungscode eingerichtet. Nutze eine Sicherung oder den Gerätecode.')
   try{
    const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(rescue.iv)},await recoveryCipher(t),new Uint8Array(rescue.data))
    profile=validate(JSON.parse(new TextDecoder().decode(clear)))
   }catch{throw Error('Rettungscode ungültig.')}
  }else{
   if(last||id===prefix)throw Error('Neuen Spitznamen wählen.')
   const {value,rev}=await (await vault(t))()
   profile={...validate(value),sync:{token:t,rev}}
  }
  await persist(salt,k)
  await refresh()
  home()
 },true)
 button('Zurück',()=>login(name||''))
}
function removeScreen(){
 page('Lokales Profil löschen?')
 add('p','Nur auf diesem Gerät. Eine Cloud-Kopie bleibt bestehen. Sichere deinen Lernstand zuerst.')
 const pw=field('Bisheriges Passwort','password')
 const nick=field('Spitzname zur Bestätigung')
 button('Endgültig löschen',async()=>{
  await unlock(last,pw.value)
  if(prefix+nick.value!==id||localStorage.getItem(id)!==last)throw Error('Name oder Profil prüfen.')
  if(confirm('Lokale Daten unwiderruflich entfernen?')){
   if(profile.duel?.local)await updateBoard(true)
   localStorage.removeItem(id)
   location.reload()
  }
 })
 back()
}
function account(){
 page('Profil & Familie')
 button('Passwort ändern',()=>{
  page('Passwort ändern')
  add('p','Gilt auf diesem Gerät. Alte Sicherungen behalten ihr bisheriges Passwort.')
  const old=field('Bisheriges Passwort','password')
  const credentials=passwords()
  button('Passwort speichern',async()=>{
   await unlock(last,old.value)
   await persist(...await credentials())
   home()
  },true)
  back()
 })
 button('Rettungscode für Eltern',async()=>{
  await confirmPassword()
  if(!profile.recovery){
   profile.recovery=code()
   await persist()
  }
  showCode('Rettungscode',profile.recovery,'Privat bei den Eltern aufbewahren. Damit lässt sich das lokale Passwort zurücksetzen.')
 })
 if(endpoint){
  button('Geräte & Sicherung',devices)
  button('Familienliste',lists)
 }else add('p','Auf diesem Gerät gespeichert. Geräteabgleich und Familienlisten sind noch nicht freigeschaltet.')
 back()
}
function confirmPassword(){
 const dialog=document.createElement('dialog')
 const form=document.createElement('form')
 form.method='dialog'
 const pw=document.createElement('input')
 pw.type='password'
 pw.placeholder='Aktuelles Passwort bestätigen'
 pw.autocomplete='current-password'
 const submit=document.createElement('button')
 submit.value='confirm'
 submit.textContent='Bestätigen'
 const cancel=document.createElement('button')
 cancel.value='cancel'
 cancel.textContent='Abbrechen'
 form.append(pw,submit,cancel)
 dialog.append(form)
 document.body.append(dialog)
 dialog.showModal()
 return new Promise((resolve,reject)=>{
  dialog.onclose=()=>{
   dialog.remove()
   if(dialog.returnValue!=='confirm')return reject(Error('Abgebrochen.'))
   unlock(last,pw.value).then(resolve,reject)
  }
 })
}
function showCode(title,value,description){
 page(title)
 add('p',description)
 add('strong',value)
 button('Kopieren',()=>navigator.clipboard.writeText(value))
 back()
}
function snapshot(){
 const {sync,recovery,...data}=profile
 if(data.duel?.local)delete data.duel
 return data
}
async function syncProfile(){
 const s=profile.sync
 if(!s)return
 const access=await vault(s.token)
 const remote=await access()
 if(remote.rev!==s.rev){
  if(s.dirty){
   syncStatus='Zwei Lernstände vorhanden. Unter Geräte & Sicherung auswählen.'
   return
  }
  profile={...validate(remote.value),recovery:profile.recovery,sync:{token:s.token,rev:remote.rev}}
  await persist()
 }else if(s.dirty){
  const saved=await access(s.rev,snapshot())
  s.rev=saved.rev
  s.dirty=false
  await persist()
 }
}
async function refresh(){
 if(busy||!profile)return
 busy=true
 syncStatus=''
 try{
  if(profile.sync)await syncProfile()
  if(syncStatus)return
  if(profile.list){
   const list=profile.list
   const {value}=await (await vault(list.token,true))()
   parse(value.text)
   if(list.text!==value.text){list.text=value.text;await persist()}
  }
  if(profile.duel)await updateBoard()
  if(!syncStatus&&profile.sync)syncStatus='Geräte abgeglichen'
 }catch{syncStatus='Abgleich ausstehend. Lokale Daten bleiben erhalten.'}
 finally{busy=false}
}
function devices(){
 page('Geräte & Sicherung')
 add('p',syncStatus||'Nur nach Einrichtung werden Wörter und Lernstand verschlüsselt synchronisiert. Fotos und lokale Passwörter bleiben hier.')
 const s=profile.sync
 if(!s){
  const admin=field('Einrichtungscode der Eltern','password')
  button('Synchronisierung einschalten',async()=>{
   const token=code()
   const result=await (await vault(token))(0,snapshot(),admin.value.trim())
   profile.sync={token,rev:result.rev}
   await persist()
   showCode('Gerätecode',token,'Privat verwahren. Dieser Code gibt vollen Zugriff auf den Lernstand. Auf dem zweiten Gerät „Profil von anderem Gerät holen“ wählen.')
  })
 }else{
  button('Gerätecode anzeigen',async()=>{
   await confirmPassword()
   showCode('Gerätecode',s.token,'Nur für eigene Geräte. Gewährt Zugriff auf den gesamten synchronisierten Lernstand.')
  })
  button('Jetzt abgleichen',async()=>{await refresh();home()})
  button('Versionen prüfen',async()=>{
   const access=await vault(s.token)
   const remote=await access()
   page('Gesicherte Versionen')
   add('p','Vor einem Wechsel die lokale Kopie unter Sicherung & Erinnerung herunterladen.')
   for(const [label,data] of [['Aktuell',remote.value],['Vorher',remote.previous]]){
    if(!data)continue
    validate(data)
    button(label+' · '+data.hearts+' Herzen · '+parse(data.custom).length+' eigene Wörter',async()=>{
     if(!confirm('Lokalen Stand ersetzen und diese Version für alle Geräte verwenden?'))return
     profile={...data,recovery:profile.recovery,sync:{token:s.token,rev:remote.rev}}
     await save()
     home()
    })
   }
   button('Lokalen Stand für alle übernehmen',async()=>{
    if(!confirm('Die zentrale Version überschreiben?'))return
    s.rev=remote.rev
    await save()
    home()
   })
   back()
  })
  button('Nur dieses Gerät trennen',async()=>{
   delete profile.sync
   await persist()
   syncStatus=''
   home()
  })
  button('Zentrale Profilkopie löschen',async()=>{
   await confirmPassword()
   if(!confirm('Beide zentralen Profilversionen löschen? Die lokalen Geräte behalten ihre Kopien.'))return
   await (await vault(s.token))(-s.rev,{})
   delete profile.sync
   await persist()
   syncStatus=''
   home()
  })
 }
 back()
}
function lists(){
 page('Familienliste')
 add('p','Es werden nur die hier ausgewählten eigenen Wörter geteilt. Wer den Lesecode kennt, kann alle künftigen Versionen lesen.')
 const text=add('textarea')
 text.rows=6
 text.value=profile.custom
 text.placeholder='Lektion | Wort | Übersetzung'
 const admin=profile.publisher?null:field('Einrichtungscode der Eltern','password')
 button('Liste veröffentlichen',async()=>{
  const value=text.value.trim()
  if(!parse(value).length)throw Error('Bitte Wortpaare eintragen.')
  const token=profile.publisher||code(),access=await vault(token)
  const rev=profile.publisher?(await access()).rev:0
  if(!confirm('Diese Wörter für alle mit Lesecode freigeben?'))return
  await access(rev,{text:value},admin?.value.trim())
  profile.publisher=token
  await save()
  showCode('Lesecode',await reader(token),'Mit der Familie teilen. Nur diese Wortliste ist sichtbar.')
 })
 if(profile.publisher){
  button('Lesecode anzeigen',async()=>showCode('Lesecode',await reader(profile.publisher),'Nur diese Wortliste ist sichtbar.'))
  button('Freigabe beenden',async()=>{
   if(!confirm('Liste vom Server löschen? Bereits geladene Kopien bleiben auf den Geräten.'))return
   const access=await vault(profile.publisher)
   await access(-(await access()).rev,{})
   delete profile.publisher
   await save()
   home()
  })
 }
 const token=field('Lesecode','password')
 button('Liste abonnieren',async()=>{
  const t=token.value.trim()
  const {value}=await (await vault(t,true))()
  parse(value.text)
  profile.list={token:t,text:value.text}
  await save()
  home()
 })
 if(profile.list)button('Abo entfernen',async()=>{delete profile.list;await save();home()})
 back()
}
function week(offset=0){
 const d=new Date()
 d.setHours(12,0,0,0)
 d.setDate(d.getDate()-(d.getDay()+6)%7+offset*7)
 return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,'0')).join('-')
}
function recordAnswer(ok){
 const w=week()
 profile.weeks??={}
 const stats=profile.weeks[w]??={right:0,total:0,days:[]}
 stats.total++
 const date=today().slice(4)
 stats.daily??={}
 if(ok){
  stats.right++
  stats.daily[date]=(stats.daily[date]||0)+1
 }
 if(!stats.days.includes(date))stats.days.push(date)
}
function summary(){
 const s=profile.weeks?.[week()]
 return {week:week(),points:Object.values(s?.daily||{}).reduce((a,b)=>a+Math.min(10,b),0),right:s?.right||0,total:s?.total||0,days:s?.days.length||0}
}
function medals(s){
 return [s.right>=10?'⭐ Wortstern':'',s.days>=3?'🌱 Ausdauer':'',s.right>=30?'🏅 Wortprofi':''].filter(Boolean).join(' ')
}
let board=null
async function updateBoard(leaving=false){
 const d=profile.duel,access=await vault(d.token,false,d.local)
 for(let i=0;i<3;i++){
  const {value,rev}=await access()
  if(!Array.isArray(value.players))throw Error('Kein Duellcode.')
  const players=value.players
  const idx=players.findIndex(x=>x.id===d.id)
  if(leaving){
   if(idx<0)return
   players.splice(idx,1)
  }else{
   if(idx<0&&players.some(p=>p.name===d.name))throw Error('Wähle ein anderes Tier.')
   if(idx<0&&players.length>=2)throw Error('Dieses Duell ist schon voll.')
   const entry={id:d.id,name:d.name,...summary()}
   if(idx>=0&&JSON.stringify(players[idx])===JSON.stringify(entry)){board=players;return}
   if(idx>=0)players[idx]=entry
   else players.push(entry)
  }
  try{
   await access(players.length?rev:-rev,value)
   board=players
   return
  }catch(err){if(i===2)throw err}
 }
}
function challenge(){
 page('🏆 Wochenchallenge')
 const me=summary()
 add('p','Alle Sprachen zählen zusammen. Pro Tag bringen bis zu zehn richtige Antworten je einen Punkt.')
 add('p','Seit Montag · '+me.days+' Lerntage · '+me.right+' von '+me.total+' richtig · '+me.points+' Punkte')
 add('strong',medals(me)||'Noch '+(10-me.right)+' richtige Antworten bis zum Stern')
 add('p','⭐ 10 richtige Antworten · 🌱 3 Lerntage · 🏅 30 richtige Antworten')
 const earned=Object.entries(profile.weeks||{}).filter(([w])=>w!==week()).map(([w,s])=>[w,medals({...s,days:s.days.length})]).filter(([,m])=>m)
 if(earned.length)add('p','Deine Sammlung · '+earned.map(x=>x.join(' ')).join(' · '))
 if(!endpoint||profile.duel?.local)add('p','Lokales Duell · beide Profile müssen denselben Browser auf diesem Gerät nutzen.')
 add('p','Freiwilliges Zweierduell. Geteilt werden nur Tiername, Lerntage und die Anzahl richtiger und versuchter Antworten dieser Woche. Wer den Duellcode kennt, kann die Wertung sehen und ändern.')
 if(profile.duel){
  if(board){
   const scores=board.map(s=>s.week===week()?s:{...s,right:0,total:0,days:0,points:0})
   const best=Math.max(...scores.map(s=>s.points))
   for(const s of scores){
    const cup=scores.length===2&&best>0&&s.points===best?'🏆 ':''
    add('p',cup+s.name+' · '+s.days+(s.days===1?' Lerntag · ':' Lerntage · ')+s.right+' / '+s.total+' richtig · '+s.points+(s.points===1?' Punkt ':' Punkte ')+medals(s))
   }
   add('p',scores.length<2?'Warte auf die zweite Person.':'Der Wanderpokal geht an die meisten Punkte. Bei Gleichstand bekommen ihn beide. Montags startet die nächste Runde.')
  }
  if(syncStatus)add('p',syncStatus)
  button('Wertung aktualisieren',async()=>{await refresh();challenge()})
  button('Duellcode anzeigen',()=>showCode('Duellcode',profile.duel.token,'Nur der zweiten Person geben.'))
  button('Duell verlassen',async()=>{
   await updateBoard(true)
   delete profile.duel
   board=null
   await save()
   home()
  })
 }else{
  const animal=select('Tiername',['Fuchs','Hase','Delfin','Panda','Eule','Koala'])
  const invite=field(endpoint?'Duellcode oder Einrichtungscode':'Duellcode','password')
  async function join(create){
   const token=create?code():invite.value.trim()
   if(create)await (await vault(token,false,!endpoint))(0,{players:[]},invite.value.trim())
   profile.duel={local:!endpoint,name:animal.value,token,id:code()}
   try{await updateBoard()}catch(err){delete profile.duel;throw err}
   await save()
   challenge()
  }
  button('Mit Duellcode beitreten',()=>join(false))
  button(endpoint?'Mit Elterncode Duell starten':'Lokales Duell starten',()=>join(true))
 }
 back()
}

async function resume(){
 if(main.dataset.screen!=='home'||main.inert||busy||!endpoint||!profile||(!profile.sync&&!profile.duel&&!profile.list))return
 main.inert=true
 try{await refresh();home()}finally{main.inert=false}
}
window.addEventListener('online',resume)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)resume()})
try{
 if(!crypto.subtle)throw Error()
 const response=await fetch('./francais.txt')
 if(!response.ok)throw Error()
 const english=await fetch('./english.txt')
 if(!english.ok)throw Error()
 words=parse(await response.text()).concat(parse(await english.text()))
 window.speechSynthesis?.getVoices()
 login()
 if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>add('p','Offline-Modus nicht verfügbar.'))
}catch{page('Bitte Speicher erlauben und über HTTPS neu laden.')}
