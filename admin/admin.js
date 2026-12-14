// =========================================================
//  PANEL DE ADMINISTRACIÓN · Wishlist
// =========================================================

import {
  supabase,
  isConfigured,
  BUCKET,
  fetchAll,
  formatCurrency,
  esc,
  imgTag,
  PLACEHOLDER_IMAGE,
  registerSW,
} from "../js/store.js";

registerSW("../sw.js");

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];


// =========================================================
// ÍCONOS
// =========================================================

const ICON = {
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>',
  grip: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>',
  layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m12 2 10 5-10 5L2 7Z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M20 6 9 17l-5-5"/></svg>',
  filter: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16"></path><path d="M7 12h10"></path><path d="M10 18h4"></path></svg>',
  arrow: '<svg class="select-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"></path></svg>',
};


// =========================================================
// ESTADO
// =========================================================

const state = {
  categories: [],
  products: [],
  groups: [],
  tab: localStorage.getItem("admin-tab") || "products",
  search: "",
  category: "all",
  reorder: false,
};

const labelOf = (slug) => state.categories.find((c) => c.slug === slug)?.label || slug || "Sin categoría";
const groupById = (id) => state.groups.find((g) => g.id === id);
const membersOf = (groupId) => state.products.filter((p) => p.group_id === groupId);
const isTyping = (el) => el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);

function slugify(text) {
  return String(text)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "categoria";
}

const thousands = new Intl.NumberFormat("es-CO");
const parsePrice = (str) => Number(String(str).replace(/\D/g, "")) || 0;

function errorText(error) {
  const msg = String(error?.message || error || "");
  if (/failed to fetch|network/i.test(msg)) return "Sin conexión. Revisa tu internet.";
  if (/row-level security|permission|not authorized|no autorizado/i.test(msg)) return "Tu cuenta no tiene permisos para hacer esto.";
  if (/relation .* does not exist|schema cache/i.test(msg)) return "Falta ejecutar supabase/schema.sql en Supabase.";
  if (/duplicate key/i.test(msg)) return "Ya existe uno con ese nombre.";
  return msg || "Algo salió mal.";
}


// =========================================================
// VISTAS
// =========================================================

function showView(id) {
  for (const v of ["bootView", "setupView", "loginView", "appView"]) {
    $("#" + v).hidden = v !== id;
  }
}


// =========================================================
// NOTIFICACIONES
//   toast("Hecho") · await toast("Eliminado", { action: "Deshacer" }) → true si lo tocó
// =========================================================

function toast(message, { type = "ok", action, duration } = {}) {
  return new Promise((resolve) => {
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.innerHTML = `<span class="toast-dot"></span><span>${esc(message)}</span>`;

    let done = false;
    const finish = (result) => {
      if (done) return;
      done = true;
      el.classList.add("out");
      setTimeout(() => el.remove(), 250);
      resolve(result);
    };

    if (action) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = action;
      btn.addEventListener("click", () => finish(true));
      el.appendChild(btn);
    }

    $("#toasts").appendChild(el);
    setTimeout(() => finish(false), duration ?? (action ? 5500 : type === "error" ? 4500 : 2600));
  });
}


// =========================================================
// MODALES
// =========================================================

const modalStack = [];

function openModal(el) {
  el.classList.add("active");
  document.body.classList.add("modal-open");
  if (!modalStack.includes(el)) modalStack.push(el);
}

function closeModal(el) {
  el.classList.remove("active");
  const i = modalStack.indexOf(el);
  if (i >= 0) modalStack.splice(i, 1);
  if (!modalStack.length) document.body.classList.remove("modal-open");
}

function requestClose(el) {
  if (el._onRequestClose) el._onRequestClose();
  else closeModal(el);
}

for (const modal of $$(".modal")) {
  modal.addEventListener("mousedown", (e) => {
    if (e.target === modal) requestClose(modal);
  });
  for (const btn of $$("[data-close]", modal)) {
    btn.addEventListener("click", () => requestClose(modal));
  }
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && modalStack.length) {
    if ($(".custom-select.open")) return closeAllSelects();
    requestClose(modalStack[modalStack.length - 1]);
  }
});


// ---------------------------------------------------------
// Diálogo de confirmar / pedir texto
// ---------------------------------------------------------

const dialog = $("#dialog");

function openDialog({ title, message = "", input = false, value = "", placeholder = "", confirmText = "Aceptar", danger = false }) {
  return new Promise((resolve) => {
    $("#dialogTitle").textContent = title;
    $("#dialogMessage").textContent = message;
    $("#dialogMessage").hidden = !message;

    const field = $("#dialogInput");
    field.hidden = !input;
    field.value = value;
    field.placeholder = placeholder;
    field.classList.remove("invalid");

    const ok = $("#dialogOk");
    ok.textContent = confirmText;
    ok.classList.toggle("danger", danger);

    const form = $("#dialogForm");

    const cleanup = (result) => {
      form.onsubmit = null;
      $("#dialogCancel").onclick = null;
      dialog._onRequestClose = null;
      closeModal(dialog);
      resolve(result);
    };

    form.onsubmit = (e) => {
      e.preventDefault();
      if (input) {
        const text = field.value.trim();
        if (!text) {
          field.classList.remove("invalid");
          void field.offsetWidth;
          field.classList.add("invalid");
          return;
        }
        cleanup(text);
      } else {
        cleanup(true);
      }
    };

    $("#dialogCancel").onclick = () => cleanup(input ? null : false);
    dialog._onRequestClose = () => cleanup(input ? null : false);

    openModal(dialog);
    setTimeout(() => (input ? field : ok).focus(), 60);
  });
}

