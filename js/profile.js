(async function () {
  "use strict";
  const status = document.querySelector("#status");
  const buttons = document.querySelector(".sign-in");
  const google = document.querySelector("#login");
  const telegram = document.querySelector("#login-telegram");
  const logout = document.querySelector("#logout");
  const callback = new URL("profile.html", location.href).href;
  const params = new URLSearchParams(location.search);
  const code = params.get("code");
  const orderId = location.hash.match(/^#order-([a-f0-9-]{36})$/i)?.[1];
  const fragment = new URLSearchParams(location.hash.slice(1));
  const callbackReason = params.get("error_code") || fragment.get("error_code") || params.get("error") || fragment.get("error");
  const cancelled = params.has("error") || fragment.has("error");
  const pendingKey = "vstore-login-pending";
  const issueKey = "vstore-login-issue";
  let memoryIssue;
  function issue(value) {
    // Save only a local category, never the callback URL, code or provider text.
    if (value) memoryIssue = value;
    try {
      if (value) sessionStorage.setItem(issueKey, value);
      return sessionStorage.getItem(issueKey);
    } catch { return memoryIssue; }
  }
  function pending() {
    try { return Date.now() - Number(sessionStorage.getItem(pendingKey)) < 600000; }
    catch { return false; }
  }
  function finish() {
    memoryIssue = null;
    try { sessionStorage.removeItem(pendingKey); sessionStorage.removeItem(issueKey); } catch { /* Optional hint only. */ }
  }
  const interrupted = "Вход не завершён. Завершите подтверждение в исходной вкладке браузера или начните вход заново.";
  function failure(value) {
    const reason = String(value || "");
    if (reason === "missing_email") return "Supabase запросил почту. Для Telegram проверьте настройку Email optional.";
    if (reason === "provider") return "Supabase не завершил вход через провайдера. Проверьте запись /callback в Auth Logs.";
    if (reason === "exchange") return "Браузер получил ответ, но не смог создать сессию. Проверьте запись /token в Auth Logs.";
    if (reason === "access_denied") return "Вход отменён. Попробуйте ещё раз.";
    if (/verifier|flow_state|bad_code/i.test(reason)) return "Не удалось восстановить сеанс входа. Начните и завершите вход в одном браузере.";
    return "Не удалось завершить вход" + (/^[a-z0-9_]{2,50}$/.test(reason) ? " (" + reason + ")" : "") + ". Повторите попытку.";
  }

  function modal(selector) {
    const dialog = document.querySelector(selector);
    dialog.querySelector(".dismiss").onclick = () => dialog.close();
    dialog.onclick = event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    };
    return dialog;
  }

  function setupAvatars(auth, user) {
    const characters = new Map([
      ["pixel", "Пиксель"], ["orbit", "Орбит"], ["mochi", "Моти"],
      ["wasabi", "Васаби"], ["nova", "Нова"], ["ember", "Искра"],
      ["boo", "Бу"], ["cosmo", "Космо"], ["latte", "Латте"]
    ]);
    const portrait = document.querySelector(".portrait");
    const dialog = modal("#avatars");
    const grid = dialog.querySelector(".avatar-grid");
    const message = dialog.querySelector("#avatar-message");
    const save = dialog.querySelector(".apply-avatar");
    const path = id => "assets/avatars/" + id + ".svg";
    const saved = user.user_metadata?.vstore_avatar;
    let current = characters.has(saved) ? saved : "pixel";
    let selected = current;
    let saving = false;
    function render() {
      portrait.querySelector("img").src = path(current);
      portrait.title = characters.get(current) + " · Сменить аватар";
      portrait.hidden = false;
    }
    function select(id) {
      selected = id;
      for (const button of grid.children) {
        button.setAttribute("aria-pressed", String(button.dataset.avatar === id));
      }
      save.disabled = selected === current || saving;
      message.textContent = "";
    }
    portrait.onclick = () => {
      if (!grid.childElementCount) {
        for (const [id, label] of characters) {
          const button = document.createElement("button");
          const image = new Image();
          image.alt = button.title = label;
          image.src = path(id);
          button.dataset.avatar = id;
          button.onclick = () => select(id);
          button.append(image);
          grid.append(button);
        }
      }
      select(current);
      dialog.showModal();
      grid.querySelector('[aria-pressed="true"]').focus();
    };
    save.onclick = async () => {
      if (saving || selected === current) return;
      saving = true;
      save.disabled = portrait.disabled = true;
      save.textContent = "Сохраняем…";
      for (const button of grid.children) button.disabled = true;
      try {
        const { data, error } = await auth.updateUser({ data: { vstore_avatar: selected } });
        if (error || data.user?.id !== user.id || data.user.user_metadata?.vstore_avatar !== selected) throw error;
        current = selected;
        render();
        dialog.close();
      } catch {
        message.textContent = "Не удалось сохранить аватар. Попробуйте ещё раз.";
      } finally {
        saving = false;
        for (const button of grid.children) button.disabled = false;
        portrait.disabled = false;
        save.disabled = selected === current;
        save.textContent = "Сохранить";
      }
    };
    render();
  }

  function setupLogins(auth, user) {
    const dialog = modal("#logins");
    const message = document.querySelector("#link-message");
    const manage = document.querySelector("#manage-logins");
    const connected = new Set((user.identities || []).map(identity => identity.provider));
    const providers = [
      ["google", google, "#provider-google"],
      ["custom:telegram", telegram, "#provider-telegram"]
    ];
    const linkKey = window.VSTORE_CUSTOMER.key("vstore-link");
    const conflict = "Этот способ входа уже используется в другом профиле. Заказы остались в исходном профиле.";
    function linkError(reason) {
      if (["identity_already_exists", "email_exists", "user_already_exists"].includes(reason)) return conflict;
      if (reason === "manual_linking_disabled") return "Привязка пока отключена в настройках магазина.";
      if (reason === "access_denied") return "Привязка отменена.";
      return "Не удалось привязать аккаунт. Попробуйте ещё раз.";
    }
    for (const [provider, login, selector] of providers) {
      const row = document.querySelector(selector);
      const button = row.querySelector("button");
      row.prepend(login.querySelector("svg").cloneNode(true));
      button.hidden = connected.has(provider);
      row.querySelector("span").hidden = !button.hidden;
      if (button.hidden) continue;
      button.onclick = async () => {
        button.disabled = true;
        message.textContent = "Открываем подтверждение…";
        try {
          sessionStorage.setItem(linkKey, provider);
          const result = await auth.linkIdentity({ provider, options: { redirectTo: callback } });
          if (result.error) throw result.error;
        } catch (error) {
          try { sessionStorage.removeItem(linkKey); } catch {}
          message.textContent = linkError(error?.code);
          button.disabled = false;
        }
      };
      window.addEventListener("pageshow", event => {
        if (event.persisted) {
          button.disabled = false;
          message.textContent = "";
        }
      });
    }
    if (providers.every(([provider]) => connected.has(provider))) {
      document.querySelector("#link-info").textContent = "Через Google и Telegram вы попадёте в этот профиль.";
      document.querySelector("#link-note").hidden = true;
    }
    manage.onclick = () => dialog.showModal();
    document.querySelector(".account-tools").hidden = false;
    let requested;
    try {
      requested = sessionStorage.getItem(linkKey);
      sessionStorage.removeItem(linkKey);
    } catch { /* The list of identities still reflects the server state. */ }
    if ((code || cancelled) && requested) {
      message.textContent = connected.has(requested) ? "Способ входа добавлен." : linkError(callbackReason);
      dialog.showModal();
    }
  }

  if (location.search || location.hash) history.replaceState(null, "", callback);

  try {
    const url = window.VSTORE_SUPABASE_URL;
    const key = window.VSTORE_SUPABASE_ANON_KEY;
    const api = await window.VSTORE_CUSTOMER.client();
    const { auth } = api;
    if (cancelled || code) finish();
    if (cancelled) {
      const description = params.get("error_description") || fragment.get("error_description") || "";
      if (/email.*(missing|required|not found)|no email|extract email/i.test(description)) issue("missing_email");
      else issue(callbackReason === "access_denied" ? "access_denied" : "provider");
    } else if (code) {
      issue("exchange");
      const result = await auth.exchangeCodeForSession(code);
      if (/verifier|flow_state|bad_code/i.test(result.error?.code || "")) issue("bad_code_verifier");
    }
    const message = issue() ? failure(issue()) : "";
    const session = await auth.getSession();
    if (session.data.session) {
      finish();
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
      if (error || data.user?.id !== window.VSTORE_CUSTOMER.owner) throw error;
      const metadata = data.user.user_metadata || {};
      const telegramIdentity = data.user.identities?.find(identity => identity.provider === "custom:telegram");
      const viaTelegram = data.user.app_metadata?.provider === "custom:telegram" || (!data.user.email && !!telegramIdentity);
      const claims = telegramIdentity?.identity_data || {};
      const username = String(claims.preferred_username || metadata.preferred_username || "").trim().replace(/^@/, "");
      const name = String(metadata.full_name || metadata.name || claims.name || username).trim();
      document.querySelector("h1").textContent = name || "Мой профиль";
      setupAvatars(auth, data.user);
      setupLogins(auth, data.user);
      status.textContent = viaTelegram
        ? (username ? "@" + username + " · Telegram" : "Telegram")
        : data.user.email || "Мой аккаунт";
      const orders = document.querySelector("[data-orders]");
      orders.hidden = false;
      window.VSTORE_ORDERS.historyPanel(orders, api, data.user.id, orderId)();
      auth.onAuthStateChange(event => {
        if (event === "SIGNED_OUT") location.replace(callback);
      });
      return;
    }
    const response = await fetch(url + "/auth/v1/settings", { headers: { apikey: key }, cache: "no-store" });
    if (!response.ok) throw new Error();
    const settings = await response.json();
    // Custom OIDC providers are not listed in the built-in settings.
    google.hidden = !settings.external?.google;
    telegram.hidden = false;
    buttons.hidden = false;
    document.querySelector("#sign-in-hint").hidden = google.hidden;
    status.textContent = message || (pending() ? interrupted : document.documentElement.classList.contains("is-mobile-webview")
        ? "Если вход не откроется, попробуйте Safari или Chrome."
        : settings.disable_signup ? "Войдите в существующий аккаунт." : "При первом входе создадим профиль. Покупать можно и без него.");

    function lock(value) {
      google.disabled = telegram.disabled = value;
    }
    // A Telegram confirmation can return in another tab while this one is frozen.
    async function resume() {
      if (document.hidden || window.VSTORE_CUSTOMER.owner) return;
      const result = await auth.getSession();
      if (result.data.session) location.replace(callback);
      else if (pending()) status.textContent = interrupted;
    }
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("pageshow", event => {
      lock(false);
      if (event.persisted) resume();
    });
    async function signIn(provider) {
      // Start PKCE on the same origin Supabase allows for local development.
      if (location.origin === "http://localhost:5500") {
        location.replace("http://127.0.0.1:5500/profile.html");
        return;
      }
      finish();
      lock(true);
      try {
        try { sessionStorage.setItem(pendingKey, String(Date.now())); } catch { /* Optional hint only. */ }
        const result = await auth.signInWithOAuth({ provider, options: { redirectTo: callback } });
        if (result.error) throw result.error;
      } catch {
        finish();
        status.textContent = "Не удалось начать вход. Попробуйте ещё раз.";
        lock(false);
      }
    }
    google.onclick = () => signIn("google");
    telegram.onclick = () => signIn("custom:telegram");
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
