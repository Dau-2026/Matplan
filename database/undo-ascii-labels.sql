begin;
create or replace function private.log_food_action() returns trigger language plpgsql security definer set search_path='' as $$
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
commit;