const confirmDialog = (opts) => openDialog({ confirmText: "Eliminar", danger: true, ...opts });
const promptDialog = (opts) => openDialog({ input: true, confirmText: "Crear", ...opts });


// =========================================================
// SELECT PERSONALIZADO (mismo diseño que la página)
// =========================================================

function closeAllSelects(except) {
  for (const s of $$(".custom-select.open")) if (s !== except) s.classList.remove("open");
}

document.addEventListener("click", (e) => {
  if (!e.target.closest(".custom-select")) closeAllSelects();
});

function createSelect({ label, options = [], value = "", onChange }) {
  const root = document.createElement("div");
  root.className = "custom-select";
  root.innerHTML = `
    <div class="select-trigger" tabindex="0">
      <div class="select-trigger-left">
        <div class="select-icon">${ICON.filter}</div>
        <div class="select-text">
          <span class="select-label">${esc(label)}</span>
          <span class="select-value"></span>
        </div>
      </div>
      ${ICON.arrow}
    </div>
    <div class="select-menu"></div>
  `;

  const trigger = $(".select-trigger", root);
  const menu = $(".select-menu", root);
  const valueEl = $(".select-value", root);

  const api = {
    el: root,
    value: String(value),
    options,

    setOptions(opts) {
      api.options = opts;
      render();
    },

    setValue(v) {
      api.value = String(v ?? "");
      render();
    },

    setDisabled(flag) {
      root.classList.toggle("is-disabled", flag);
    },
  };

  function render() {
    menu.innerHTML = "";
    for (const opt of api.options) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "select-option" + (opt.special ? " special" : "");
      if (String(opt.value) === api.value && !opt.special) btn.classList.add("active");
      btn.innerHTML = `
        <span class="option-left">
          ${opt.special ? "" : '<span class="option-dot"></span>'}
          <span>${esc(opt.label)}</span>
        </span>
        ${opt.count != null ? `<span class="option-count">${opt.count}</span>` : ""}
      `;
      btn.addEventListener("click", () => {
        root.classList.remove("open");
        const previous = api.value;
        if (!opt.special) api.setValue(opt.value);
        onChange?.(String(opt.value), previous);
      });
      menu.appendChild(btn);
    }
    const current = api.options.find((o) => String(o.value) === api.value);
    valueEl.textContent = current ? current.label : api.options[0]?.label || "";
  }

  const toggle = () => {
    closeAllSelects(root);
    root.classList.toggle("open");
  };

  trigger.addEventListener("click", toggle);
  trigger.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggle();
    }
  });

  render();
  return api;
}


// =========================================================
// NÚMEROS ANIMADOS
// =========================================================

function animateNumber(el, to, format = (n) => String(Math.round(n))) {
  const from = Number(el.dataset.value || 0);
  el.dataset.value = to;
  if (from === to || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    el.textContent = format(to);
    return;
  }
  const start = performance.now();
  const duration = 650;
  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = format(from + (to - from) * eased);
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}


// =========================================================
// DATOS
// =========================================================

async function reload() {
  try {
    const data = await fetchAll();
    Object.assign(state, data);
    renderAll();
  } catch (error) {
    console.error(error);
    toast(errorText(error), { type: "error" });
  }
}

function renderAll() {
  renderStats();
  refreshFilterOptions();
  renderProducts();
  renderGroups();
  renderCategories();
}

function renderStats() {
  const total = state.products.reduce((sum, p) => sum + (Number(p.precio) || 0), 0);
  const activeGroups = state.groups.filter((g) => membersOf(g.id).length >= 2).length;

  animateNumber($("#statProducts"), state.products.length);
  animateNumber($("#statTotal"), total, (n) => formatCurrency(Math.round(n)));
  animateNumber($("#statGroups"), activeGroups);
  animateNumber($("#statCategories"), state.categories.length);
}

function flashCard(selector) {
  requestAnimationFrame(() => {
    const card = $(selector);
    if (!card) return;
    card.scrollIntoView({ block: "nearest", behavior: "smooth" });
    card.classList.remove("flash");
    void card.offsetWidth;
    card.classList.add("flash");
  });
}


// ---------------------------------------------------------
// Imágenes en Supabase Storage
// ---------------------------------------------------------

const STORAGE_MARK = `/storage/v1/object/public/${BUCKET}/`;

function storagePath(url) {
  if (!url || !url.includes(STORAGE_MARK)) return null;
  return decodeURIComponent(url.split(STORAGE_MARK)[1].split("?")[0]);
}

async function removeStoredImage(url) {
  const path = storagePath(url);
  if (!path) return;
  // No borrar si otro producto (ej. un duplicado) usa la misma imagen
  if (state.products.some((p) => p.imagen === url)) return;
  await supabase.storage.from(BUCKET).remove([path]);
}

