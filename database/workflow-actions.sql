begin;
create function public.replace_calendar_occurrence(p_event uuid,p_version timestamptz,p_day date,p_replacement jsonb) returns uuid language plpgsql security invoker set search_path='' as $$
declare e public.calendar_events;new_id uuid;
begin
 select * into e from public.calendar_events where id=p_event for update;
 if not found or e.updated_at<>p_version then raise exception 'Planen har ändrats. Uppdatera kalendern och försök igen.';end if;
 update public.calendar_events set excluded_dates=excluded_dates||jsonb_build_array(p_day::text) where id=e.id;
 insert into public.calendar_events(title,owner,start_date,end_date,start_time,end_time,all_day,repeat,note)
 values(p_replacement->>'title',p_replacement->>'owner',(p_replacement->>'start_date')::date,(p_replacement->>'end_date')::date,(p_replacement->>'start_time')::time,(p_replacement->>'end_time')::time,(p_replacement->>'all_day')::boolean,'none',coalesce(p_replacement->>'note','')) returning id into new_id;
 return new_id;
end$$;
revoke all on function public.replace_calendar_occurrence(uuid,timestamptz,date,jsonb) from public;
grant execute on function public.replace_calendar_occurrence(uuid,timestamptz,date,jsonb) to anon,authenticated;
create function public.change_ready_food(p_id uuid,p_quantity integer,p_location text,p_action text) returns void language plpgsql security invoker set search_path='' as $$
declare f public.ready_food;destination text;
begin
 select * into f from public.ready_food where id=p_id for update;
 if not found or f.quantity<>p_quantity or f.location<>p_location then raise exception 'Matlådorna har ändrats. Uppdatera och försök igen.';end if;
 if p_action='eat' then update public.ready_food set quantity=greatest(0,quantity-1) where id=p_id;
 elsif p_action='end' then update public.ready_food set quantity=0 where id=p_id;
 elsif p_action='move' then
  destination=case when f.location='Kyl' then 'Frys' else 'Kyl' end;
  insert into public.ready_food(run_id,title,owner,location,quantity,cooked_at) values(f.run_id,f.title,f.owner,destination,f.quantity,f.cooked_at)
  on conflict(run_id,owner,location) do update set quantity=public.ready_food.quantity+excluded.quantity;
  update public.ready_food set quantity=0 where id=p_id;
 else raise exception 'Okänd åtgärd';end if;
end$$;
revoke all on function public.change_ready_food(uuid,integer,text,text) from public;
grant execute on function public.change_ready_food(uuid,integer,text,text) to anon,authenticated;
notify pgrst,'reload schema';
commit;
