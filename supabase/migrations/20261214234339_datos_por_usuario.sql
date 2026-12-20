-- Estado de cada heladería: un documento JSON por cuenta.
-- Copiada tal cual de la migración aplicada en Supabase (faltaba en el repositorio).
create table if not exists public.heladeria_datos (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  datos jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
comment on table public.heladeria_datos is 'Todo el estado de cada cuenta en un solo documento. Cada usuario ve solo el suyo.';
alter table public.heladeria_datos enable row level security;
revoke all on public.heladeria_datos from anon;
grant select, insert, update, delete on public.heladeria_datos to authenticated;
create policy heladeria_datos_leer on public.heladeria_datos for select to authenticated using (user_id = (select auth.uid()));
create policy heladeria_datos_crear on public.heladeria_datos for insert to authenticated with check (user_id = (select auth.uid()));
create policy heladeria_datos_cambiar on public.heladeria_datos for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy heladeria_datos_borrar on public.heladeria_datos for delete to authenticated using (user_id = (select auth.uid()));
create or replace function public.heladeria_touch() returns trigger language plpgsql set search_path = '' as $$ begin new.updated_at := now(); return new; end $$;
revoke execute on function public.heladeria_touch() from public, anon, authenticated;
create trigger heladeria_datos_touch before insert or update on public.heladeria_datos for each row execute function public.heladeria_touch();