async function compressImage(file) {
  if (!/^image\/(png|jpe?g|webp|avif)$/i.test(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const MAX = 1400;
    const scale = Math.min(1, MAX / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((r) => canvas.toBlob(r, "image/webp", 0.86));
    if (!blob || blob.type !== "image/webp" || blob.size >= file.size) return file;
    return new File([blob], "imagen.webp", { type: "image/webp" });
  } catch {
    return file;
  }
}

async function uploadImage(file) {
  const optimized = await compressImage(file);
  const ext = (optimized.type.split("/")[1] || "png").replace("jpeg", "jpg").replace("svg+xml", "svg");
  const path = `products/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, optimized, { contentType: optimized.type, cacheControl: "31536000", upsert: false });

  if (error) throw error;

  return {
    path,
    url: supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl,
  };
}


// =========================================================
// PESTAÑAS
// =========================================================

function moveIndicator() {
  const active = $(".tab.active");
  const indicator = $("#tabIndicator");
  if (!active || !active.offsetWidth) return;
  indicator.style.width = active.offsetWidth + "px";
  indicator.style.transform = `translateX(${active.offsetLeft}px)`;
}

function setTab(tab) {
  if (state.reorder && tab !== "products") toggleReorder(false);
  state.tab = tab;
  localStorage.setItem("admin-tab", tab);
  for (const t of $$(".tab")) t.classList.toggle("active", t.dataset.tab === tab);
  for (const p of $$(".panel")) p.hidden = p.dataset.panel !== tab;
  moveIndicator();
}

for (const t of $$(".tab")) t.addEventListener("click", () => setTab(t.dataset.tab));
window.addEventListener("resize", moveIndicator);


// =========================================================
// PRODUCTOS
// =========================================================

const productGrid = $("#productGrid");
const productSearch = $("#productSearch");

const categoryFilter = createSelect({
  label: "FILTRAR POR",
  value: "all",
  onChange: (v) => {
    state.category = v;
    renderProducts();
  },
});
$("#productCategorySlot").replaceWith(categoryFilter.el);

function refreshFilterOptions() {
  const opts = [
    { value: "all", label: "Todas", count: state.products.length },
    ...state.categories.map((c) => ({
      value: c.slug,
      label: c.label,
      count: state.products.filter((p) => p.categoria === c.slug).length,
    })),
  ];
  const orphans = state.products.filter((p) => !p.categoria).length;
  if (orphans) opts.push({ value: "__none__", label: "Sin categoría", count: orphans });

  if (!opts.some((o) => o.value === state.category)) state.category = "all";
  categoryFilter.setOptions(opts);
  categoryFilter.setValue(state.category);
}

function filteredProducts() {
  if (state.reorder) return state.products;
  const q = state.search.toLowerCase().trim();
  return state.products.filter((p) => {
    const catOk =
      state.category === "all" ||
      (state.category === "__none__" ? !p.categoria : p.categoria === state.category);
    if (!catOk) return false;
    if (!q) return true;
    const group = groupById(p.group_id);
    return [p.nombre, labelOf(p.categoria), group?.nombre, p.link].join(" ").toLowerCase().includes(q);
  });
}

function productCard(p, i) {
  const group = groupById(p.group_id);
  const card = document.createElement("div");
  card.className = "cart-item";
  card.dataset.id = p.id;
  card.style.setProperty("--i", Math.min(i, 16));
  card.tabIndex = 0;

  card.innerHTML = `
    <div class="card-actions">
      <button class="card-btn" type="button" data-action="duplicate" title="Duplicar" aria-label="Duplicar">${ICON.copy}</button>
      <button class="card-btn danger" type="button" data-action="delete" title="Eliminar" aria-label="Eliminar">${ICON.trash}</button>
    </div>
    ${imgTag(p.imagen, p.nombre)}
    <div class="item-title">${esc(p.nombre)}</div>
    <div class="chips">
      <span class="item-source">${esc(labelOf(p.categoria))}</span>
      ${group ? `<span class="chip-variant" title="Variante de ${esc(group.nombre)}">${ICON.layers}${esc(group.nombre)}</span>` : ""}
    </div>
    <div class="item-price">${formatCurrency(p.precio)}</div>
  `;

  card.addEventListener("click", (e) => {
    if (state.reorder) return;
    const action = e.target.closest("[data-action]")?.dataset.action;
    if (action === "duplicate") return duplicateProduct(p);
    if (action === "delete") return deleteProduct(p);
    openProductForm(p);
  });

  card.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target === card && !state.reorder) openProductForm(p);
  });

  return card;
}

function renderProducts() {
  const list = filteredProducts();
  productGrid.innerHTML = "";
  list.forEach((p, i) => productGrid.appendChild(productCard(p, i)));

  $("#productsEmpty").hidden = list.length > 0;
  $("#productsEmpty").textContent = state.products.length
    ? "Ningún producto coincide con la búsqueda."
    : "Aún no tienes productos. Toca “Nuevo producto” para empezar.";
  $("#productsCount").textContent =
    list.length === state.products.length
      ? `${list.length} productos`
      : `${list.length} de ${state.products.length}`;
}

productSearch.addEventListener("input", () => {
  state.search = productSearch.value;
  productSearch.parentElement.classList.toggle("has-text", productSearch.value.length > 0);
  renderProducts();
});

$("#productSearchClear").addEventListener("click", () => {
  productSearch.value = "";
  state.search = "";
  productSearch.parentElement.classList.remove("has-text");
  renderProducts();
  productSearch.focus();
});


// ---------------------------------------------------------
// Duplicar / eliminar
// ---------------------------------------------------------

async function duplicateProduct(p) {
  const { data, error } = await supabase
    .from("products")
    .insert({
      nombre: `${p.nombre} (copia)`,
      precio: p.precio,
      categoria: p.categoria,
      imagen: p.imagen,
      link: p.link,
      group_id: p.group_id,
      sort_order: p.sort_order + 1,
    })
    .select()
    .single();

  if (error) return toast(errorText(error), { type: "error" });

  await reload();
  flashCard(`#productGrid [data-id="${data.id}"]`);
  toast("Producto duplicado");
}

async function deleteProduct(p) {
  const ok = await confirmDialog({
    title: "¿Eliminar producto?",
    message: `“${p.nombre}” se quitará de tu wishlist.`,
  });
  if (!ok) return false;

  // Quitarlo de la vista al instante
  state.products = state.products.filter((x) => x.id !== p.id);
  renderAll();

  const { error } = await supabase.from("products").delete().eq("id", p.id);
  if (error) {
    toast(errorText(error), { type: "error" });
    await reload();
    return false;
  }

  const undo = await toast("Producto eliminado", { action: "Deshacer" });

  if (undo) {
    const { created_at, updated_at, ...row } = p;
    if (row.group_id && !groupById(row.group_id)) row.group_id = null;
    const { error: err } = await supabase.from("products").insert(row);
    if (err) toast(errorText(err), { type: "error" });
    else toast("Producto restaurado");
    await reload();
    flashCard(`#productGrid [data-id="${p.id}"]`);
  } else {
    await removeStoredImage(p.imagen).catch(() => {});
  }
  return true;
}


// ---------------------------------------------------------
// Ordenar (arrastrar y soltar)
// ---------------------------------------------------------

let SortableLib = null;
let productSortable = null;

async function loadSortable() {
  if (!SortableLib) {
    SortableLib = (await import("https://cdn.jsdelivr.net/npm/sortablejs@1.15.6/+esm")).default;
  }
  return SortableLib;
}

async function toggleReorder(force) {
  state.reorder = typeof force === "boolean" ? force : !state.reorder;

  const btn = $("#reorderBtn");
  btn.classList.toggle("is-active", state.reorder);
  $("span", btn).textContent = state.reorder ? "Listo" : "Ordenar";
  $("#reorderBanner").hidden = !state.reorder;
  productGrid.classList.toggle("reordering", state.reorder);
  productSearch.parentElement.classList.toggle("is-disabled", state.reorder);
  categoryFilter.setDisabled(state.reorder);

  productSortable?.destroy();
  productSortable = null;
  renderProducts();

  if (state.reorder) {
    try {
      const Sortable = await loadSortable();
      productSortable = Sortable.create(productGrid, {
        animation: 200,
        delay: 160,
        delayOnTouchOnly: true,
        ghostClass: "sortable-ghost",
        chosenClass: "sortable-chosen",
        onEnd: saveProductOrder,
      });
    } catch (error) {
      toast("No se pudo cargar la función de ordenar.", { type: "error" });
      toggleReorder(false);
    }
  }
}

async function saveProductOrder() {
  const ids = $$(".cart-item", productGrid).map((el) => Number(el.dataset.id));
  const byId = new Map(state.products.map((p) => [p.id, p]));
  state.products = ids.map((id, i) => ({ ...byId.get(id), sort_order: (i + 1) * 10 }));

  const { error } = await supabase.rpc("reorder_products", { ids });
  if (error) {
    toast(errorText(error), { type: "error" });
    await reload();
  } else {
    toast("Orden guardado");
  }
}

$("#reorderBtn").addEventListener("click", () => toggleReorder());


// =========================================================
// FORMULARIO DE PRODUCTO
// =========================================================

const productModal = $("#productModal");

const pf = {
  editing: null,
  initial: "",
  uploaded: [], // archivos subidos en esta edición (para limpiar si se cancela)
  name: $("#fName"),
  price: $("#fPrice"),
  link: $("#fLink"),
  image: $("#fImage"),
  dropzone: $("#dropzone"),
};

pf.category = createSelect({
  label: "CATEGORÍA",
  onChange: async (value, previous) => {
    if (value !== "__new__") return updatePreview();
    const label = await promptDialog({ title: "Nueva categoría", placeholder: "Ej. Nike" });
    if (!label) return pf.category.setValue(previous);
    const slug = await createCategory(label);
    pf.category.setOptions(categoryOptions());
    pf.category.setValue(slug || previous);
    updatePreview();
  },
});
$("#fCategorySlot").replaceWith(pf.category.el);

pf.group = createSelect({
  label: "GRUPO",
  onChange: async (value, previous) => {
    if (value !== "__new__") return;
    const nombre = await promptDialog({
      title: "Nuevo grupo de variantes",
      message: "Ej. “AirPods” para juntar AirPods Pro 2 y AirPods Pro 3.",
      placeholder: "Nombre del grupo",
    });
    if (!nombre) return pf.group.setValue(previous);
    const { data, error } = await supabase.from("product_groups").insert({ nombre }).select().single();
    if (error) {
      toast(errorText(error), { type: "error" });
      return pf.group.setValue(previous);
    }
    state.groups.push(data);
    pf.group.setOptions(groupOptions());
    pf.group.setValue(data.id);
    renderGroups();
  },
});
$("#fGroupSlot").replaceWith(pf.group.el);

function categoryOptions() {
  return [
    { value: "", label: "Sin categoría" },
    ...state.categories.map((c) => ({ value: c.slug, label: c.label })),
    { value: "__new__", label: "＋ Nueva categoría", special: true },
  ];
}

function groupOptions() {
  return [
    { value: "", label: "Ninguno (producto suelto)" },
    ...state.groups.map((g) => ({ value: g.id, label: g.nombre, count: membersOf(g.id).length })),
    { value: "__new__", label: "＋ Nuevo grupo", special: true },
  ];
}

function snapshot() {
  return JSON.stringify([pf.name.value, pf.price.value, pf.category.value, pf.link.value, pf.image.value, pf.group.value]);
}

function openProductForm(product = null) {
  pf.editing = product;
  pf.uploaded = [];

  $("#productModalTitle").textContent = product ? "Editar producto" : "Nuevo producto";
  $("#productDelete").hidden = !product;

  pf.name.value = product?.nombre || "";
  pf.price.value = product ? thousands.format(product.precio) : "";
  pf.link.value = product?.link || "";
  pf.image.value = product?.imagen || "";

  pf.category.setOptions(categoryOptions());
  pf.category.setValue(
    product ? product.categoria || "" : state.category !== "all" && state.category !== "__none__" ? state.category : ""
  );

  pf.group.setOptions(groupOptions());
  pf.group.setValue(product?.group_id ?? "");

  for (const el of [pf.name, pf.price]) el.classList.remove("invalid");
  $("#productSave").classList.remove("loading");

  updateImage();
  updatePreview();
  updateLinkButton();
  pf.initial = snapshot();

  openModal(productModal);
  $(".modal-body", productModal).scrollTop = 0;
  if (matchMedia("(hover: hover)").matches) setTimeout(() => pf.name.focus(), 80);
}

productModal._onRequestClose = async () => {
  if (snapshot() !== pf.initial) {
    const discard = await confirmDialog({
      title: "¿Descartar cambios?",
      message: "Los cambios que no guardaste se perderán.",
      confirmText: "Descartar",
    });
    if (!discard) return;
  }
  cleanupUploads();
  closeModal(productModal);
};

function cleanupUploads(keepUrl) {
  const paths = pf.uploaded.filter((p) => storagePath(keepUrl) !== p);
  if (paths.length) supabase.storage.from(BUCKET).remove(paths).catch(() => {});
  pf.uploaded = [];
}

// Vista previa en vivo
function updatePreview() {
  const nombre = pf.name.value.trim() || "Nombre del producto";
  const cat = pf.category.value;
  $("#previewCard").innerHTML = `
    ${imgTag(pf.image.value.trim(), nombre)}
    <div class="item-title">${esc(nombre)}</div>
    <div class="item-source">${esc(cat ? labelOf(cat) : "Sin categoría")}</div>
    <div class="item-price">${formatCurrency(parsePrice(pf.price.value))}</div>
  `;
}

function updateImage() {
  const url = pf.image.value.trim();
  const img = $("#dropzoneImg");
  $("#imageRemove").hidden = !url;
  $("#dropzoneEmpty").hidden = Boolean(url);
  img.hidden = !url;
  if (url) {
    img.onerror = () => {
      img.onerror = null;
      img.src = PLACEHOLDER_IMAGE;
    };
    img.src = url;
  } else {
    img.removeAttribute("src");
  }
}

function updateLinkButton() {
  const url = pf.link.value.trim();
  const a = $("#fLinkOpen");
  a.classList.toggle("disabled", !url);
  a.href = url ? (/^https?:\/\//i.test(url) ? url : "https://" + url) : "#";
}

pf.name.addEventListener("input", () => {
  pf.name.classList.remove("invalid");
  updatePreview();
});

pf.price.addEventListener("input", () => {
  const digits = pf.price.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  pf.price.value = digits ? thousands.format(Number(digits)) : "";
  pf.price.classList.remove("invalid");
  updatePreview();
});

pf.link.addEventListener("input", updateLinkButton);

let imageTimer;
pf.image.addEventListener("input", () => {
  clearTimeout(imageTimer);
  imageTimer = setTimeout(() => {
    updateImage();
    updatePreview();
  }, 250);
});

$("#imageRemove").addEventListener("click", (e) => {
  e.stopPropagation();
  pf.image.value = "";
  updateImage();
  updatePreview();
});

// Subida de imágenes: clic, arrastrar o pegar
async function handleImageFile(file) {
  if (!file || !file.type.startsWith("image/")) {
    return toast("Ese archivo no es una imagen.", { type: "error" });
  }
  if (file.size > 15 * 1024 * 1024) {
    return toast("La imagen pesa más de 15 MB.", { type: "error" });
  }

  pf.dropzone.classList.add("loading");
  try {
    const { path, url } = await uploadImage(file);
    pf.uploaded.push(path);
    pf.image.value = url;
    updateImage();
    updatePreview();
    toast("Imagen subida");
  } catch (error) {
    console.error(error);
    toast(errorText(error), { type: "error" });
  } finally {
    pf.dropzone.classList.remove("loading");
  }
}

pf.dropzone.addEventListener("click", () => $("#fileInput").click());
pf.dropzone.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    $("#fileInput").click();
  }
});

