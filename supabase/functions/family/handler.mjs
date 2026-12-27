export async function handle(request,setup,store,origin='https://tillkp.github.io'){
 const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS',
 'Access-Control-Allow-Headers':'content-type','Cache-Control':'no-store','Content-Type':'application/json'}
 const reply=(status,data=null)=>new Response(JSON.stringify(data),{status,headers})
 if(request.headers.get('origin')!==origin)return reply(403)
 if(request.method==='OPTIONS')return reply(200)
 if(request.method!=='POST'||!request.headers.get('content-type')?.startsWith('application/json'))return reply(400)
 try{
  const {r,w=null,v=0,b=null,admin}=await request.json()
  const valid=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s)
  if(!valid(r)||!Number.isSafeInteger(v)||Math.abs(v)>2147483647||
    (b!==null&&(!valid(w)||typeof b!=='string'||b.length>600000||b.length<32)))return reply(400)
  const provision=Boolean(setup&&setup.length>=24&&admin===setup)
  if(b!==null&&v===0&&!provision)return reply(403)
  const result=await store({r,w:valid(w)?w:null,v,b,provision})
  return result?reply(200,result):reply(409)
 }catch{return reply(400)}
}
