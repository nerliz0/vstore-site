(function () {
  "use strict";

  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const snowSwitch = document.querySelector(".snow-switch");
  let snowEnabled = true;
  try { snowEnabled = localStorage.getItem("vstore-snow") !== "off"; } catch {}

  function updateSnow() {
    snowSwitch.hidden = motion.matches;
    snowSwitch.setAttribute("aria-pressed", String(snowEnabled));
    document.querySelector(".snow").hidden = !snowEnabled || motion.matches || document.hidden;
  }
  snowSwitch.addEventListener("click", () => {
    snowEnabled = !snowEnabled;
    try { localStorage.setItem("vstore-snow", snowEnabled ? "on" : "off"); } catch {}
    updateSnow();
  });
  motion.addEventListener("change", updateSnow);
  document.addEventListener("visibilitychange", updateSnow);
  updateSnow();

  const serviceColors = {
    discord: "114, 118, 255", fortnite: "54, 194, 255", "telegram-premium": "46, 163, 248",
    psn: "60, 120, 255", "app-store": "45, 202, 255", "xbox-game-pass": "74, 205, 98",
    minecraft: "126, 201, 88", "pubg-battlegrounds": "242, 165, 69",
    "riot-games": "255, 74, 95", "battlefield-6": "244, 145, 70", valorant: "255, 76, 98",
    "league-of-legends": "44, 192, 189", xbox: "69, 197, 91", steam: "64, 174, 241",
    Roblox: "164, 170, 205", rockstar: "255, 163, 40", "Genshin Impact": "193, 149, 255"
  };

  window.VSTORE_ART = {
    tint(item) {
      return serviceColors[item.slug] || item.accentRgb || "155, 125, 255";
    },
    setIcon(image, item) {
      const src = this.thumbnail(item.image);
      const frame = image.parentElement;
      frame.style.setProperty("--tint", this.tint(item));
      image.classList.toggle("service-mini", src !== item.image);
      function fallback() {
        frame.textContent = (item.title || "V").trim().charAt(0).toUpperCase();
      }
      image.onerror = fallback;
      if (src) image.src = src;
      else fallback();
    },
    thumbnail(src) {
      const match = (src || "").match(/^assets\/catalog\/(ds|fort|tg|psn|appel|xbox|main|pubgb|riot|battla|valorant|lol|steam|rb|rockstar|genshin)\.jpeg$/);
      return match ? "assets/home/mini-" + match[1] + ".webp" : src;
    }
  };

  // At a scroll or viewport edge, grow towards the neighbouring cards.
  document.addEventListener("pointerover", event => {
    if (event.pointerType !== "mouse" || motion.matches) return;
    const card = event.target.closest(".rail article, .catalog-card");
    if (!card || card.contains(event.relatedTarget)) return;
    const rail = card.closest("[data-games] .rail");
    const bounds = rail ? rail.getBoundingClientRect() : { left: 0, right: document.documentElement.clientWidth };
    const rect = card.getBoundingClientRect();
    const bleed = rect.width * .09;
    const origin = rect.left - bounds.left < bleed ? "left" :
      bounds.right - rect.right < bleed ? "right" : "center";
    card.style.setProperty("--origin", origin);
  });
})();

(function () {
  const search = document.querySelector(".finder input");
  const compact = matchMedia("(max-width: 430px)");
  const placeholder = search.placeholder;
  function fitPlaceholder() {
    search.placeholder = compact.matches ? "Поиск" : placeholder;
  }
  compact.addEventListener("change", fitPlaceholder);
  fitPlaceholder();

  const themes = { classic: "Vstore", space: "Космос", aurora: "Северное сияние" };
  const button = document.createElement("button");
  button.className = "theme-button";
  button.type = "button";
  button.setAttribute("aria-haspopup", "dialog");
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18c4 0 1-4 3-5s6 1 6-4a9 9 0 0 0-9-9Z"/><path stroke-width="3" d="M7.5 10h.01M12 7.5h.01M16.5 10h.01"/></svg>';
  document.querySelector(".header").append(button);
  const dialog = document.createElement("dialog");
  dialog.className = "theme-picker";
  dialog.setAttribute("aria-labelledby", "theme-heading");
  dialog.innerHTML = '<form method="dialog"><h2 id="theme-heading">Оформление</h2><button aria-label="Закрыть">×</button></form>';
  document.body.append(dialog);
  function applyTheme(key) {
    document.body.dataset.theme = key;
    button.title = "Оформление · " + themes[key];
    button.setAttribute("aria-label", button.title);
    for (const option of dialog.querySelectorAll("[data-option]")) {
      option.setAttribute("aria-pressed", String(key === option.dataset.option));
    }
  }
  for (const [key, name] of Object.entries(themes)) {
    const option = document.createElement("button");
    option.type = "button";
    option.dataset.option = key;
    option.textContent = name;
    option.addEventListener("click", () => {
      applyTheme(key);
      try { localStorage.setItem("vstore-theme", key); } catch {}
      dialog.close();
    });
    dialog.append(option);
  }
  let saved;
  try { saved = localStorage.getItem("vstore-theme"); } catch {}
  applyTheme(Object.keys(themes).includes(saved) ? saved : "classic");
  button.onclick = () => dialog.showModal();
  dialog.onclick = event => {
    if (event.target === dialog) dialog.close();
  };
})();

(function () {
  if (!("IntersectionObserver" in window)) return;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const selector = ".shelf h2, .rail article, .guide > *, .catalog-card, .steam-key-card, .product-price-group h3, .product-price-item";
  const main = document.querySelector("main");
  const seen = new WeakSet();
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const item = entry.target;
      observer.unobserve(item);
      item.classList.remove("await-scroll");
      if (!motion.matches && item.animate) {
        item.animate([
          { opacity: 0, transform: "translateY(22px)" },
          { opacity: 1, transform: "translateY(0)" }
        ], { duration: 480, easing: "cubic-bezier(.2,.72,.24,1)" });
      }
    }
  }, { rootMargin: "0px 0px -48px" });
  function track(item) {
    if (seen.has(item)) return;
    seen.add(item);
    if (motion.matches) return;
    item.classList.add("await-scroll");
    observer.observe(item);
  }
  main.querySelectorAll(selector).forEach(track);
  // Products and key editions can arrive after the initial page render.
  new MutationObserver(records => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (node.matches(selector)) track(node);
        node.querySelectorAll(selector).forEach(track);
      }
    }
  }).observe(main, { childList: true, subtree: true });
})();