$("#fileInput").addEventListener("change", (e) => {
  handleImageFile(e.target.files[0]);
  e.target.value = "";
});

for (const type of ["dragenter", "dragover"]) {
  pf.dropzone.addEventListener(type, (e) => {
    e.preventDefault();
    pf.dropzone.classList.add("dragover");
  });
}

for (const type of ["dragleave", "drop"]) {
  pf.dropzone.addEventListener(type, (e) => {
    e.preventDefault();
    pf.dropzone.classList.remove("dragover");
  });
}

pf.dropzone.addEventListener("drop", (e) => {
  const file = e.dataTransfer.files[0];
  if (file) return handleImageFile(file);

  // Imagen arrastrada desde otra página web → usar su URL
  const url = e.dataTransfer.getData("text/uri-list") || e.dataTransfer.getData("text/plain");
  if (/^https?:\/\//i.test(url)) {
    pf.image.value = url.trim();
    updateImage();
    updatePreview();
  }
});

window.addEventListener("paste", (e) => {
  if (!productModal.classList.contains("active") || modalStack.at(-1) !== productModal) return;
  const file = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith("image/"));
  if (file) {
    e.preventDefault();
    handleImageFile(file);
  }
});

// Guardar
$("#productForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const nombre = pf.name.value.trim();
  if (!nombre) {
    pf.name.classList.remove("invalid");
    void pf.name.offsetWidth;
    pf.name.classList.add("invalid");
    pf.name.focus();
    return toast("Ponle un nombre al producto.", { type: "error" });
  }

  let link = pf.link.value.trim();
  if (link && !/^https?:\/\//i.test(link)) link = "https://" + link;

  const row = {
    nombre,
    precio: parsePrice(pf.price.value),
    categoria: pf.category.value || null,
    imagen: pf.image.value.trim() || null,
    link: link || null,
    group_id: pf.group.value ? Number(pf.group.value) : null,
  };

  const saveBtn = $("#productSave");
  saveBtn.classList.add("loading");

  const editing = pf.editing;
  let result;

  if (editing) {
    result = await supabase.from("products").update(row).eq("id", editing.id).select().single();
  } else {
    const maxOrder = Math.max(0, ...state.products.map((p) => p.sort_order || 0));
    result = await supabase.from("products").insert({ ...row, sort_order: maxOrder + 10 }).select().single();
  }

  saveBtn.classList.remove("loading");

  if (result.error) return toast(errorText(result.error), { type: "error" });

  cleanupUploads(row.imagen);
  closeModal(productModal);

  await reload();

  if (editing && editing.imagen && editing.imagen !== row.imagen) {
    removeStoredImage(editing.imagen).catch(() => {});
  }

  if (!editing && state.tab !== "products") setTab("products");
  flashCard(`#productGrid [data-id="${result.data.id}"]`);
  toast(editing ? "Cambios guardados" : "Producto agregado");
});

