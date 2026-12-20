-- =========================================================
--  WISHLIST · Perfumes (grupo "conjunto" con los 5)
--
--  Abre este archivo en VS Code, Ctrl + A, Ctrl + C, y pega el
--  CONTENIDO en Supabase > SQL Editor > New query > Run.
--
--  Se puede ejecutar varias veces: si un perfume ya existe,
--  solo le actualiza el precio, la imagen y el link.
--
--  - Es un "conjunto" porque los quieres todos: la tarjeta
--    muestra "5 piezas · Total $3.160.000" y los 5 suman.
--  - Cada perfume se puede marcar como comprado por separado.
--  - Imágenes: PNG guardadas en el proyecto (carpeta img/perfumes/).
-- =========================================================

-- Por si el 04 no se ejecutó (no hace nada si ya existe)
alter table public.product_groups add column if not exists modo text not null default 'variantes';

do $$
declare
  gid bigint;
  lid bigint;
  base int;
  p record;
begin
  insert into public.categories (slug, label, sort_order)
  values ('perfumes', 'Perfumes', (select coalesce(max(sort_order), 0) + 10 from public.categories))
  on conflict (slug) do nothing;

  select id into gid from public.product_groups where nombre = 'Perfumes' limit 1;
  if gid is null then
    insert into public.product_groups (nombre, collage, modo)
    values ('Perfumes', false, 'conjunto')
    returning id into gid;
  else
    update public.product_groups set modo = 'conjunto' where id = gid;
  end if;

  select id into lid
    from public.wishlists
   order by (slug = 'principal') desc, sort_order, id
   limit 1;

  select coalesce(max(sort_order), 0) into base from public.products;

  for p in
    select * from (values
      (1, 'Bleu de Chanel Eau de Parfum', 960000,
          'img/perfumes/bleu-de-chanel.png',
          'https://www.chanel.com/us/fragrance/p/107360/bleu-de-chanel-eau-de-parfum-spray/',
          'Bleu de Chanel%'),
      (2, 'Jean Paul Gaultier Le Male Le Parfum', 650000,
          'img/perfumes/le-male-le-parfum.png',
          'https://www.fragrantica.es/perfume/Jean-Paul-Gaultier/Le-Male-Le-Parfum-61856.html',
          '%Le Male Le Parfum%'),
      (3, 'Prada L''Homme Eau de Toilette (2016)', 650000,
          'img/perfumes/prada-lhomme.png',
          'https://www.fragrantica.es/perfume/Prada/Prada-L-Homme-39029.html',
          'Prada L''Homme%'),
      (4, 'Valentino Uomo Born in Roma Coral Fantasy (EDT)', 350000,
          'img/perfumes/born-in-roma-coral-fantasy.png',
          'https://www.fragrantica.es/perfume/Valentino/Valentino-Uomo-Born-In-Roma-Coral-Fantasy-71761.html',
          '%Coral Fantasy%'),
      (5, 'Azzaro The Most Wanted Parfum', 550000,
          'img/perfumes/the-most-wanted-parfum.png',
          'https://www.fragrantica.es/perfume/Azzaro/The-Most-Wanted-Parfum-73664.html',
          '%The Most Wanted%')
    ) as t(orden, nombre, precio, imagen, link, patron)
  loop
    update public.products
       set nombre = p.nombre,
           precio = p.precio,
           imagen = p.imagen,
           link   = p.link
     where group_id = gid
       and nombre like p.patron;

    if not found then
      insert into public.products (nombre, precio, categoria, imagen, link, group_id, wishlist_id, sort_order)
      values (p.nombre, p.precio, 'perfumes', p.imagen, p.link, gid, lid, base + p.orden * 10);
    end if;
  end loop;

  raise notice 'Perfumes listos: 5 con imagen, precio y link.';
end;
$$;
