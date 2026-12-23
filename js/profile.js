(async function () {
  "use strict";
  const status = document.querySelector("#status");
  const login = document.querySelector("#login");
  const logout = document.querySelector("#logout");
  const callback = new URL("profile.html", location.href).href;
  const params = new URLSearchParams(location.search);
  const code = params.get("code");
  const cancelled = params.has("error") || location.hash.includes("error=");
  if (location.search || location.hash) history.replaceState(null, "", callback);

  try {
    const url = window.VSTORE_SUPABASE_URL;
    const key = window.VSTORE_SUPABASE_ANON_KEY;
    const api = await window.VSTORE_CUSTOMER.client();
    const { auth } = api;
    let failed = cancelled;
    if (code) {
      const result = await auth.exchangeCodeForSession(code);
      failed = !!result.error;
    }
    const session = await auth.getSession();
    if (session.data.session) {
      if (session.data.session.user.id !== window.VSTORE_CUSTOMER.owner) {
        if (code) location.replace(callback);
        else throw new Error("Session storage unavailable");
        return;
      }
      logout.hidden = false;
      logout.onclick = async () => {
        logout.disabled = true;
        try {
          const result = await auth.signOut({ scope: "local" });
          if (result.error) throw result.error;
          sessionStorage.removeItem(window.VSTORE_CUSTOMER.key("vstore-topups-v1"));
          location.replace(callback);
        } catch {
          status.textContent = "Не удалось выйти. Проверьте соединение и повторите.";
          logout.disabled = false;
        }
      };
      const { data, error } = await auth.getUser();
      if (error || !data.user) throw error;
      const metadata = data.user.user_metadata || {};
      const name = String(metadata.full_name || "").trim();
      document.querySelector("h1").textContent = name || "Мой профиль";
      const portrait = document.querySelector(".portrait");
      portrait.hidden = false;
      portrait.querySelector("span").textContent = name.split(/\s+/).slice(0, 2)
        .map(part => Array.from(part)[0]).join("").toUpperCase() || "V";
      const photo = portrait.querySelector("img");
      if (typeof metadata.avatar_url === "string" && metadata.avatar_url.startsWith("https://lh3.googleusercontent.com/")) {
        photo.onload = () => { photo.hidden = false; };
        photo.src = metadata.avatar_url;
      }
      status.textContent = data.user.email;
      const orders = document.querySelector("[data-orders]");
      orders.hidden = false;
      window.VSTORE_ORDERS.historyPanel(orders, api, data.user.id)();
      auth.onAuthStateChange(event => {
        if (event === "SIGNED_OUT") location.replace(callback);
      });
      return;
    }
    const response = await fetch(url + "/auth/v1/settings", { headers: { apikey: key }, cache: "no-store" });
    if (!response.ok) throw new Error();
    if (!(await response.json()).external?.google) {
      status.textContent = "Вход через Google пока недоступен. Вы можете продолжить как гость.";
      return;
    }
    status.textContent = failed
      ? "Вход не завершён. Попробуйте ещё раз в том же браузере."
      : document.documentElement.classList.contains("is-mobile-webview")
        ? "Для входа откройте эту страницу в Safari или Chrome."
        : "Покупать можно и без регистрации.";
    login.hidden = false;
    login.onclick = async () => {
      login.disabled = true;
      try {
        const result = await auth.signInWithOAuth({ provider: "google", options: { redirectTo: callback } });
        if (result.error) throw result.error;
      } catch {
        status.textContent = "Не удалось начать вход. Попробуйте ещё раз.";
        login.disabled = false;
      }
    };
  } catch {
    status.textContent = "Не удалось проверить вход. Обновите страницу или продолжите как гость.";
  }
})();

(function () {
  "use strict";
  const banner = document.querySelector(".identity");
  const colors = ["lilac", "apricot", "mint"];
  const coverKey = window.VSTORE_CUSTOMER.key("vstore-profile-cover");
  function setCover(color) {
    banner.dataset.cover = colors.includes(color) ? color : colors[0];
  }
  try { setCover(localStorage.getItem(coverKey)); } catch { setCover(); }
  document.querySelector("#change-cover").onclick = () => {
    setCover(colors[(colors.indexOf(banner.dataset.cover) + 1) % colors.length]);
    try { localStorage.setItem(coverKey, banner.dataset.cover); } catch {}
    window.VSTORE_CUSTOMER.refresh();
  };

  const cart = window.VSTORE_CART;
  const favorites = window.VSTORE_FAVORITES;
  document.querySelector("#profile-cart").onclick = () => cart.open();
  document.querySelector("#profile-favorites").onclick = () => favorites.open();
  document.querySelector("#profile-help").onclick = () => document.querySelector("[data-support-open]").click();

  const forms = new Intl.PluralRules("ru");
  function summary(count) {
    const label = { one: "товар", few: "товара", many: "товаров" };
    return count ? count + " " + label[forms.select(count)] : "Пока пусто";
  }
  function updateCounts() {
    const total = cart.getTotal();
    document.querySelector("#cart-summary").textContent = total
      ? total.toLocaleString("ru-RU") + " ₽" : summary(cart.getCount());
    document.querySelector("#saved-summary").textContent = summary(favorites.getCount());
  }
  for (const event of ["vstore:favorites-change", "vstore:cart-change", "storage", "pageshow"]) {
    window.addEventListener(event, updateCounts);
  }
  window.addEventListener("vstore:restored", () => {
    updateCounts();
    try { setCover(localStorage.getItem(coverKey)); } catch {}
  });
  updateCounts();

  Promise.resolve(window.VSTORE_PRODUCTS_READY).then(() => {
    const products = new Map(window.VSTORE_PRODUCTS.map(product => [product.slug, product]));
    const shelf = document.querySelector(".profile-picks");
    const rail = shelf.querySelector(".rail");
    for (const slug of ["discord", "fortnite", "telegram-premium", "minecraft"]) {
      const item = products.get(slug);
      if (!item) continue;
      const card = document.createElement("article");
      const link = document.createElement("a");
      link.href = "product.html?item=" + encodeURIComponent(slug);
      const cover = new Image();
      cover.alt = "";
      cover.onerror = () => {
        cover.onerror = null;
        cover.src = "assets/catalog/covers/vstore.svg";
      };
      cover.src = window.VSTORE_ART.thumbnail(item.image);
      const title = document.createElement("strong");
      title.textContent = item.featuredTitle || item.title;
      const price = document.createElement("small");
      price.textContent = item.priceFrom;
      link.append(cover, title, price);
      card.append(link, favorites.createToggle(item));
      rail.append(card);
    }
    favorites.refresh();
    shelf.hidden = !rail.childElementCount;
  });
})();
