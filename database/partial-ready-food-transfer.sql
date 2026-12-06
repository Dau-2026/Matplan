begin;
alter table public.ready_food add column portion_group uuid not null default gen_random_uuid();
create unique index ready_food_manual_group_location on public.ready_food(portion_group,owner,location) where run_id is null;
create table public.ready_food_moves(
 request_id uuid primary key,
 source_id uuid not null references public.ready_food(id) on delete cascade,
 target_id uuid not null references public.ready_food(id) on delete cascade,
 source_quantity integer not null,
 source_location text not null,
 moved_quantity integer not null check(moved_quantity>0),
 is_demo boolean not null,
 created_at timestamptz not null default now()
);
alter table public.ready_food_moves enable row level security;
create policy family_access on public.ready_food_moves for all to anon,authenticated using((select private.has_family_access())) with check((select private.has_family_access()));
grant select,insert,update,delete on public.ready_food_moves to anon,authenticated;
create function public.move_ready_food(p_id uuid,p_quantity integer,p_location text,p_move_quantity integer,p_request uuid) returns uuid
language plpgsql security invoker set search_path='' as $$
declare f public.ready_food; previous public.ready_food_moves; destination text; target uuid;
begin
 if p_id is null or p_request is null or p_move_quantity is null or p_move_quantity<1 or p_quantity is null or p_quantity<1 or p_location is null or p_location not in ('Kyl','Frys') then raise exception 'Välj hur många portioner som ska flyttas.';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));
 select * into previous from public.ready_food_moves where request_id=p_request;
 if found then
  if previous.source_id<>p_id or previous.source_quantity<>p_quantity or previous.source_location<>p_location or previous.moved_quantity<>p_move_quantity then raise exception 'Försöket gäller en annan flytt. Öppna dialogen igen.';end if;
  return previous.target_id;
 end if;
 select * into f from public.ready_food where id=p_id;
 if not found then raise exception 'Matlådorna finns inte eller åtkomst saknas.';end if;
 -- Serialize both directions of one batch/person before taking row locks.
 perform pg_advisory_xact_lock(hashtextextended(coalesce(f.run_id,f.portion_group)::text||':'||f.owner,1));
 select * into f from public.ready_food where id=p_id for update;
 if not found or f.quantity<>p_quantity or f.location<>p_location then raise exception 'Matlådorna har ändrats. Uppdatera Hemma och försök igen.';end if;
 if p_move_quantity>f.quantity then raise exception 'Du kan inte flytta fler portioner än det finns.';end if;
 destination=case when f.location='Kyl' then 'Frys' else 'Kyl' end;
 if f.run_id is null then
  insert into public.ready_food(run_id,portion_group,title,owner,location,quantity,cooked_at,is_demo)
  values(null,f.portion_group,f.title,f.owner,destination,p_move_quantity,f.cooked_at,f.is_demo)
  on conflict(portion_group,owner,location) where run_id is null
  do update set quantity=public.ready_food.quantity+excluded.quantity where public.ready_food.is_demo=excluded.is_demo returning id into target;
 else
  insert into public.ready_food(run_id,portion_group,title,owner,location,quantity,cooked_at,is_demo)
  values(f.run_id,f.portion_group,f.title,f.owner,destination,p_move_quantity,f.cooked_at,f.is_demo)
  on conflict(run_id,owner,location)
  do update set quantity=public.ready_food.quantity+excluded.quantity where public.ready_food.is_demo=excluded.is_demo returning id into target;
 end if;
 if target is null then raise exception 'Matlådorna har ändrats. Uppdatera Hemma.';end if;
 update public.ready_food set quantity=quantity-p_move_quantity where id=f.id;
 insert into public.ready_food_moves(request_id,source_id,target_id,source_quantity,source_location,moved_quantity,is_demo)
 values(p_request,f.id,target,p_quantity,p_location,p_move_quantity,f.is_demo);
 return target;
end$$;
revoke all on function public.move_ready_food(uuid,integer,text,integer,uuid) from public;
grant execute on function public.move_ready_food(uuid,integer,text,integer,uuid) to anon,authenticated;
-- Older clients can still move a whole row without losing manual batch identity.
create or replace function public.change_ready_food(p_id uuid,p_quantity integer,p_location text,p_action text) returns void
language plpgsql security invoker set search_path='' as $$
declare f public.ready_food;
begin
 if p_action='move' then
  perform public.move_ready_food(p_id,p_quantity,p_location,p_quantity,gen_random_uuid());return;
 end if;
 select * into f from public.ready_food where id=p_id for update;
 if not found or f.quantity<>p_quantity or f.location<>p_location then raise exception 'Matlådorna har ändrats. Uppdatera och försök igen.';end if;
 if p_action='eat' then update public.ready_food set quantity=greatest(0,quantity-1) where id=p_id;
 elsif p_action='end' then update public.ready_food set quantity=0 where id=p_id;
 else raise exception 'Okänd åtgärd';end if;
end$$;
notify pgrst,'reload schema';
commit;
