begin;
alter table public.ready_food alter column run_id drop not null;
alter table public.ready_food add column manual_request_id uuid unique;
create function public.add_ready_food(p_title text,p_owner text,p_location text,p_quantity integer,p_request uuid,p_demo boolean default false) returns uuid
language plpgsql security invoker set search_path='' as $$
declare result uuid;
begin
 if p_request is null or p_title is null or length(trim(p_title)) not between 1 and 160 or p_owner is null or p_owner not in ('Irina','Patrik') or p_location is null or p_location not in ('Kyl','Frys') or p_quantity is null or p_quantity not between 1 and 100 or p_demo is null then raise exception 'Kontrollera namn, person, förvaring och antal matlådor.';end if;
 insert into public.ready_food(run_id,title,owner,location,quantity,is_demo,manual_request_id)
 values(null,trim(p_title),p_owner,p_location,p_quantity,p_demo,p_request)
 on conflict(manual_request_id) do nothing returning id into result;
 if result is null then select id into result from public.ready_food where manual_request_id=p_request;end if;
 if result is null then raise exception 'Kunde inte spara matlådan.';end if;
 return result;
end$$;
revoke all on function public.add_ready_food(text,text,text,integer,uuid,boolean) from public;
grant execute on function public.add_ready_food(text,text,text,integer,uuid,boolean) to anon,authenticated;
notify pgrst,'reload schema';
commit;
