begin;
alter table public.recipes add column planned_portions integer check (planned_portions between 1 and 100), add column cooked_at timestamptz, add column archived boolean not null default false;
update public.recipes set planned_portions=greatest(1,coalesce(portions,2));
alter table public.shopping_list add column archived boolean not null default false, add column storage_location text not null default 'Skafferi' check(storage_location in ('Kyl','Frys','Skafferi')), add column quantity numeric, add column unit text, add column source_recipe_id uuid references public.recipes(id) on delete set null, add column ingredient_key text, add column source_standard_id uuid references public.shopping_list(id) on delete set null;
alter table public.pantry add column source_shopping_id uuid unique references public.shopping_list(id) on delete set null, add column quantity numeric, add column unit text, add column needs_check boolean not null default false;
-- Keep duplicate seed records recoverable, without hiding different notes or plans.
with ranked as (select id,row_number() over(partition by (to_jsonb(r)-'id'-'created_at') order by created_at,id) n from public.recipes r) update public.recipes set archived=true where id in(select id from ranked where n>1);
with ranked as (select id,row_number() over(partition by (to_jsonb(s)-'id'-'created_at') order by created_at,id) n from public.shopping_list s where is_standard) update public.shopping_list set archived=true where id in(select id from ranked where n>1);
create unique index shopping_recipe_open on public.shopping_list(source_recipe_id,ingredient_key) where not is_bought and not archived and source_recipe_id is not null;
create unique index shopping_standard_open on public.shopping_list(source_standard_id) where not is_bought and not archived and source_standard_id is not null;

create function public.purchase_to_pantry() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.is_standard or new.archived then return new; end if;
 if new.is_bought then
  insert into public.pantry(name,amount,location,source_shopping_id,quantity,unit)
  values(new.name,coalesce(nullif(new.amount,''),'Mängd okänd'),new.storage_location,new.id,new.quantity,new.unit)
  on conflict(source_shopping_id) do nothing;
 elsif tg_op='UPDATE' and old.is_bought then
  delete from public.pantry where source_shopping_id=new.id;
 end if;
 return new;
end $$;
revoke all on function public.purchase_to_pantry() from public,anon,authenticated;
create trigger purchase_to_pantry after insert or update of is_bought on public.shopping_list for each row execute function public.purchase_to_pantry();

create table public.cooking_runs(id uuid primary key default gen_random_uuid(),recipe_id uuid references public.recipes(id) on delete set null,title text not null,portions integer not null check(portions>0),cooked_at timestamptz not null default now(),cooked_by text not null check(cooked_by in('Irina','Patrik')),enough text check(enough in('Lagom','För lite','Mer än nog')),consumption jsonb not null default '[]');
create table public.ready_food(id uuid primary key default gen_random_uuid(),run_id uuid not null references public.cooking_runs(id) on delete cascade,title text not null,owner text not null check(owner in('Irina','Patrik')),location text not null check(location in('Kyl','Frys')),quantity integer not null check(quantity>=0),cooked_at timestamptz not null default now(),unique(run_id,owner,location));
create table public.calendar_events(id uuid primary key default gen_random_uuid(),title text not null check(length(trim(title))>0),owner text not null default 'Gemensamt' check(owner in('Irina','Patrik','Gemensamt')),start_date date not null,end_date date not null,start_time time,end_time time,all_day boolean not null default true,repeat text not null default 'none' check(repeat in('none','daily','weekly','monthly','yearly')),repeat_until date,excluded_dates jsonb not null default '[]',note text not null default '',updated_at timestamptz not null default now(),check(end_date>=start_date),check(all_day or (start_time is not null and end_time is not null and (end_date>start_date or end_time>start_time))));
create function public.touch_event() returns trigger language plpgsql security invoker set search_path='' as $$begin new.updated_at=clock_timestamp();return new;end$$;
revoke all on function public.touch_event() from public,anon,authenticated;
create trigger touch_event before update on public.calendar_events for each row execute function public.touch_event();

alter table public.cooking_runs enable row level security;
alter table public.ready_food enable row level security;
alter table public.calendar_events enable row level security;
create policy family_access on public.cooking_runs for all to anon,authenticated using((select private.has_family_access())) with check((select private.has_family_access()));
create policy family_access on public.ready_food for all to anon,authenticated using((select private.has_family_access())) with check((select private.has_family_access()));
create policy family_access on public.calendar_events for all to anon,authenticated using((select private.has_family_access())) with check((select private.has_family_access()));
grant select,insert,update,delete on public.cooking_runs,public.ready_food,public.calendar_events to anon,authenticated;

create function public.finish_cooking(p_recipe uuid,p_actor text,p_enough text default null,p_boxes jsonb default '[]',p_usage jsonb default '[]') returns uuid language plpgsql security invoker set search_path='' as $$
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
 insert into public.cooking_runs(recipe_id,title,portions,cooked_by,enough,consumption) values(r.id,r.title,r.planned_portions,p_actor,p_enough,consumed) returning id into run;
 for b in select value from jsonb_array_elements(p_boxes) loop
  if (b->>'quantity')::integer>0 then insert into public.ready_food(run_id,title,owner,location,quantity) values(run,r.title,b->>'owner',b->>'location',(b->>'quantity')::integer);end if;
 end loop;
 update public.recipes set cooked_at=now() where id=r.id;
 return run;
end $$;
revoke all on function public.finish_cooking(uuid,text,text,jsonb,jsonb) from public;
grant execute on function public.finish_cooking(uuid,text,text,jsonb,jsonb) to anon,authenticated;
notify pgrst,'reload schema';
commit;
