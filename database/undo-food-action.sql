begin;
-- Private, append-only snapshots. One REST transaction is one undoable action.
create table private.food_action_log (
 seq bigint generated always as identity primary key,
 transaction_id bigint not null,
 client_id text,
 label text not null,
 table_name text not null,
 row_id uuid not null,
 before_row jsonb,
 after_row jsonb,
 created_at timestamptz not null default now(),
 undone boolean not null default false
);
create index food_action_client on private.food_action_log(client_id,seq desc);
create index food_action_row on private.food_action_log(table_name,row_id,seq desc);
revoke all on private.food_action_log from public,anon,authenticated;
alter table private.food_action_log enable row level security;
create function private.log_food_action() returns trigger language plpgsql security definer set search_path='' as $$
declare headers jsonb; oldrow jsonb; newrow jsonb; client text;
begin
 if current_setting('app.undoing',true)='yes' then return null;end if;
 headers=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
 client=headers->>'x-undo-client';
 if client !~ '^[a-f0-9-]{36}$' then client=null;end if;
 if TG_OP<>'INSERT' then oldrow=to_jsonb(old);end if;
 if TG_OP<>'DELETE' then newrow=to_jsonb(new);end if;
 if oldrow is not distinct from newrow then return null;end if;
 insert into private.food_action_log(transaction_id,client_id,label,table_name,row_id,before_row,after_row)
 values(txid_current(),client,case headers->>'x-undo-label' when 'recipe' then 'Recept' when 'pantry' then 'Hemma' when 'ready_food' then 'Matlådor' when 'cooking' then 'Tillagat' when 'move_ready_food' then 'Flytt av matlådor' when 'add_ready_food' then 'Tillagd matlåda' else 'Ändring' end,TG_TABLE_NAME,coalesce(newrow->>'id',oldrow->>'id',newrow->>'request_id',oldrow->>'request_id')::uuid,oldrow,newrow);
 return null;
end$$;
revoke all on function private.log_food_action() from public,anon,authenticated;
do $$declare t text;begin
 foreach t in array array['recipes','pantry','ready_food','cooking_runs','ready_food_moves'] loop
 execute format('create trigger log_food_action after insert or update or delete on public.%I for each row execute function private.log_food_action()',t);
 end loop;
end$$;
create function public.latest_food_action() returns jsonb language plpgsql security definer set search_path='' as $$
declare a private.food_action_log; client text;
begin
 if not private.has_family_access() then raise exception 'Öppna köket igen.';end if;
 client=nullif(current_setting('request.headers',true),'')::jsonb->>'x-undo-client';
 if client is null then return null;end if;
 select * into a from private.food_action_log where client_id=client order by seq desc limit 1;
 if not found or a.undone or a.created_at<now()-interval '24 hours' then return null;end if;
 return jsonb_build_object('id',a.transaction_id::text,'label',a.label,'at',a.created_at);
end$$;
create function public.undo_food_action(p_action text) returns void language plpgsql security definer set search_path='' as $$
declare a jsonb; e private.food_action_log; current_row jsonb; cols text; assignments text; pk text; last_seq bigint;
begin
 a=public.latest_food_action();
 if a is null or a->>'id' is distinct from p_action then raise exception 'Åtgärden har ändrats. Uppdatera och försök igen.';end if;
 -- Excludes concurrent household edits during validation and atomic restoration.
 lock table public.recipes,public.pantry,public.ready_food,public.cooking_runs,public.ready_food_moves in share row exclusive mode;
 a=public.latest_food_action();
 if a is null or a->>'id' is distinct from p_action then raise exception 'Åtgärden har ändrats.';end if;
 select max(seq) into last_seq from private.food_action_log where transaction_id=p_action::bigint;
 if exists(select 1 from private.food_action_log later join private.food_action_log original on original.transaction_id=p_action::bigint and original.table_name=later.table_name and original.row_id=later.row_id where later.seq>last_seq) then
 raise exception 'Någon har ändrat samma uppgifter efteråt. Inget har ångrats.';end if;
 perform set_config('app.undoing','yes',true);
 for e in select * from private.food_action_log where transaction_id=p_action::bigint order by seq desc loop
  if e.table_name not in ('recipes','pantry','ready_food','cooking_runs','ready_food_moves') then raise exception 'Åtgärden stöds inte.';end if;
  pk=case when e.table_name='ready_food_moves' then 'request_id' else 'id' end;
  current_row=null;
  execute format('select to_jsonb(t) from public.%I t where %I=$1',e.table_name,pk) into current_row using e.row_id;
  if current_row is distinct from e.after_row then raise exception 'Uppgifterna har ändrats. Inget har ångrats.';end if;
  if e.before_row is null then
   execute format('delete from public.%I where %I=$1',e.table_name,pk) using e.row_id;
  elsif e.after_row is null then
   execute format('insert into public.%I select * from jsonb_populate_record(null::public.%I,$1)',e.table_name,e.table_name) using e.before_row;
  else
   select string_agg(format('%I',key),','),string_agg(format('%I=r.%I',key,key),',') into cols,assignments from jsonb_object_keys(e.before_row) key;
   execute format('update public.%I t set %s from jsonb_populate_record(null::public.%I,$1) r where t.%I=$2',e.table_name,assignments,e.table_name,pk) using e.before_row,e.row_id;
  end if;
 end loop;
 update private.food_action_log set undone=true where transaction_id=p_action::bigint;
end$$;
revoke all on function public.latest_food_action() from public;
revoke all on function public.undo_food_action(text) from public;
grant execute on function public.latest_food_action(),public.undo_food_action(text) to anon,authenticated;
notify pgrst,'reload schema';
commit;
