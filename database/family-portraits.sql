begin;
create table public.family_profiles (
 name text primary key check(name in('Irina','Patrik')),
 avatar_data text check(avatar_data is null or (length(avatar_data)<=500000 and avatar_data ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$')),
 updated_at timestamptz not null default now()
);
alter table public.family_profiles enable row level security;
create policy family_access on public.family_profiles for all to anon,authenticated using((select private.has_family_access())) with check((select private.has_family_access()));
grant select,insert,update,delete on public.family_profiles to anon,authenticated;
insert into public.family_profiles(name) values('Irina'),('Patrik');
notify pgrst,'reload schema';
commit;