$("#productDelete").addEventListener("click", async () => {
  const product = pf.editing;
  if (!product) return;
  cleanupUploads();
  closeModal(productModal);
  const deleted = await deleteProduct(product);
  if (!deleted) openProductForm(product);
});


// =========================================================
// GRUPOS DE VARIANTES
// =========================================================

const groupGrid = $("#groupGrid");
const groupModal = $("#groupModal");

const gf = {
  editing: null,
  selected: new Set(),
  initial: "",
  name: $("#gName"),
  collage: $("#gCollage"),
  search: $("#gSearch"),
};

function groupCard(g, i) {
  const members = membersOf(g.id);
  const card = document.createElement("div");
  card.className = "cart-item";
  card.dataset.id = g.id;
  card.tabIndex = 0;
  card.style.setProperty("--i", Math.min(i, 16));

  const image =
    g.collage && members.length >= 2
      ? `<div class="group-image">${imgTag(members[0].imagen, members[0].nombre, "")}${imgTag(members[1].imagen, members[1].nombre, "")}</div>`
      : imgTag(members[0]?.imagen, g.nombre);

  const min = members.length ? Math.min(...members.map((m) => m.precio)) : 0;

  card.innerHTML = `
    <div class="card-actions">
      <button class="card-btn danger" type="button" data-action="delete" title="Eliminar grupo" aria-label="Eliminar grupo">${ICON.trash}</button>
    </div>
    ${image}
    <div class="item-title">${esc(g.nombre)}</div>
    <div class="chips">
      <span class="item-source">${members.length} ${members.length === 1 ? "variante" : "variantes"}</span>
      ${members.length < 2 ? '<span class="chip-variant">Necesita 2 o más</span>' : ""}
    </div>
    <div class="item-price">${members.length ? "Desde " + formatCurrency(min) : "Sin productos"}</div>
  `;

  card.addEventListener("click", (e) => {
    if (e.target.closest('[data-action="delete"]')) return deleteGroup(g);
    openGroupForm(g);
  });

  card.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target === card) openGroupForm(g);
  });

  return card;
}

