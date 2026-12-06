begin;
alter table public.cooking_runs add column actual_portions integer check(actual_portions between 1 and 500);
-- Old records retain NULL: their planned number was never an observed yield.
create function public.finish_cooking_batch(p_recipe uuid,p_actor text,p_enough text default null,p_boxes jsonb default '[]',p_usage jsonb default '[]',p_actual_portions integer default null,p_expected jsonb default null) returns uuid
language plpgsql security invoker set search_path='' as $$
declare r public.recipes; run uuid; b jsonb; u jsonb; stock public.pantry; consumed jsonb='[]'; boxcount integer;
begin
 select * into r from public.recipes where id=p_recipe for update;
 if not found then raise exception 'Rätten finns inte eller åtkomst saknas';end if;
 if r.cooked_at is not null then select id into run from public.cooking_runs where recipe_id=r.id order by cooked_at desc limit 1;return run;end if;
 if p_actor is null or p_actor not in ('Irina','Patrik') or (p_enough is not null and p_enough not in ('Lagom','För lite','Mer än nog')) or (p_actual_portions is not null and p_actual_portions not between 1 and 500) then raise exception 'Kontrollera person och antal portioner.';end if;
 if p_expected is not null and p_expected<>jsonb_build_object('planned_portions',r.planned_portions,'ingredients',r.ingredients) then raise exception 'Receptets mängder har ändrats. Öppna Tillagat igen.';end if;
 if p_boxes is null or jsonb_typeof(p_boxes)<>'array' or p_usage is null or jsonb_typeof(p_usage)<>'array' then raise exception 'Kontrollera matlådorna.';end if;
 for b in select value from jsonb_array_elements(p_boxes) loop
  if b->>'owner' is null or b->>'owner' not in ('Irina','Patrik') or b->>'location' is null or b->>'location' not in ('Kyl','Frys') or jsonb_typeof(b->'quantity') is distinct from 'number' or (b->>'quantity')::numeric<>trunc((b->>'quantity')::numeric) or (b->>'quantity')::numeric not between 0 and 500 then raise exception 'Kontrollera matlådorna.';end if;
 end loop;
 if (select count(*) from jsonb_array_elements(p_boxes))<>(select count(distinct (value->>'owner',value->>'location')) from jsonb_array_elements(p_boxes)) then raise exception 'Samma person och förvaring finns flera gånger.';end if;
 select coalesce(sum((value->>'quantity')::integer),0) into boxcount from jsonb_array_elements(p_boxes);
 if boxcount>500 or (p_actual_portions is not null and boxcount>p_actual_portions) then raise exception 'Matlådorna kan inte vara fler än det faktiska antalet portioner.';end if;
 if (select count(*) from jsonb_array_elements(p_usage))<>(select count(distinct value->>'id') from jsonb_array_elements(p_usage)) then raise exception 'En råvara får inte räknas av två gånger.';end if;
 for u in select value from jsonb_array_elements(p_usage) loop
  select * into stock from public.pantry where id=(u->>'id')::uuid for update;
  if not found or stock.is_demo is distinct from r.is_demo then raise exception 'Råvaran har ändrats. Öppna Tillagat igen.';end if;
  if u ? 'expected_updated_at' and (u->>'expected_updated_at')::timestamptz is distinct from stock.updated_at then raise exception 'Hemma har ändrats. Öppna Tillagat igen.';end if;
  consumed=consumed||jsonb_build_array(jsonb_build_object('id',stock.id,'name',stock.name,'before_amount',stock.amount,'before_quantity',stock.quantity));
  if stock.quantity is not null and stock.unit=u->>'unit' and (u->>'quantity')::numeric>0 then
   if (u->>'quantity')::numeric>stock.quantity then raise exception 'Mängden i Hemma har ändrats. Öppna Tillagat igen.';end if;
   update public.pantry set quantity=quantity-(u->>'quantity')::numeric,amount='≈ '||(quantity-(u->>'quantity')::numeric)::text||' '||unit,updated_at=now() where id=stock.id;
  else update public.pantry set needs_check=true,updated_at=now() where id=stock.id;end if;
 end loop;
 insert into public.cooking_runs(recipe_id,title,portions,actual_portions,cooked_by,enough,consumption,is_demo) values(r.id,r.title,r.planned_portions,p_actual_portions,p_actor,p_enough,consumed,r.is_demo) returning id into run;
 for b in select value from jsonb_array_elements(p_boxes) loop
  if (b->>'quantity')::integer>0 then insert into public.ready_food(run_id,title,owner,location,quantity,is_demo) values(run,r.title,b->>'owner',b->>'location',(b->>'quantity')::integer,r.is_demo);end if;
 end loop;
 update public.recipes set cooked_at=now() where id=r.id;
 return run;
end$$;
revoke all on function public.finish_cooking_batch(uuid,text,text,jsonb,jsonb,integer,jsonb) from public;
grant execute on function public.finish_cooking_batch(uuid,text,text,jsonb,jsonb,integer,jsonb) to anon,authenticated;
notify pgrst,'reload schema';
commit;
