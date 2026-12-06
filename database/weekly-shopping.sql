begin;
alter table public.shopping_list add column source_week date;
create unique index shopping_week_open on public.shopping_list(source_week,ingredient_key,is_demo) where not is_bought and not archived and source_week is not null;
create table public.week_needs(week_start date not null,portions integer not null default 24 check(portions between 0 and 500),is_demo boolean not null default false,primary key(week_start,is_demo),check(extract(isodow from week_start)=1));
alter table public.week_needs enable row level security;
create policy family_access on public.week_needs for all to anon,authenticated using((select private.has_family_access())) with check((select private.has_family_access()));
grant select,insert,update,delete on public.week_needs to anon,authenticated;
create function public.sync_week_shopping(p_week date,p_demo boolean,p_expected jsonb,p_items jsonb) returns integer language plpgsql security invoker set search_path='' as $$
declare actual jsonb; item jsonb; count_items integer=0;
begin
 if not private.has_family_access() then raise exception 'Åtkomst saknas';end if;
 if p_week is null or p_items is null or extract(isodow from p_week)<>1 or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)>200 then raise exception 'Ogiltig vecka eller inköpslista';end if;
 -- A brief write lock also prevents new purchases/stock rows appearing between the snapshot check and update.
 lock table public.recipes,public.pantry,public.shopping_list in share row exclusive mode;
 select jsonb_build_object('recipes',(select coalesce(jsonb_agg(to_jsonb(r) order by r.id),'[]'::jsonb) from public.recipes r where not r.archived and r.is_demo=p_demo),'pantry',(select coalesce(jsonb_agg(to_jsonb(p) order by p.id),'[]'::jsonb) from public.pantry p where not p.archived and p.is_demo=p_demo),'shopping_list',(select coalesce(jsonb_agg(to_jsonb(s) order by s.id),'[]'::jsonb) from public.shopping_list s where not s.archived and s.is_demo=p_demo)) into actual;
 if actual is distinct from p_expected then raise exception 'Uppgifterna har ändrats. Uppdatera inköpsförslaget först.';end if;
 update public.shopping_list set archived=true where source_week=p_week and is_demo=p_demo and not is_bought and not archived;
 for item in select value from jsonb_array_elements(p_items) loop
  if length(trim(item->>'name'))=0 or length(item->>'ingredient_key')>300 or coalesce((item->>'quantity')::numeric,0)<0 then raise exception 'Ogiltig vara';end if;
  insert into public.shopping_list(name,amount,category,storage_location,quantity,unit,source_week,ingredient_key,is_demo)
  values(item->>'name',item->>'amount',item->>'category',item->>'storage_location',(item->>'quantity')::numeric,item->>'unit',p_week,item->>'ingredient_key',p_demo);
  count_items=count_items+1;
 end loop;
 return count_items;
end $$;
revoke all on function public.sync_week_shopping(date,boolean,jsonb,jsonb) from public;
grant execute on function public.sync_week_shopping(date,boolean,jsonb,jsonb) to anon,authenticated;
notify pgrst,'reload schema';
commit;
