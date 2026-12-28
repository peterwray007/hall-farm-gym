begin;
set local role service_role;
do $$
declare a uuid; b uuid; q uuid; o uuid; i int; x uuid; y jsonb; slot jsonb; dummy text:=gen_random_uuid()::text||'@example.org';
begin
 if has_function_privilege('anon','public.wf_admin(jsonb)','execute') or has_function_privilege('authenticated','public.wf_admin(jsonb)','execute') then raise exception 'RPC access';end if;
 if has_table_privilege('authenticated','public.wf_clients','select') or has_table_privilege('anon','public.wf_requests','select') then raise exception 'Table access'; end if;
 insert into shop_orders(stripe_checkout_session_id,customer_email,amount_total,items) values('test_'||gen_random_uuid(),dummy,11000,'[{"section":"wrayfitness","training_kind":"group","sessions":5,"quantity":2}]') returning id into o;
 update shop_orders set items=items where id=o;
 select id into strict a from wf_clients where email=dummy;
 if (select sum(amount) from wf_credits where client=a) is distinct from 10::bigint then raise exception 'stripe';end if;
 insert into wf_clients(name) values('test friend') returning id into b;
 perform wf_admin(jsonb_build_object('action','adjust','key',gen_random_uuid(),'client',a,'dest',b,'kind','group','amount',5,'reason','shared'));
 insert into wf_requests(name,email,phone,preference,kind) values('Test',dummy,'000','Wednesday at 4pm','group') returning id into q;
 slot:=jsonb_build_object('action','book','day','2020-03-04','time','16:00','weeks',2,'kind','group');
 perform wf_admin(slot||jsonb_build_object('request',q));
 if exists(select from wf_requests where id=q) or (select count(*) from wf_register where client=a)<>2 then raise exception 'request';end if;
 select id into strict x from wf_register where client=a and day='2020-03-04';
 perform wf_admin(jsonb_build_object('action','mark','id',x,'attended',true));
 perform wf_admin(jsonb_build_object('action','mark','id',x,'attended',true));
 if (select count(*) from wf_register where client=a and attended)<>1 then raise exception 'double';end if;
 perform wf_admin(jsonb_build_object('action','mark','id',x,'attended',false));
 for i in 1..6 loop
  insert into wf_clients(name) values('test') returning id into b;
  begin
   perform wf_admin(slot||jsonb_build_object('client',b));
   if i=6 then raise exception 'overbooked';end if;
  exception when raise_exception then if sqlerrm not like 'Group full%' or i<>6 then raise;end if; end;
 end loop;
 begin
  perform wf_admin(slot||jsonb_build_object('client',a));
  raise exception 'duplicate accepted';
 exception when raise_exception then if sqlerrm not like 'Already booked%' then raise;end if;end;
 perform wf_admin(jsonb_build_object('action','cancel','id',x));
 perform wf_admin(slot||jsonb_build_object('client',b,'weeks',1));
 select id into strict x from wf_register where client=b;
 begin
  perform wf_admin(jsonb_build_object('action','mark','id',x,'attended',true));
  raise exception 'overspent';
 exception when raise_exception then if sqlerrm not like 'No credits%' then raise;end if;end;
 perform wf_admin(jsonb_build_object('action','adjust','key',gen_random_uuid(),'client',b,'kind','group','amount',2,'reason','cash'));
 perform wf_admin(jsonb_build_object('action','mark','id',x,'attended',true));
end $$;
select 'passed' as register_tests;
rollback;
