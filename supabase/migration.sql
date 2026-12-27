-- Only the server-side function may call this API. Keep the tables out of PostgREST.
create schema if not exists bunny_private;
revoke all on schema bunny_private from public, anon, authenticated;
create table if not exists bunny_private.vault (
  reader text primary key, writer text not null, rev int not null default 1,
  body text not null, previous text, changed timestamptz not null default now()
);
alter table bunny_private.vault enable row level security;
create or replace function public.bunny_store(r text,w text,v int,b text,provision boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare item bunny_private.vault%rowtype;
begin
 if r is null or r !~ '^[a-f0-9]{64}$' then return null; end if;
 if b is null then
   select * into item from bunny_private.vault where reader=r;
 else
   if w is null or w !~ '^[a-f0-9]{64}$' or length(b) not between 32 and 600000 then return null; end if;
   if v=0 and provision then
     perform pg_catalog.pg_advisory_xact_lock(387269);
     if (select count(*) from bunny_private.vault)>=40 then return null; end if;
     insert into bunny_private.vault(reader,writer,body) values(r,w,b)
       on conflict do nothing returning * into item;
   elsif v>0 then
     update bunny_private.vault set previous=body,body=b,rev=rev+1,changed=now()
       where reader=r and writer=w and rev=v returning * into item;
   elsif v<0 then
     delete from bunny_private.vault where reader=r and writer=w and rev=-v returning * into item;
   end if;
 end if;
 if item.rev is null then return null; end if;
 return jsonb_build_object('rev',item.rev,'body',item.body,'previous',case when item.writer=w and b is null then item.previous end);
end $$;
revoke all on function public.bunny_store(text,text,int,text,boolean) from public,anon,authenticated;
grant execute on function public.bunny_store(text,text,int,text,boolean) to service_role;
