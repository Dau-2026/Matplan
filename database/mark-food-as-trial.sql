begin;
alter table public.recipes add column is_demo boolean not null default false;
alter table public.shopping_list add column is_demo boolean not null default false;
alter table public.pantry add column is_demo boolean not null default false;
alter table public.receipts add column is_demo boolean not null default false;
alter table public.cooking_runs add column is_demo boolean not null default false;
alter table public.ready_food add column is_demo boolean not null default false;
-- The user has confirmed that food interactions so far are examples only.
-- Classify them as trials; do not treat them as real purchases or cooking history.
update public.recipes set is_demo=true;
update public.shopping_list set is_demo=true where not is_standard;
update public.pantry set is_demo=true;
update public.receipts set is_demo=true;
update public.cooking_runs set is_demo=true;
update public.ready_food set is_demo=true;
notify pgrst,'reload schema';
commit;
