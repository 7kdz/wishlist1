-- =========================================================
--  DESHACER el paso 3 (bloquear listas)
--  Todas las listas vuelven a ser visibles. No se borra ningún producto.
-- =========================================================

drop policy if exists "lectura publica" on public.products;
create policy "lectura publica" on public.products for select using (true);

drop function if exists public.list_is_locked(bigint);

alter table public.wishlists drop column if exists bloqueada;
