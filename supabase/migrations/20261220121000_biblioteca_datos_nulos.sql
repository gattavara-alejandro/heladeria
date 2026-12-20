-- En "lecturas", datos = null marca una ficha que se oculta a propósito.
alter table public.biblioteca alter column datos drop not null;
comment on column public.biblioteca.datos is 'Contenido de la ficha. En la colección lecturas, null significa ficha oculta.';
