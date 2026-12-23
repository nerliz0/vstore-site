(function () {
  "use strict";

  const motion = matchMedia("(prefers-reduced-motion: reduce)");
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
      function fallback() {
        frame.textContent = (item.title || "V").trim().charAt(0).toUpperCase();
      }
      image.onerror = fallback;
      if (src) image.src = src;
      else fallback();
    },
    thumbnail(src) {
      if (src === "assets/catalog/fortnite-vstore.png") return "assets/catalog/covers/vstore.svg";
      const match = (src || "").match(/^assets\/catalog\/(ds|fort|tg|psn|appel|xbox|main|pubgb|riot|battla|valorant|lol|steam|rb|rockstar|genshin)\.jpeg$/);
      return match ? "assets/catalog/covers/" + match[1] + ".svg" : src;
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

  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const picker = document.querySelector(".effect-picker");
  const layer = document.querySelector(".ambience");
  const effects = {
    snow: ["Снег", "M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4-.3L6.5 6M20 14l-4 .3 1.5 3.7M4 14l4 .3L6.5 18M20 10l-4-.3L17.5 6"],
    comets: ["Кометы", "M21 7 9 19a3.54 3.54 0 0 1-5-5L16 2M21 2l-7 7M21 13l-6 6M8 15l-1 1"],
    fireflies: ["Светлячки", "M10 4Q10 12 3 13Q10 14 10 22Q11 14 18 13Q11 12 10 4ZM19 2v6m-3-3h6"],
    off: ["Без эффектов", "M5 5l14 14M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0"]
  };
  picker.innerHTML = '<button type="button" class="effect-trigger" aria-expanded="false" aria-controls="effects"></button>' +
    '<div id="effects" role="group" aria-label="Фоновые эффекты" hidden></div>';
  const trigger = picker.querySelector("button");
  const options = picker.querySelector("#effects");
  let saved;
  try {
    saved = localStorage.getItem("vstore-effect");
    if (!saved && localStorage.getItem("vstore-snow") === "off") saved = "off";
  } catch {}

  function showOptions(open) {
    options.hidden = !open;
    trigger.setAttribute("aria-expanded", String(open));
  }
  function changeEffect(key) {
    const [label, path] = effects[key];
    trigger.innerHTML = icon(path) + label;
    trigger.setAttribute("aria-label", "Эффект фона — " + label);
    for (const option of options.children) {
      option.setAttribute("aria-pressed", String(key === option.value));
    }
    layer.dataset.effect = key;
    layer.replaceChildren();
    if (key === "comets") {
      for (let i = 0; i < 7; i++) layer.append(document.createElement("i"));
    }
  }
  function icon(path) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '"/></svg>';
  }
  for (const [key, [label, path]] of Object.entries(effects)) {
    const option = document.createElement("button");
    option.type = "button";
    option.value = key;
    option.innerHTML = icon(path) + label;
    option.onclick = () => {
      changeEffect(key);
      try { localStorage.setItem("vstore-effect", key); } catch {}
      showOptions(false);
      trigger.focus({ preventScroll: true });
    };
    options.append(option);
  }
  trigger.onclick = () => showOptions(options.hidden);
  picker.addEventListener("keydown", event => {
    if (event.key === "Escape" && !options.hidden) {
      showOptions(false);
      trigger.focus({ preventScroll: true });
    }
  });
  document.addEventListener("click", event => {
    if (!picker.contains(event.target)) showOptions(false);
  });
  picker.addEventListener("focusout", event => {
    if (event.relatedTarget && !picker.contains(event.relatedTarget)) showOptions(false);
  });
  function syncMotion() {
    picker.hidden = motion.matches;
    layer.hidden = motion.matches || document.hidden;
  }
  changeEffect(Object.keys(effects).includes(saved) ? saved : "snow");
  motion.addEventListener("change", syncMotion);
  document.addEventListener("visibilitychange", syncMotion);
  syncMotion();
})();

(function () {
  if (!("IntersectionObserver" in window)) return;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const selector = ".shelf h2, [data-games] .rail, #prices article, .guide > *, .catalog-card, .steam-key-card, .product-price-group h3, .product-price-item";
  const main = document.querySelector("main");
  const seen = new WeakSet();
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const item = entry.target;
      observer.unobserve(item);
      item.classList.remove("await-scroll");
      if (!motion.matches && item.animate) {
        // Keep horizontal swipes independent of the page entrance animation.
        const lift = item.matches("[data-games] .rail") ? 0 : 22;
        item.animate([
          { opacity: 0, transform: "translateY(" + lift + "px)" },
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