function renderGroups() {
  groupGrid.innerHTML = "";
  state.groups.forEach((g, i) => groupGrid.appendChild(groupCard(g, i)));
  $("#groupsEmpty").hidden = state.groups.length > 0;
}

function gSnapshot() {
  return JSON.stringify([gf.name.value, gf.collage.checked, [...gf.selected].sort()]);
}

function openGroupForm(group = null) {
  gf.editing = group;
  gf.name.value = group?.nombre || "";
  gf.collage.checked = Boolean(group?.collage);
  gf.search.value = "";
  gf.selected = new Set(group ? membersOf(group.id).map((p) => p.id) : []);
  gf.name.classList.remove("invalid");

  $("#groupModalTitle").textContent = group ? "Editar grupo" : "Nuevo grupo";
  $("#groupDelete").hidden = !group;

  renderPicker();
  gf.initial = gSnapshot();
  openModal(groupModal);
  $(".modal-body", groupModal).scrollTop = 0;
  if (matchMedia("(hover: hover)").matches) setTimeout(() => gf.name.focus(), 80);
}

groupModal._onRequestClose = async () => {
  if (gSnapshot() !== gf.initial) {
    const discard = await confirmDialog({
      title: "¿Descartar cambios?",
      message: "Los cambios que no guardaste se perderán.",
      confirmText: "Descartar",
    });
    if (!discard) return;
  }
  closeModal(groupModal);
};

