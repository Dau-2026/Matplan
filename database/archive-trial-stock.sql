begin;
alter table public.pantry add column archived boolean not null default false;
-- User confirmed the current non-calendar, non-photo interactions were trials.
-- Keep trial shopping and stock recoverable; preserve calendar and portraits.
update public.shopping_list set archived=true where not is_standard;
update public.pantry set archived=true;
notify pgrst,'reload schema';
commit;
