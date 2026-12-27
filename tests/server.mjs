import http from 'node:http'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
import {handle} from '../supabase/functions/family/handler.mjs'
const db=new PGlite()
await db.exec('create role anon;create role authenticated;create role service_role;')
await db.exec(await readFile('supabase/migration.sql','utf8'))
for(const role of ['anon','authenticated']){
 await db.exec('set role '+role)
 await assert.rejects(db.query('select public.bunny_store(null,null,0,null,false)'),/permission denied/)
 await assert.rejects(db.query('select * from bunny_private.vault'),/permission denied/)
 await db.exec('reset role')
}
await db.exec('set role service_role')
const rpc=async({r,w,v,b,provision})=>(await db.query('select public.bunny_store($1,$2,$3,$4,$5) as doc',[r,w,v,b,provision])).rows[0].doc
const a={r:'a'.repeat(64),w:'b'.repeat(64),v:0,b:'X'.repeat(64),provision:false}
assert.equal(await rpc(a),null)
a.provision=true
assert.equal((await rpc(a)).rev,1)
a.v=1
assert.equal(await rpc({...a,w:a.r}),null)
assert.equal((await rpc({...a,b:'Y'.repeat(64)})).rev,2)
assert.equal(await rpc(a),null)
assert.equal((await rpc({...a,w:null,b:null})).previous,null)
assert.equal((await rpc({...a,b:null})).previous,a.b)
assert.equal((await rpc({...a,v:-2})).rev,2)
assert.equal(await rpc({...a,b:null}),null)
const origin='http://127.0.0.1:8782'
const types={js:'text/javascript',css:'text/css',html:'text/html',webmanifest:'application/manifest+json',png:'image/png'}
http.createServer(async(req,res)=>{
 try{
  if(req.url==='/family'){
   let body=''
   for await (const chunk of req)body+=chunk
   const response=await handle(new Request(origin+req.url,{method:req.method,headers:req.headers,body}),'test-only-'.repeat(3),rpc,origin)
   res.writeHead(response.status,Object.fromEntries(response.headers))
   res.end(await response.text())
   return
  }
  const file=req.url==='/'?'index.html':req.url.slice(1)
  if(!/^[a-z0-9._-]+$/i.test(file))throw Error()
  const data=file==='cloud.js'?"export const endpoint='/family'":await readFile('dist/'+file)
  res.setHeader('content-type',types[file.split('.').pop()]||'application/octet-stream')
  res.end(data)
 }catch{res.writeHead(404);res.end()}
}).listen(8782,'127.0.0.1',()=>console.log('SQL OK'))