function renderPicker() {
  const q = gf.search.value.toLowerCase().trim();
  const picker = $("#gPicker");
  picker.innerHTML = "";

  // Seleccionados primero
  const list = state.products
    .filter((p) => !q || p.nombre.toLowerCase().includes(q))
    .sort((a, b) => Number(gf.selected.has(b.id)) - Number(gf.selected.has(a.id)));

  for (const p of list) {
    const other = p.group_id && p.group_id !== gf.editing?.id ? groupById(p.group_id) : null;
    const row = document.createElement("button");
    row.type = "button";
    row.className = "pick-row" + (gf.selected.has(p.id) ? " selected" : "");
    row.innerHTML = `
      ${imgTag(p.imagen, p.nombre, "")}
      <div class="pick-info">
        <strong>${esc(p.nombre)}</strong>
        <small>${formatCurrency(p.precio)}${other ? ` · ahora en “${esc(other.nombre)}”` : ""}</small>
      </div>
      <span class="pick-check">${ICON.check}</span>
    `;
    row.addEventListener("click", () => {
      if (gf.selected.has(p.id)) gf.selected.delete(p.id);
      else gf.selected.add(p.id);
      row.classList.toggle("selected");
      $("#gSelectedCount").textContent = gf.selected.size;
    });
    picker.appendChild(row);
  }

  if (!list.length) picker.innerHTML = '<div class="empty-state">Sin resultados.</div>';
  $("#gSelectedCount").textContent = gf.selected.size;
}

gf.search.addEventListener("input", renderPicker);

$("#groupForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const nombre = gf.name.value.trim();
  if (!nombre) {
    gf.name.classList.remove("invalid");
    void gf.name.offsetWidth;
    gf.name.classList.add("invalid");
    return toast("Ponle un nombre al grupo.", { type: "error" });
  }

  const btn = $("#groupSave");
  btn.classList.add("loading");

  try {
    let id = gf.editing?.id;
    const fields = { nombre, collage: gf.collage.checked };

    if (id) {
      const { error } = await supabase.from("product_groups").update(fields).eq("id", id);
      if (error) throw error;
    } else {
      const { data, error } = await supabase.from("product_groups").insert(fields).select().single();
      if (error) throw error;
      id = data.id;
    }

    const selected = [...gf.selected];
    const removed = membersOf(id).map((p) => p.id).filter((pid) => !gf.selected.has(pid));

    if (selected.length) {
      const { error } = await supabase.from("products").update({ group_id: id }).in("id", selected);
      if (error) throw error;
    }
    if (removed.length) {
      const { error } = await supabase.from("products").update({ group_id: null }).in("id", removed);
      if (error) throw error;
    }

    closeModal(groupModal);
    await reload();
    flashCard(`#groupGrid [data-id="${id}"]`);
    toast(gf.editing ? "Grupo actualizado" : "Grupo creado");
  } catch (error) {
    toast(errorText(error), { type: "error" });
  } finally {
    btn.classList.remove("loading");
  }
});

async function deleteGroup(g) {
  const n = membersOf(g.id).length;
  const ok = await confirmDialog({
    title: "¿Eliminar grupo?",
    message: n
      ? `Los ${n} productos de “${g.nombre}” no se borran: vuelven a mostrarse sueltos.`
      : `Se eliminará “${g.nombre}”.`,
  });
  if (!ok) return false;

  const { error } = await supabase.from("product_groups").delete().eq("id", g.id);
  if (error) {
    toast(errorText(error), { type: "error" });
    return false;
  }
  await reload();
  toast("Grupo eliminado");
  return true;
}

$("#groupDelete").addEventListener("click", async () => {
  const g = gf.editing;
  if (!g) return;
  if (await deleteGroup(g)) closeModal(groupModal);
});

$("#newGroupBtn").addEventListener("click", () => openGroupForm());


// =========================================================
// CATEGORÍAS
// =========================================================

const categoryList = $("#categoryList");
let categorySortable = null;

async function createCategory(label) {
  let slug = slugify(label);
  let n = 2;
  while (state.categories.some((c) => c.slug === slug)) slug = `${slugify(label)}-${n++}`;

  const sort_order = Math.max(0, ...state.categories.map((c) => c.sort_order || 0)) + 10;
  const { data, error } = await supabase.from("categories").insert({ slug, label, sort_order }).select().single();

  if (error) {
    toast(errorText(error), { type: "error" });
    return null;
  }

  state.categories.push(data);
  renderStats();
  refreshFilterOptions();
  renderCategories();
  toast(`Categoría “${label}” creada`);
  return slug;
}

function renderCategories() {
  categoryList.innerHTML = "";

  if (!state.categories.length) {
    categoryList.innerHTML = '<div class="empty-state">Aún no tienes categorías.</div>';
    return;
  }

  state.categories.forEach((c, i) => {
    const count = state.products.filter((p) => p.categoria === c.slug).length;
    const row = document.createElement("div");
    row.className = "list-row";
    row.dataset.slug = c.slug;
    row.style.setProperty("--i", i);
    row.innerHTML = `
      <span class="handle" title="Arrastra para ordenar">${ICON.grip}</span>
      <div class="list-main">
        <strong>${esc(c.label)}</strong>
        <small>${esc(c.slug)}</small>
      </div>
      <span class="count-pill" title="Productos">${count}</span>
      <button class="card-btn" type="button" data-action="edit" title="Renombrar" aria-label="Renombrar">${ICON.edit}</button>
      <button class="card-btn danger" type="button" data-action="delete" title="Eliminar" aria-label="Eliminar">${ICON.trash}</button>
    `;

    row.addEventListener("click", async (e) => {
      const action = e.target.closest("[data-action]")?.dataset.action;
      if (action === "edit") renameCategory(c);
      if (action === "delete") deleteCategory(c, count);
    });

    categoryList.appendChild(row);
  });

  setupCategorySort();
}

