begin;
alter table public.recipes add column origin_recipe_id uuid references public.recipes(id) on delete set null, add column batch_request_id uuid unique;
create index recipes_origin_idx on public.recipes(origin_recipe_id);
create table public.recipe_preferences(recipe_id uuid not null references public.recipes(id) on delete cascade,person text not null check(person in('Irina','Patrik')),favorite boolean not null default false,rating integer check(rating between 1 and 5),note text not null default '',is_demo boolean not null default false,updated_at timestamptz not null default now(),primary key(recipe_id,person));
alter table public.recipe_preferences enable row level security;
create policy family_access on public.recipe_preferences for all to anon,authenticated using((select private.has_family_access())) with check((select private.has_family_access()));
grant select,insert,update,delete on public.recipe_preferences to anon,authenticated;
create function public.touch_preference() returns trigger language plpgsql security invoker set search_path='' as $$begin select is_demo into new.is_demo from public.recipes where id=new.recipe_id;new.updated_at=clock_timestamp();return new;end$$;
revoke all on function public.touch_preference() from public,anon,authenticated;
create trigger touch_preference before insert or update on public.recipe_preferences for each row execute function public.touch_preference();
create function public.create_recipe_batch(p_recipe uuid,p_day date,p_portions integer,p_request uuid) returns uuid language plpgsql security invoker set search_path='' as $$
declare r public.recipes;new_id uuid;
begin
 if p_request is null then raise exception 'Omgångens id saknas';end if;
 select id into new_id from public.recipes where batch_request_id=p_request;
 if found then return new_id;end if;
 select * into r from public.recipes where id=p_recipe;
 if not found or p_portions is null or p_portions<1 or p_portions>100 or p_day is null then raise exception 'Kontrollera recept, datum och portioner';end if;
 insert into public.recipes(title,category,cooking_methods,ingredients,steps_short,steps_detailed,nutrition,health_tip,source_url,image_url,portions,planned_portions,planned_day,origin_recipe_id,is_demo,batch_request_id)
 values(r.title,r.category,r.cooking_methods,r.ingredients,r.steps_short,r.steps_detailed,r.nutrition,r.health_tip,r.source_url,r.image_url,r.portions,p_portions,p_day::text,coalesce(r.origin_recipe_id,r.id),r.is_demo,p_request) on conflict(batch_request_id) do nothing returning id into new_id;
 if new_id is null then select id into new_id from public.recipes where batch_request_id=p_request;end if;
 return new_id;
end$$;
revoke all on function public.create_recipe_batch(uuid,date,integer,uuid) from public;
grant execute on function public.create_recipe_batch(uuid,date,integer,uuid) to anon,authenticated;
notify pgrst,'reload schema';
commit;
