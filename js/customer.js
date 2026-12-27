(function () {
  "use strict";

  const authKey = "vstore-customer-v1";
  // Used only to partition local caches. Supabase authorizes every request.
  function account() {
    try { return JSON.parse(localStorage.getItem(authKey))?.user?.id || ""; }
    catch { return ""; }
  }
  const owner = account();
  const key = name => owner ? name + ":" + owner : name;
  const coverKey = key("vstore-profile-cover");
  const baseKey = key("vstore-cloud-base");
  const baseline = { cart: [], favorites: [], cover: "lilac" };
  // jsonb does not preserve the original order of object keys.
  const sorted = (_, value) => value && typeof value === "object" && !Array.isArray(value)
    ? Object.fromEntries(Object.keys(value).sort().map(k => [k, value[k]])) : value;
  const same = (a,b) => JSON.stringify(a, sorted) === JSON.stringify(b, sorted);
  const cartKey = item => item.id;
  const favoriteKey = item => item.slug;

  function read(name, fallback) {
    try { return JSON.parse(localStorage.getItem(name)) ?? fallback; }
    catch { return fallback; }
  }

  // Local edits win on the same line. Unchanged lines follow the server, including deletions.
  function reconcile(base, local, remote, id) {
    const before = new Map(base.map(row => [id(row), row]));
    const other = new Map(remote.map(row => [id(row), row]));
    const result = [];
    for (const row of local) {
      const k = id(row);
      // On the first guest import, keep the larger quantity without double-counting it.
      if (id === cartKey && !before.has(k) && other.has(k)) {
        result.push({ ...row, quantity: Math.max(row.quantity, other.get(k).quantity) });
      } else if (!same(row, before.get(k))) result.push(row);
      else if (other.has(k)) result.push(other.get(k));
      other.delete(k);
    }
    for (const [k, row] of other) if (!before.has(k)) result.push(row);
    return result;
  }

  function merge(base, local, server) {
    const cart = reconcile(base.cart, local.cart, server.cart, cartKey);
    const favorites = reconcile(base.favorites, local.favorites, server.favorites, favoriteKey);
    if (cart.length > 30 || favorites.length > 60) throw new Error("capacity");
    return { cart, favorites, cover: local.cover === base.cover ? server.cover : local.cover };
  }

  function mergeGuest() {
    for (const [name, id, limit] of [["vstore-cart-v1",cartKey,30],["vstore-favorites-v1",favoriteKey,60]]) {
      const guest = read(name, []);
      const saved = read(key(name), []);
      if (!Array.isArray(guest) || !Array.isArray(saved) || !guest.length) continue;
      const rows = new Map(saved.filter(Boolean).map(row => [id(row), row]));
      for (const row of guest.filter(Boolean)) {
        const previous = rows.get(id(row));
        if (previous && id === cartKey) row.quantity = Math.max(row.quantity,previous.quantity);
        rows.set(id(row), row);
      }
      if (rows.size > limit) continue;
      localStorage.setItem(key(name), JSON.stringify([...rows.values()]));
      localStorage.removeItem(name);
    }
    const color = localStorage.getItem("vstore-profile-cover");
    if (color && !localStorage.getItem(coverKey)) localStorage.setItem(coverKey, color);
    const tab = "vstore-topups-v1";
    if (sessionStorage.getItem(tab) && !sessionStorage.getItem(key(tab))) {
      sessionStorage.setItem(key(tab),sessionStorage.getItem(tab));
      sessionStorage.removeItem(tab);
    }
  }

  let pendingClient;
  async function connect() {
    if (!window.supabase) {
      await new Promise((resolve,reject) => {
        const sdk = document.createElement("script");
        sdk.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js";
        sdk.integrity = "sha384-8iyj9fdzaHyaEbnrpV+/XO7DfQDpyCLUCXjvf8ZUSCdo2V6Tl2aFEkgp+PKsaN+p";
        sdk.crossOrigin = "anonymous";
        sdk.onload = resolve;
        sdk.onerror = reject;
        document.head.append(sdk);
      });
    }
    return window.supabase.createClient(window.VSTORE_SUPABASE_URL, window.VSTORE_SUPABASE_ANON_KEY,
      { auth: { flowType: "pkce", detectSessionInUrl: false, storageKey: authKey } });
  }
  function client() {
    if (!pendingClient) pendingClient = connect().catch(error => { pendingClient = null; throw error; });
    return pendingClient;
  }

  function snapshot() {
    return {
      cart: window.VSTORE_CART.getItems().filter(item => !item.tabOnly),
      favorites: window.VSTORE_FAVORITES.getItems(),
      cover: localStorage.getItem(coverKey) || "lilac"
    };
  }
  function notice(message) {
    const label = document.querySelector("[data-sync]");
    if (label) label.textContent = message;
  }
  function apply(next, current) {
    if (!same(next.cart, current.cart)) window.VSTORE_CART.restore(next.cart);
    if (!same(next.favorites, current.favorites)) window.VSTORE_FAVORITES.restore(next.favorites);
    if (current.cover !== next.cover) localStorage.setItem(coverKey, next.cover);
    window.dispatchEvent(new CustomEvent("vstore:restored"));
  }

  async function sync() {
    const api = await client();
    for (let attempt=0; attempt<3; attempt++) {
      const result = await api.from("customer_state").select("revision,cart,favorites,cover")
        .eq("user_id", owner).abortSignal(AbortSignal.timeout(15000)).maybeSingle();
      if (result.error) throw result.error;
      if (owner !== account()) return;
      const local = snapshot();
      const base = read(baseKey, baseline);
      if (result.data && !Array.isArray(result.data.cart)) throw new Error("state");
      const {revision = 0, ...remote} = result.data || baseline;
      const next = merge(base, local, remote);
      if (!same(next,remote)) {
        const save = await api.rpc("save_customer_state", {
          p_owner: owner, p_revision: revision, p_cart: next.cart, p_favorites: next.favorites, p_cover: next.cover
        }).abortSignal(AbortSignal.timeout(15000));
        if (save.error) throw save.error;
        if (!save.data) continue;
      }
      if (account() !== owner) return;
      const latest = snapshot();
      // Keep input made while the write was in flight, then send it in the next pass.
      const current = same(local, latest) ? next : merge(local,latest,next);
      localStorage.setItem(baseKey,JSON.stringify(next));
      apply(current,latest);
      if (!same(next,current)) continue;
      const time = new Date().toLocaleTimeString("ru-RU");
      notice("Синхронизировано в " + time + " · Логины для пополнений остаются в этой вкладке.");
      return;
    }
    throw new Error("conflict");
  }

  let running = false, again = false;
  async function refresh() {
    if (!owner || owner !== account()) return;
    if (running) { again = true; return; }
    running = true;
    if (button) button.disabled = true;
    try {
      if (navigator.locks) await navigator.locks.request(baseKey, sync);
      else await sync();
    } catch (error) {
      notice(error.message === "capacity"
        ? "Для объединения освободите место в корзине или избранном."
        : "Не удалось синхронизировать данные. Повторим автоматически.");
    } finally {
      running = false;
      if (button) button.disabled = false;
      if (again) { again = false; refresh(); }
    }
  }

  window.VSTORE_CUSTOMER = { owner, key, client, merge, refresh };
  window.addEventListener("storage", event => {
    if (account() !== owner) location.reload();
    else if (event.key === coverKey) window.dispatchEvent(new CustomEvent("vstore:restored"));
  });
  let lastWake = -Infinity;
  window.addEventListener("pageshow", event => {
    if (!event.persisted) return;
    if (account() !== owner) location.reload();
    else wake();
  });
  if (!owner) return;
  const button = document.querySelector("[data-refresh-sync]");
  if (button) {
    button.hidden = false;
    notice("Проверяем синхронизацию…");
    button.onclick = () => {
      notice("Синхронизация…");
      refresh();
    };
  }
  try { mergeGuest(); } catch { /* Continue without persistent storage. */ }
  // Returning to a tab can fire pageshow, visibilitychange and focus together.
  function wake() {
    const now = performance.now();
    if (document.hidden || now - lastWake < 1000) return;
    lastWake = now;
    refresh();
  }
  for (const event of ["vstore:cart-change","vstore:favorites-change","online"]) {
    window.addEventListener(event,refresh);
  }
  document.addEventListener("DOMContentLoaded", refresh);
  window.addEventListener("focus", wake);
  document.addEventListener("visibilitychange", wake);
  setInterval(() => { if (!document.hidden) refresh(); }, 60000);
})();
