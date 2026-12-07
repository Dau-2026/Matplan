begin;
alter table public.receipts add column import_request_id uuid unique;
create function public.save_receipt_checked(p_store text,p_date date,p_total numeric,p_lines jsonb,p_note text,p_request uuid,p_demo boolean default false) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare result uuid; item jsonb; total_lines numeric:=0; store_key text;
begin
 if p_store is null or length(trim(p_store)) not between 1 and 120 or p_date is null or p_total is null or p_total<=0 or p_total>1000000 or p_total<>round(p_total,2) or p_request is null or p_demo is null or length(coalesce(p_note,''))>1000 then raise exception 'Kontrollera butik, datum och summa.';end if;
 if p_lines is null or jsonb_typeof(p_lines)<>'array' then raise exception 'Kontrollera varuraderna.';end if;
 if jsonb_array_length(p_lines)>200 then raise exception 'Högst 200 varurader.';end if;
 for item in select value from jsonb_array_elements(p_lines) loop
  if jsonb_typeof(item)<>'object' or length(trim(coalesce(item->>'name',''))) not between 1 and 160 or length(coalesce(item->>'category','')) not between 1 and 80 or jsonb_typeof(item->'total_amount') is distinct from 'number' then raise exception 'Kontrollera varuraderna.';end if;
  if abs((item->>'total_amount')::numeric)>1000000 or (item->>'total_amount')::numeric<>round((item->>'total_amount')::numeric,2) then raise exception 'Kontrollera radbeloppen.';end if;
  total_lines:=total_lines+(item->>'total_amount')::numeric;
 end loop;
 if total_lines>p_total then raise exception 'Varuraderna överstiger kvittosumman.';end if;
 store_key:=lower(regexp_replace(trim(p_store),'\s+',' ','g'));
 perform pg_advisory_xact_lock(hashtextextended('receipt-request:'||p_request::text,0));
 select id into result from public.receipts where import_request_id=p_request;
 if result is not null then return jsonb_build_object('id',result,'created',false);end if;
 perform pg_advisory_xact_lock(hashtextextended('receipt:'||store_key||':'||p_date::text||':'||round(p_total*100)::text||':'||p_demo::text,0));
 select id into result from public.receipts where lower(regexp_replace(trim(store),'\s+',' ','g'))=store_key and receipt_date=p_date and total_amount=p_total and is_demo=p_demo order by created_at limit 1;
 if result is not null then return jsonb_build_object('id',result,'created',false);end if;
 insert into public.receipts(store,receipt_date,total_amount,line_items,items_summary,import_request_id,is_demo) values(trim(p_store),p_date,p_total,p_lines,nullif(trim(p_note),''),p_request,p_demo) returning id into result;
 return jsonb_build_object('id',result,'created',true);
end$$;
revoke all on function public.save_receipt_checked(text,date,numeric,jsonb,text,uuid,boolean) from public;
grant execute on function public.save_receipt_checked(text,date,numeric,jsonb,text,uuid,boolean) to anon,authenticated;
notify pgrst,'reload schema';
commit;
