// =========================================================
//  STORE · acceso a datos compartido (página pública + panel)
// =========================================================

import { CACHE_KEY } from "./utils.js";
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const cfg = window.WISHLIST_CONFIG || {};

// Acepta la URL aunque se pegue con algo de más (ej. ".../rest/v1/"):
// solo se usa https://xxxx.supabase.co
function cleanUrl(url) {
  try {
    return new URL(String(url).trim()).origin;
  } catch {
    return "";
  }
}

const SUPABASE_URL = cleanUrl(cfg.supabaseUrl);
const SUPABASE_KEY = String(cfg.supabaseKey || "").trim();

export const isConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);

export const supabase = isConfigured
  ? createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: "wishlist-auth" },
    })
  : null;

export const BUCKET = "product-images";

// ---------------------------------------------------------
// LECTURA
// ---------------------------------------------------------

export async function fetchAll() {
  const [cats, prods, groups] = await Promise.all([
    supabase.from("categories").select("*").order("sort_order").order("label"),
    supabase.from("products").select("*").order("sort_order").order("id"),
    supabase.from("product_groups").select("*").order("id"),
  ]);

  for (const res of [cats, prods, groups]) {
    if (res.error) throw res.error;
  }

  const data = {
    categories: cats.data,
    products: prods.data.map((p) => ({ ...p, precio: Number(p.precio) })),
    groups: groups.data,
  };

  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), data }));
  } catch {}

  return data;
}

export * from "./utils.js";
