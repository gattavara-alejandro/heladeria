-- Datos de referencia de la heladería: ingredientes y biblioteca.
-- Los lee cualquier usuario con sesión iniciada; nadie los cambia desde la app.
-- Se editan desde el panel de Supabase (Table Editor) o con SQL.

create table public.ingredientes (
  id          text primary key,
  orden       integer not null,
  nombre      text not null,
  categoria   text not null,
  rol         text not null,
  mgl  double precision not null default 0,  -- materia grasa láctea (%)
  mgc  double precision not null default 0,  -- grasa de cacao (%)
  mgo  double precision not null default 0,  -- otras grasas (%)
  gel  double precision not null default 0,  -- gelificante (%)
  cas  double precision not null default 0,  -- caseína (%)
  ser  double precision not null default 0,  -- proteínas séricas (%)
  pro  double precision not null default 0,  -- otras proteínas (%)
  lac  double precision not null default 0,  -- lactosa (%)
  azu  double precision not null default 0,  -- azúcares (%)
  pol  double precision not null default 0,  -- polioles (%)
  cac  double precision not null default 0,  -- torta de cacao (%)
  sol  double precision not null default 0,  -- sólidos totales (%)
  agua double precision not null default 0,  -- agua (%)
  pac  double precision not null default 0,  -- poder anticongelante (sacarosa = 100)
  pod  double precision not null default 0,  -- poder edulcorante (sacarosa = 100)
  kcal double precision not null default 0,  -- kcal por 100 g
  alergenos   text not null default '',      -- códigos separados por coma: L,H,FS,C,S,G,SU,SE
  precio      double precision not null default 0, -- €/kg orientativo
  fuente      text not null,                 -- E EPGB, e estimado, A Argenfoods, U Argenfoods+USDA, a Argenfoods est., u propio
  actualizado timestamptz not null default now()
);
comment on table public.ingredientes is 'Composición de cada ingrediente (% sobre peso). La leen todas las cuentas; se edita desde el panel de Supabase.';

create table public.biblioteca (
  coleccion   text not null check (coleccion in ('teoria','recetas','gelatologia','lecturas')),
  orden       integer not null,
  clave       text,          -- solo en "lecturas": la clave de la ficha
  datos       jsonb not null,
  actualizado timestamptz not null default now(),
  primary key (coleccion, orden)
);
comment on table public.biblioteca is 'Fichas de la biblioteca (teoría, recetas, Gelatología, lecturas). Solo con sesión iniciada.';

create or replace function public.tocar_actualizado() returns trigger
language plpgsql set search_path = '' as $$
begin new.actualizado := now(); return new; end $$;

create trigger ingredientes_actualizado before update on public.ingredientes
  for each row execute function public.tocar_actualizado();
create trigger biblioteca_actualizado before update on public.biblioteca
  for each row execute function public.tocar_actualizado();

alter table public.ingredientes enable row level security;
alter table public.biblioteca  enable row level security;
create policy ingredientes_leer on public.ingredientes for select to authenticated using (true);
create policy biblioteca_leer  on public.biblioteca  for select to authenticated using (true);

-- Huella del contenido: la app la compara con su copia local y solo
-- descarga de nuevo cuando algo cambió (altas, bajas o ediciones).
create or replace function public.contenido_version() returns text
language sql stable security invoker set search_path = '' as $$
  select concat_ws('|',
    (select count(*) || '@' || coalesce(max(actualizado)::text, '') from public.ingredientes),
    (select count(*) || '@' || coalesce(max(actualizado)::text, '') from public.biblioteca));
$$;
revoke execute on function public.contenido_version() from public, anon;
grant execute on function public.contenido_version() to authenticated;
