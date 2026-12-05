-- Apply atomically. Replace __FAMILY_CODE_SHA256__ at deployment with the SHA-256
-- digest of a cryptographically random household code (at least 128 bits).
-- Never commit the household code. The browser sends it over HTTPS in x-family-code.
begin;
create schema if not exists private;
revoke all on schema private from public;
create table private.family_access_config (
  singleton boolean primary key default true check (singleton),
  code_sha256 text not null check (length(code_sha256) = 64)
);
alter table private.family_access_config enable row level security;
revoke all on private.family_access_config from public, anon, authenticated;
insert into private.family_access_config(singleton, code_sha256)
values (true, '__FAMILY_CODE_SHA256__');

-- A narrowly scoped internal lookup. Clients may call the predicate, but cannot
-- read the stored digest. No public SECURITY DEFINER RPC or client-side secret.
create function private.has_family_access() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from private.family_access_config c
    where c.singleton
      and c.code_sha256 = encode(extensions.digest(
        coalesce(nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-family-code', ''),
        'sha256'), 'hex')
  );
$$;
revoke all on function private.has_family_access() from public;
grant usage on schema private to anon, authenticated;
grant execute on function private.has_family_access() to anon, authenticated;

alter table public.recipes enable row level security;
alter table public.shopping_list enable row level security;
alter table public.pantry enable row level security;
alter table public.receipts enable row level security;
alter table public.app_settings enable row level security;

create policy family_access on public.recipes for all to anon, authenticated
using ((select private.has_family_access())) with check ((select private.has_family_access()));
create policy family_access on public.shopping_list for all to anon, authenticated
using ((select private.has_family_access())) with check ((select private.has_family_access()));
create policy family_access on public.pantry for all to anon, authenticated
using ((select private.has_family_access())) with check ((select private.has_family_access()));
create policy family_access on public.receipts for all to anon, authenticated
using ((select private.has_family_access())) with check ((select private.has_family_access()));
create policy family_read_settings on public.app_settings for select to anon, authenticated
using ((select private.has_family_access()));
create policy family_update_settings on public.app_settings for update to anon, authenticated
using ((select private.has_family_access())) with check ((select private.has_family_access()));

grant select, insert, update, delete on public.recipes, public.shopping_list, public.pantry, public.receipts to anon, authenticated;
-- Retire the publicly readable four-digit PIN. Only the theme is client-editable.
update public.app_settings set pin_code = null where id = 1;
alter table public.app_settings alter column pin_code drop default;
revoke all on public.app_settings from public, anon, authenticated;
grant select(id, season_theme), update(season_theme) on public.app_settings to anon, authenticated;
notify pgrst, 'reload schema';
commit;
