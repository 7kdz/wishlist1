// =========================================================
//  UTILIDADES compartidas (sin dependencias externas)
// =========================================================

export const CACHE_KEY = "wishlist-cache-v1";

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

export function imgTag(src, alt, cls = "item-image") {
  return `<img src="${esc(src || PLACEHOLDER_IMAGE)}" alt="${esc(alt)}" class="${cls}" loading="lazy"
    onerror="this.onerror=null;this.src='${PLACEHOLDER_IMAGE}';">`;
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
    });
  }

  return entries;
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
