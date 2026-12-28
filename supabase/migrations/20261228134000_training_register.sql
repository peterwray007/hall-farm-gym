create table public.wf_clients(
 id uuid primary key default gen_random_uuid(), name text not null check(length(trim(name)) between 1 and 120),
 email text unique check(email=lower(trim(email)) and length(email) between 3 and 254), phone text default ''
);
create table public.wf_credits(
 id uuid primary key default gen_random_uuid(), client uuid not null references public.wf_clients,
 kind text not null check(kind in ('group','solo','joint')), amount int not null check(amount<>0),
 reason text not null check(length(trim(reason)) between 1 and 220), source text unique,
 created_at timestamptz not null default now()
);
create table public.wf_requests(
 id uuid primary key default gen_random_uuid(), name text not null, phone text not null, email text not null,
 kind text not null check(kind in ('group','solo','joint')), preference text not null,
 created_at timestamptz not null default now()
);
create table public.wf_register(
 id uuid primary key default gen_random_uuid(), client uuid not null references public.wf_clients,
 kind text not null check(kind in ('group','solo','joint')), day date not null, start_time time not null,
 attended boolean not null default false, unique(client,day,start_time)
);
create index wf_slot on public.wf_register(day,start_time);
create index wf_balance on public.wf_credits(client,kind);
alter table public.wf_clients enable row level security;
alter table public.wf_register enable row level security;
alter table public.wf_credits enable row level security;
alter table public.wf_requests enable row level security;
revoke all on public.wf_clients,public.wf_register,public.wf_credits,public.wf_requests from public,anon,authenticated;
grant select,insert,update,delete on public.wf_clients,public.wf_register,public.wf_credits,public.wf_requests to service_role;

-- Only paid orders written by the verified shop webhook carry credit metadata.
create function public.wf_import() returns trigger language plpgsql security invoker set search_path=public,pg_temp as $$
declare item jsonb; c uuid; mail text:=nullif(lower(trim(new.customer_email)),''); pos integer:=0; ref text;
begin
 for item in select value from jsonb_array_elements(new.items) loop
  pos:=pos+1;
  if item->>'section'='wrayfitness' and item->>'training_kind' in ('group','solo','joint')
    and (item->>'sessions')::int in (1,4,5,8,10,12,15) and (item->>'quantity')::int between 1 and 100 then
   ref:=new.id::text||':'||pos;
   if exists(select from wf_credits where source=ref) then continue; end if;
   if c is null then
    insert into wf_clients(name,email) values(left(coalesce(mail,'Stripe order '||left(new.id::text,8)),120),mail)
    on conflict(email) do update set email=excluded.email returning id into c;
   end if;
   insert into wf_credits(client,kind,amount,reason,source)
   values(c,item->>'training_kind',(item->>'sessions')::int*(item->>'quantity')::int,'Stripe · '||left(new.id::text,8),ref)
   on conflict(source) do nothing;
  end if;
 end loop;
 return new;
end $$;
revoke all on function public.wf_import() from public,anon,authenticated;
grant execute on function public.wf_import() to service_role;
create trigger wf_paid after insert or update of items on public.shop_orders for each row execute function public.wf_import();

create function public.wf_admin(p jsonb) returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare op text:=p->>'action'; c uuid:=(p->>'client')::uuid; k text:=p->>'kind'; r wf_register; q wf_requests;
 d date; t time; n int; i int; remaining int; dest uuid; msg text;
begin
 -- Serialise register changes so simultaneous taps cannot overfill a group or double-spend a credit.
 if op<>'read' then perform pg_advisory_xact_lock(720281234); end if;
 if op='client' then
  if c is null then
   insert into wf_clients(name,email,phone) values(trim(p->>'name'),nullif(lower(trim(p->>'email')),''),coalesce(p->>'phone','')) returning id into c;
  else
   update wf_clients set name=trim(p->>'name'), email=nullif(lower(trim(p->>'email')),''),phone=coalesce(p->>'phone','') where id=c;
  end if;
 elsif op='dismiss' then
  delete from wf_requests where id=(p->>'request')::uuid;
 elsif op='book' then
  if p->>'request' is not null then
   select * into strict q from wf_requests where id=(p->>'request')::uuid;
   if c is null then
    insert into wf_clients(name,email,phone) values(q.name,lower(trim(q.email)),q.phone)
    on conflict(email) do update set name=case when wf_clients.name=wf_clients.email then excluded.name else wf_clients.name end,
     phone=coalesce(nullif(wf_clients.phone,''),excluded.phone) returning id into c;
   end if;
   k:=q.kind;
   delete from wf_requests where id=q.id;
  end if;
  d:=(p->>'day')::date; t:=(p->>'time')::time; n:=(p->>'weeks')::int;
  if n is null or n not between 1 and 52 or t>=time '24:00' then raise exception 'Invalid session details'; end if;
  for i in 1..n loop
   if exists(select from wf_register where day=d and start_time=t and (client=c or kind<>'group' or k<>'group')) then
    raise exception 'Already booked or conflicting session on %',d;
   end if;
   if (select count(*) from wf_register where day=d and start_time=t)>=6 then raise exception 'Group full on %',d; end if;
   insert into wf_register(client,kind,day,start_time) values(c,k,d,t);
   d:=d+7;
  end loop;
 elsif op in ('cancel','mark') then
  select * into strict r from wf_register where id=(p->>'id')::uuid for update;
  c:=r.client; k:=r.kind;
  if op='cancel' then
   if r.attended then raise exception 'Undo attendance first'; end if;
   delete from wf_register where id=r.id;
  else
   if (p->>'attended')::boolean and r.day+r.start_time>timezone('Europe/London',now()) then raise exception 'Session has not started'; end if;
   update wf_register set attended=(p->>'attended')::boolean where id=r.id;
  end if;
 elsif op='adjust' then
  n:=(p->>'amount')::int; msg:=trim(p->>'reason'); dest:=nullif(p->>'dest','')::uuid;
  if n not between -500 and 500 or n=0 or dest=c or (dest is not null and n<1) then raise exception 'Invalid adjustment'; end if;
  insert into wf_credits(client,kind,amount,reason,source) values(c,k,case when dest is null then n else -n end,msg,'manual:'||(p->>'key')::uuid::text);
  if dest is not null then insert into wf_credits(client,kind,amount,reason) values(dest,k,n,msg); end if;
 elsif op is distinct from 'read' then raise exception 'Invalid action';
 end if;
 if op in ('adjust','mark') then
  select coalesce(sum(amount),0)-(select count(*) from wf_register where client=c and kind=k and attended) into remaining from wf_credits where client=c and kind=k;
  if remaining<0 then raise exception 'No credits available. Add credits first.'; end if;
 end if;
 return jsonb_build_object(
  'clients',coalesce((select jsonb_agg(x order by name) from wf_clients x),'[]'),
  'bookings',coalesce((select jsonb_agg(x order by day,start_time) from wf_register x),'[]'),
  'credits',coalesce((select jsonb_agg(x order by created_at desc) from wf_credits x),'[]'),
  'requests',coalesce((select jsonb_agg(x order by created_at) from wf_requests x),'[]'));
end $$;
revoke all on function public.wf_admin(jsonb) from public,anon,authenticated;
grant execute on function public.wf_admin(jsonb) to service_role;
