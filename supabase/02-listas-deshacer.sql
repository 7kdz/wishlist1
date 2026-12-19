-- =========================================================
--  DESHACER el paso 2 (listas + comprado)
--
--  Solo ejecútalo si quieres quitar las listas de la base de datos.
--  OJO: se pierde a qué lista pertenece cada producto y los datos de
--  "comprado". Los productos en sí NO se borran.
--
--  No hace falta ejecutarlo para volver a la versión anterior de la
--  página: esa versión funciona igual con o sin estas columnas.
-- =========================================================

drop trigger  if exists products_default_wishlist on public.products;
drop function if exists public.default_wishlist();

drop index if exists public.products_wishlist_idx;

alter table public.products drop column if exists precio_pagado;
alter table public.products drop column if exists comprado_at;
alter table public.products drop column if exists comprado;
alter table public.products drop column if exists wishlist_id;

drop table if exists public.wishlists;
