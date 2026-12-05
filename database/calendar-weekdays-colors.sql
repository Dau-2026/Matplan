begin;
alter table public.calendar_events add column repeat_weekdays integer[] not null default '{}' check(repeat_weekdays <@ array[0,1,2,3,4,5,6]);
create table public.calendar_colors(owner text primary key check(owner in('Irina','Patrik','Gemensamt')),color text not null check(color ~ '^#[0-9a-fA-F]{6}$'));
alter table public.calendar_colors enable row level security;
create policy family_access on public.calendar_colors for all to anon,authenticated using((select private.has_family_access())) with check((select private.has_family_access()));
grant select,insert,update,delete on public.calendar_colors to anon,authenticated;
insert into public.calendar_colors(owner,color) values('Irina','#4b91bf'),('Patrik','#bb8546'),('Gemensamt','#66956b');
notify pgrst,'reload schema';
commit;
