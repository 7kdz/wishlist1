-- =========================================================
--  WISHLIST · PC Gamer (grupo "conjunto" con todas las piezas)
--
--  Abre este archivo en VS Code, Ctrl + A, Ctrl + C, y pega el
--  CONTENIDO en Supabase > SQL Editor > New query > Run.
--
--  Se puede ejecutar varias veces: si las piezas ya existen,
--  solo les actualiza la imagen y el precio (no duplica nada).
--
--  - Imágenes: PNG guardadas en el proyecto (carpeta img/pc/).
--  - Precios: aproximados en pesos, redondeados hacia ARRIBA:
--    precio en USD (el más alto de tu lista) x 1,31 (impuestos)
--    x $4.200 por dólar, redondeado a los $50.000 siguientes.
--  - El grupo es un "conjunto": la tarjeta muestra el TOTAL de la
--    PC. Las 2 tarjetas gráficas cuentan una sola vez (la más cara).
-- =========================================================

-- Columna para saber si un grupo es "variantes" (eliges una) o "conjunto" (todas)
alter table public.product_groups add column if not exists modo text not null default 'variantes';

do $$
declare
  gid bigint;
  lid bigint;
  base int;
  pieza record;
begin
  insert into public.categories (slug, label, sort_order)
  values ('pc-gamer', 'PC Gamer', (select coalesce(max(sort_order), 0) + 10 from public.categories))
  on conflict (slug) do nothing;

  select id into gid from public.product_groups where nombre = 'PC Gamer' limit 1;
  if gid is null then
    insert into public.product_groups (nombre, collage, modo)
    values ('PC Gamer', false, 'conjunto')
    returning id into gid;
  else
    update public.product_groups set modo = 'conjunto' where id = gid;
  end if;

  select id into lid
    from public.wishlists
   order by (slug = 'principal') desc, sort_order, id
   limit 1;

  select coalesce(max(sort_order), 0) into base from public.products;

  for pieza in
    select * from (values
      (1,  'Procesador · AMD Ryzen 7 9800X3D',                            2400000, 'img/pc/procesador.png',    array['Procesador%']),
      (2,  'Tarjeta madre · MSI B850 Gaming Plus WiFi',                   1200000, 'img/pc/tarjeta-madre.png', array['Tarjeta madre%']),
      (3,  'RAM · 32GB (2x16) DDR5-6000 CL30',                            2500000, 'img/pc/ram.png',           array['RAM%']),
      (4,  'Tarjeta gráfica (opción A) · NVIDIA RTX 5070 Ti 16GB',        7750000, 'img/pc/gpu-5070ti.png',    array['Tarjeta gráfica (opción A)%']),
      (5,  'Tarjeta gráfica (opción B) · AMD RX 9070 XT 16GB',            4750000, 'img/pc/gpu-9070xt.png',    array['Tarjeta gráfica (opción B)%']),
      (6,  'Almacenamiento · Samsung 9100 Pro 2TB (Gen5)',                3750000, 'img/pc/ssd.png',           array['Almacenamiento%']),
      (7,  'Fuente · 850W 80+ Gold ATX 3.1 (Corsair RM850e o similar)',    750000, 'img/pc/fuente.png',        array['Fuente%']),
      (8,  'Refrigeración · Corsair iCUE Link Titan 360 RX RGB',          1200000, 'img/pc/refrigeracion.png', array['Refrigeración%']),
      (9,  'Ventilador trasero · 120mm (ej. Corsair iCUE Link RX120)',     200000, 'img/pc/ventilador.png',    array['Ventilador%']),
      (10, 'Chasis · Corsair 3500X LX-R RGB iCUE Link (Negro)',           1050000, 'img/pc/chasis.png',        array['Chasis%'])
    ) as t(orden, nombre, precio, imagen, patrones)
  loop
    -- ¿Ya existe esta pieza en el grupo? → actualizar imagen y precio
    update public.products
       set imagen = pieza.imagen,
           precio = pieza.precio,
           nombre = pieza.nombre
     where group_id = gid
       and nombre like any (pieza.patrones);

    -- Si no existía → crearla
    if not found then
      insert into public.products (nombre, precio, categoria, imagen, link, group_id, wishlist_id, sort_order)
      values (pieza.nombre, pieza.precio, 'pc-gamer', pieza.imagen, null, gid, lid, base + pieza.orden * 10);
    end if;
  end loop;

  raise notice 'PC Gamer lista: 10 piezas con imagen y precio.';
end;
$$;
