begin;
alter table public.receipts add column line_items jsonb not null default '[]' check(jsonb_typeof(line_items)='array' and jsonb_array_length(line_items)<=200);
notify pgrst,'reload schema';
commit;
