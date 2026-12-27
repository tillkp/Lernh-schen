// Access is scoped by randomly generated document capabilities. No public registration.
import {handle} from './handler.mjs'
Deno.serve((request:Request)=>handle(request,Deno.env.get('BUNNY_SETUP'),async (args:object)=>{
 const secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
 const response=await fetch(Deno.env.get('SUPABASE_URL')+'/rest/v1/rpc/bunny_store',{
  method:'POST',headers:{apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json'},
  body:JSON.stringify(args)
 })
 if(!response.ok)throw Error('Storage unavailable')
 return response.json()
}))
