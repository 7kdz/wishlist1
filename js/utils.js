// =========================================================
//  UTILIDADES compartidas (sin dependencias externas)
// =========================================================

export const CACHE_KEY = "wishlist-cache-v2";

export function readCache() {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY))?.data || null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------
// UTILIDADES
// ---------------------------------------------------------

export function formatCurrency(value) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

export function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export const PLACEHOLDER_IMAGE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220' viewBox='0 0 220 220'%3E%3Crect width='220' height='220' fill='%23eeeeee'/%3E%3Ctext x='50%25' y='50%25' text-anchor='middle' dominant-baseline='middle' fill='%23999999' font-family='sans-serif' font-size='14'%3EImagen no disponible%3C/text%3E%3C/svg%3E";

// Raíz del sitio (funciona igual en tu PC y en GitHub Pages: .../Wishlist/)
const SITE_ROOT = new URL("../", import.meta.url);

/** Las imágenes guardadas en el proyecto (ej. "img/pc/chasis.png") se buscan desde la raíz. */
export function resolveImage(src) {
  if (!src) return "";
  if (/^(https?:|data:|blob:)/i.test(src)) return src;
  return new URL(src.replace(/^\/+/, ""), SITE_ROOT).href;
}

export function imgTag(src, alt, cls = "item-image") {
  return `<img src="${esc(resolveImage(src) || PLACEHOLDER_IMAGE)}" alt="${esc(alt)}" class="${cls}" loading="lazy"
    onerror="this.onerror=null;this.src='${PLACEHOLDER_IMAGE}';">`;
}

/** Grupo "conjunto": se compran todas las piezas (ej. una PC), no se elige una. */
export const isSetGroup = (group) => group?.modo === "conjunto";

/**
 * Total de un conjunto. Las piezas con "(opción ...)" en el nombre y la misma
 * pieza antes del " · " (ej. "Tarjeta gráfica (opción A) · ..." y "(opción B)")
 * cuentan una sola vez: la más cara, para que la cuenta no se quede corta.
 */
export function setTotal(members) {
  const options = new Map();
  let total = 0;
  for (const m of members) {
    const price = Number(m.precio) || 0;
    const part = String(m.nombre).split(" · ")[0];
    if (/\(opci[oó]n[^)]*\)/i.test(part)) {
      const key = part.replace(/\s*\(opci[oó]n[^)]*\)/i, "").trim().toLowerCase();
      options.set(key, Math.max(options.get(key) || 0, price));
    } else {
      total += price;
    }
  }
  for (const v of options.values()) total += v;
  return total;
}

/**
 * Construye la lista que se muestra en la página:
 * productos sueltos + tarjetas de grupo (en la posición de su primer producto).
 */
export function buildEntries(products, groups) {
  const groupsById = new Map(groups.map((g) => [g.id, g]));
  const seen = new Set();
  const entries = [];

  for (const p of products) {
    const group = p.group_id != null ? groupsById.get(p.group_id) : null;

    if (!group) {
      entries.push({ type: "product", product: p });
      continue;
    }

    if (seen.has(group.id)) continue;
    seen.add(group.id);

    const members = products.filter((x) => x.group_id === group.id);

    // Un grupo de 1 solo producto se muestra como producto normal
    if (members.length < 2) {
      entries.push({ type: "product", product: p });
      continue;
    }

    entries.push({
      type: "group",
      group,
      members,
      minPrice: Math.min(...members.map((m) => Number(m.precio) || 0)),
      total: setTotal(members),
      isSet: isSetGroup(group),
    });
  }

  return entries;
}

// ---------------------------------------------------------
// LISTAS Y COMPRAS
// ---------------------------------------------------------

/** Deja cada producto con todos los campos, aunque la base sea antigua. */
export function normalizeProduct(p) {
  return {
    ...p,
    precio: Number(p.precio) || 0,
    wishlist_id: p.wishlist_id ?? null,
    comprado: Boolean(p.comprado),
    comprado_at: p.comprado_at || null,
    precio_pagado: p.precio_pagado == null ? null : Number(p.precio_pagado),
  };
}

/** Productos de una lista. Sin tabla de listas (wishlists = null) → todos. */
export function productsOfList(products, wishlists, listId) {
  if (!wishlists || !wishlists.length) return products;
  const first = wishlists[0].id;
  return products.filter((p) => (p.wishlist_id ?? first) === listId);
}

/** Lo que realmente se pagó (si no se anotó, el precio de la wishlist). */
export const paidOf = (p) => (p.precio_pagado != null ? p.precio_pagado : p.precio);

export function formatDate(value) {
  if (!value) return "";
  const [y, m, d] = String(value).slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" });
}

export function todayISO() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

// ---------------------------------------------------------
// SERVICE WORKER (app instalable)
// ---------------------------------------------------------

export function registerSW(path) {
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register(path).catch(() => {});
    });
  }
}
