  -- =========================================================
  --  WISHLIST · Paso 3: bloquear listas (metas)
  --
  --  Abre este archivo en VS Code, Ctrl + A, Ctrl + C, y pega el
  --  CONTENIDO en Supabase > SQL Editor > New query > Run.
  --  Se puede ejecutar varias veces sin romper nada.
  --
  --  Una lista bloqueada se ve en la página con un candado, pero
  --  Supabase NO entrega sus productos a nadie excepto al admin.
  --  Para deshacerlo: 03-bloqueo-deshacer.sql
  -- =========================================================


  -- 1. Columna "bloqueada" en las listas
  alter table public.wishlists add column if not exists bloqueada boolean not null default false;


  -- 2. ¿La lista de este producto está bloqueada?
  create or replace function public.list_is_locked(lid bigint)
  returns boolean
  language sql
  stable
  security definer
  set search_path = public
  as $$
    select coalesce((select bloqueada from public.wishlists where id = lid), false);
  $$;


  -- 3. Los productos de una lista bloqueada solo los puede leer el admin
  drop policy if exists "lectura publica" on public.products;
  create policy "lectura publica" on public.products for select
    using (public.is_admin() or not public.list_is_locked(wishlist_id));
