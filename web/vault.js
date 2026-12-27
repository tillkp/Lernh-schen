import {endpoint} from './cloud.js'
const encoder=new TextEncoder()
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
const hash=async s=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(s))))
export const code=()=>hex(crypto.getRandomValues(new Uint8Array(16)))
export const reader=async owner=>(await hash('view:'+owner)).slice(0,32)
const base64=bytes=>{
 let s=''
 for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.slice(i,i+8192))
 return btoa(s)
}
export async function vault(secret,readOnly=false,local=false){
 if(!/^[a-f0-9]{32}$/.test(secret))throw Error('Code prüfen (32 Zeichen).')
 const view=readOnly?secret:await reader(secret)
 const key=await crypto.subtle.importKey('raw',encoder.encode(await hash('data:'+view)).slice(0,32),'AES-GCM',false,['encrypt','decrypt'])
 const r=await hash('read:'+view),w=readOnly?null:await hash('write:'+secret)
 const decode=async s=>{
  const bytes=Uint8Array.from(atob(s),x=>x.charCodeAt(0))
  const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12))
  return JSON.parse(new TextDecoder().decode(raw))
 }
 return async function access(v=0,value,admin){
  if(!endpoint&&!local)throw Error('Datenbank noch nicht verbunden.')
  let b=null
  if(value!==undefined){
   if(readOnly)throw Error('Nur Lesen erlaubt.')
   const iv=crypto.getRandomValues(new Uint8Array(12))
   const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,encoder.encode(JSON.stringify(value)))
   b=base64(iv)+base64(new Uint8Array(data))
   if(b.length>600000)throw Error('Zu groß für die Synchronisierung. Bitte lokal sichern.')
  }
  if(local){
   const slot='bunny-duel/'+r
   const old=JSON.parse(localStorage.getItem(slot))
   if(b===null){
    if(!old)throw Error('Duellcode auf diesem Gerät nicht gefunden.')
    return {rev:old.rev,value:await decode(old.body)}
   }
   if(Math.abs(v)!==(old?.rev||0))throw Error('Wertung geändert. Bitte erneut versuchen.')
   if(v<0)localStorage.removeItem(slot)
   else localStorage.setItem(slot,JSON.stringify({rev:v+1,body:b}))
   return {rev:v+1,value}
  }
  const resp=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({r,w,v,b,admin}),credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)})
  if(!resp.ok)throw Error(resp.status===409?'Code oder Version prüfen.':resp.status===403?'Elterncode prüfen.':'Datenbank nicht erreichbar.')
  const record=await resp.json()
  return {rev:record.rev,value:await decode(record.body),previous:record.previous?await decode(record.previous):null}
 }
}
