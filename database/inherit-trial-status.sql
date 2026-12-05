begin;
create or replace function public.purchase_to_pantry() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.is_standard or new.archived then return new; end if;
 if new.is_bought then
  insert into public.pantry(name,amount,location,source_shopping_id,quantity,unit,is_demo)
  values(new.name,coalesce(nullif(new.amount,''),'Mängd okänd'),new.storage_location,new.id,new.quantity,new.unit,new.is_demo)
  on conflict(source_shopping_id) do nothing;
 elsif tg_op='UPDATE' and old.is_bought then
  delete from public.pantry where source_shopping_id=new.id;
 end if;
 return new;
end $$;
create or replace function public.finish_cooking(p_recipe uuid,p_actor text,p_enough text default null,p_boxes jsonb default '[]',p_usage jsonb default '[]') returns uuid language plpgsql security invoker set search_path='' as $$
declare r public.recipes; run uuid; b jsonb; u jsonb; stock public.pantry; consumed jsonb='[]'; boxcount integer;
begin
 select * into r from public.recipes where id=p_recipe for update;
 if not found then raise exception 'Rätten finns inte eller åtkomst saknas'; end if;
 if r.cooked_at is not null then select id into run from public.cooking_runs where recipe_id=r.id order by cooked_at desc limit 1;return run;end if;
 select coalesce(sum((value->>'quantity')::integer),0) into boxcount from jsonb_array_elements(p_boxes);
 if boxcount>r.planned_portions then raise exception 'Matlådorna kan inte vara fler än de lagade portionerna';end if;
 for u in select value from jsonb_array_elements(p_usage) loop
  select * into stock from public.pantry where id=(u->>'id')::uuid for update;
  if not found then continue;end if;
  consumed=consumed||jsonb_build_array(jsonb_build_object('id',stock.id,'name',stock.name,'before_amount',stock.amount,'before_quantity',stock.quantity));
  if stock.quantity is not null and stock.unit=u->>'unit' and (u->>'quantity')::numeric>0 then
   update public.pantry set quantity=greatest(0,quantity-(u->>'quantity')::numeric),amount='≈ '||greatest(0,quantity-(u->>'quantity')::numeric)::text||' '||unit,updated_at=now() where id=stock.id;
  else update public.pantry set needs_check=true,updated_at=now() where id=stock.id;end if;
 end loop;
 insert into public.cooking_runs(recipe_id,title,portions,cooked_by,enough,consumption,is_demo) values(r.id,r.title,r.planned_portions,p_actor,p_enough,consumed,r.is_demo) returning id into run;
 for b in select value from jsonb_array_elements(p_boxes) loop
  if (b->>'quantity')::integer>0 then insert into public.ready_food(run_id,title,owner,location,quantity,is_demo) values(run,r.title,b->>'owner',b->>'location',(b->>'quantity')::integer,r.is_demo);end if;
 end loop;
 update public.recipes set cooked_at=now() where id=r.id;
 return run;
end $$;
create or replace function public.change_ready_food(p_id uuid,p_quantity integer,p_location text,p_action text) returns void language plpgsql security invoker set search_path='' as $$
declare f public.ready_food;destination text;
begin
 select * into f from public.ready_food where id=p_id for update;
 if not found or f.quantity<>p_quantity or f.location<>p_location then raise exception 'Matlådorna har ändrats. Uppdatera och försök igen.';end if;
 if p_action='eat' then update public.ready_food set quantity=greatest(0,quantity-1) where id=p_id;
 elsif p_action='end' then update public.ready_food set quantity=0 where id=p_id;
 elsif p_action='move' then
  destination=case when f.location='Kyl' then 'Frys' else 'Kyl' end;
  insert into public.ready_food(run_id,title,owner,location,quantity,cooked_at,is_demo) values(f.run_id,f.title,f.owner,destination,f.quantity,f.cooked_at,f.is_demo)
  on conflict(run_id,owner,location) do update set quantity=public.ready_food.quantity+excluded.quantity;
  update public.ready_food set quantity=0 where id=p_id;
 else raise exception 'Okänd åtgärd';end if;
end$$;
update public.pantry p set is_demo=true from public.shopping_list s where p.source_shopping_id=s.id and s.is_demo;
update public.cooking_runs c set is_demo=true from public.recipes r where c.recipe_id=r.id and r.is_demo;
update public.ready_food f set is_demo=true from public.cooking_runs c where f.run_id=c.id and c.is_demo;
notify pgrst,'reload schema';
commit;