async function setupCategorySort() {
  try {
    const Sortable = await loadSortable();
    categorySortable?.destroy();
    categorySortable = Sortable.create(categoryList, {
      handle: ".handle",
      animation: 200,
      ghostClass: "sortable-ghost",
      onEnd: saveCategoryOrder,
    });
  } catch {}
}

async function saveCategoryOrder() {
  const slugs = $$(".list-row", categoryList).map((el) => el.dataset.slug);
  const bySlug = new Map(state.categories.map((c) => [c.slug, c]));
  state.categories = slugs.map((slug, i) => ({ ...bySlug.get(slug), sort_order: (i + 1) * 10 }));

  const { error } = await supabase
    .from("categories")
    .upsert(state.categories.map(({ slug, label, sort_order }) => ({ slug, label, sort_order })));

  if (error) {
    toast(errorText(error), { type: "error" });
    await reload();
  } else {
    refreshFilterOptions();
    toast("Orden guardado");
  }
}

async function renameCategory(c) {
  const label = await promptDialog({
    title: "Renombrar categoría",
    value: c.label,
    confirmText: "Guardar",
  });
  if (!label || label === c.label) return;

  const { error } = await supabase.from("categories").update({ label }).eq("slug", c.slug);
  if (error) return toast(errorText(error), { type: "error" });
  await reload();
  toast("Categoría renombrada");
}

async function deleteCategory(c, count) {
  const ok = await confirmDialog({
    title: "¿Eliminar categoría?",
    message: count
      ? `${count} ${count === 1 ? "producto quedará" : "productos quedarán"} “Sin categoría”. No se borran.`
      : `Se eliminará “${c.label}”.`,
  });
  if (!ok) return;

  const { error } = await supabase.from("categories").delete().eq("slug", c.slug);
  if (error) return toast(errorText(error), { type: "error" });
  await reload();
  toast("Categoría eliminada");
}

$("#categoryForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = $("#categoryInput");
  const label = input.value.trim();
  if (!label) {
    input.classList.remove("invalid");
    void input.offsetWidth;
    input.classList.add("invalid");
    return;
  }
  if (await createCategory(label)) input.value = "";
});


// =========================================================
// ATAJOS
// =========================================================

$("#newProductBtn").addEventListener("click", () => openProductForm());
$("#fabBtn").addEventListener("click", () => {
  if (state.tab === "groups") openGroupForm();
  else openProductForm();
});

document.addEventListener("keydown", (e) => {
  if ($("#appView").hidden || modalStack.length || isTyping(document.activeElement)) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;

  if (e.key === "n" || e.key === "N") {
    e.preventDefault();
    openProductForm();
  }
  if (e.key === "/") {
    e.preventDefault();
    setTab("products");
    productSearch.focus();
  }
});


// =========================================================
// SESIÓN
// =========================================================

const loginForm = $("#loginForm");

function showLoginError(message) {
  const el = $("#loginError");
  el.textContent = message;
  el.hidden = !message;
}

$("#togglePassword").addEventListener("click", () => {
  const input = $("#loginPassword");
  input.type = input.type === "password" ? "text" : "password";
});

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  showLoginError("");

  const btn = $("#loginBtn");
  btn.classList.add("loading");

  const { data, error } = await supabase.auth.signInWithPassword({
    email: $("#loginEmail").value.trim(),
    password: $("#loginPassword").value,
  });

  btn.classList.remove("loading");

  if (error) {
    const msg = /invalid login/i.test(error.message)
      ? "Correo o contraseña incorrectos."
      : /email not confirmed/i.test(error.message)
        ? "Tu correo no está confirmado. Revisa GUIA.md (paso del usuario)."
        : errorText(error);
    return showLoginError(msg);
  }

  await enterApp(data.session);
});

async function enterApp(session) {
  const { data, error } = await supabase
    .from("admins")
    .select("user_id")
    .eq("user_id", session.user.id)
    .maybeSingle();

  if (error || !data) {
    await supabase.auth.signOut();
    showView("loginView");
    showLoginError(error ? errorText(error) : "Esta cuenta no tiene permisos de administrador.");
    return;
  }

  $("#sessionInfo").textContent = session.user.email;
  showView("appView");
  setTab(state.tab);

  productGrid.innerHTML = '<div class="cart-item skeleton"></div>'.repeat(4);
  await reload();

  if (location.hash === "#nuevo") {
    history.replaceState(null, "", location.pathname);
    openProductForm();
  }
}

$("#logoutBtn").addEventListener("click", async () => {
  const ok = await confirmDialog({ title: "¿Cerrar sesión?", confirmText: "Cerrar sesión", danger: false });
  if (!ok) return;
  await supabase.auth.signOut();
  loginForm.reset();
  showView("loginView");
});


// =========================================================
// INICIO
// =========================================================

async function boot() {
  if (!isConfigured) return showView("setupView");

  supabase.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") showView("loginView");
  });

  const { data } = await supabase.auth.getSession();
  if (data.session) await enterApp(data.session);
  else showView("loginView");
}

boot();
