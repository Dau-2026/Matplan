begin;
alter table public.pantry
 add column is_opened boolean not null default false,
 add column opened_on date,
 add column use_first boolean not null default false,
 add constraint pantry_opened_date_requires_flag check (is_opened or opened_on is null);
notify pgrst,'reload schema';
commit;
