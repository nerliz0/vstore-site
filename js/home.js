(function () {
  "use strict";

  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const campaign = document.querySelector(".campaign");
  const steps = campaign.querySelector(".steps");
  const pause = campaign.querySelector(".pause");
  const form = document.querySelector(".finder");
  const input = form.querySelector("input");
  const matches = form.querySelector(".matches");
  let slides = [];
  let index = 0;
  let manual = motion.matches;
  let visible = true;
  let touching = null;
  let scrolling = false;
  let syncGames = () => {};

  function syncMotion() {
    syncGames();
    const stopped = manual || scrolling || !visible || document.hidden || touching ||
      campaign.querySelector(".promo:focus-visible") || document.body.matches(".cart-open, .favorites-open, .support-modal-open");
    campaign.classList.toggle("stopped", Boolean(stopped));
    pause.setAttribute("aria-label", manual ? "Продолжить показ" : "Остановить показ");
    pause.classList.toggle("play", manual);
  }

  function show(next) {
    index = (next + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      slide.inert = i !== index;
      slide.classList.toggle("current", i === index);
      steps.children[i].setAttribute("aria-current", String(i === index));
    });
    syncMotion();
  }

  function setupSlides() {
    slides = [...campaign.querySelectorAll(".promo:not([hidden])")];
    steps.replaceChildren();
    campaign.querySelector(".transport").hidden = slides.length < 2;
    slides.forEach((slide, i) => {
      const button = document.createElement("button");
      button.setAttribute("aria-label", slide.querySelector("h2").innerText.replace(/\s+/g, " "));
      button.onclick = () => show(i);
      steps.append(button);
    });
    show(0);
  }

  campaign.addEventListener("pointermove", event => {
    if (motion.matches || manual || event.pointerType !== "mouse") return;
    const rect = campaign.getBoundingClientRect();
    campaign.style.setProperty("--dx", ((event.clientX - rect.left) / rect.width - .5) * 32 + "px");
    campaign.style.setProperty("--dy", ((event.clientY - rect.top) / rect.height - .5) * 18 + "px");
  });
  campaign.addEventListener("pointerleave", () => {
    campaign.style.removeProperty("--dx");
    campaign.style.removeProperty("--dy");
  });

  setupSlides();
  steps.addEventListener("animationend", event => {
    if (event.animationName === "progress") show(index + 1);
  });
  campaign.querySelector(".back").onclick = () => show(index - 1);
  campaign.querySelector(".next").onclick = () => show(index + 1);
  pause.onclick = () => {
    manual = !manual;
    syncMotion();
  };
  campaign.addEventListener("touchstart", event => {
    touching = event.touches[0];
    syncMotion();
  }, { passive: true });
  function endSwipe(event) {
    const end = event.changedTouches[0];
    if (touching && event.type === "touchend") {
      const dx = end.clientX - touching.clientX;
      if (Math.abs(dx) > Math.max(40, Math.abs(end.clientY - touching.clientY))) {
        show(index + (dx < 0 ? 1 : -1));
      }
    }
    touching = null;
    syncMotion();
  }
  campaign.addEventListener("touchend", endSwipe);
  campaign.addEventListener("touchcancel", endSwipe);
  campaign.addEventListener("focusin", syncMotion);
  campaign.addEventListener("focusout", syncMotion);
  // Suspend the SVG animation during touch scrolling, including inertia.
  if (matchMedia("(pointer: coarse)").matches) {
    let resume;
    window.addEventListener("scroll", () => {
      if (!scrolling) {
        scrolling = true;
        syncMotion();
      }
      clearTimeout(resume);
      resume = setTimeout(() => {
        scrolling = false;
        syncMotion();
      }, 150);
    }, { passive: true });
  }
  document.addEventListener("visibilitychange", syncMotion);
  motion.addEventListener("change", () => {
    manual = motion.matches;
    syncMotion();
  });
  new MutationObserver(syncMotion).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncMotion();
  }).observe(campaign);

  let inventory = window.VSTORE_PRODUCTS || [];
  const normalize = value => value.toLowerCase().replace(/ё/g, "е").replace(/[^\p{L}\p{N}]+/gu, "");
  function findItems() {
    const query = normalize(input.value);
    return query ? inventory.filter(item =>
      [item.title, item.featuredTitle, item.slug, ...item.aliases || [], ...item.items || []]
        .some(value => value && normalize(String(value)).includes(query))
    ).slice(0, 6) : [];
  }

  function itemLink(item) {
    const link = document.createElement("a");
    link.href = item.href || "product.html?item=" + encodeURIComponent(item.slug);
    const name = document.createElement("strong");
    name.textContent = item.featuredTitle || item.title;
    const price = document.createElement("span");
    price.textContent = (item.priceFrom || "").replace(/(\d)\s*₽/, "$1 ₽");
    if (item.image) {
      const img = new Image();
      img.loading = "lazy";
      img.alt = "";
      img.src = window.VSTORE_ART.thumbnail(item.image);
      if (img.getAttribute("src") !== item.image) img.className = "mini";
      img.onerror = () => img.remove();
      const art = document.createElement("span");
      art.className = "art";
      art.append(img);
      link.append(art);
    }
    link.append(name, price);
    return link;
  }

  function suggest() {
    const results = findItems();
    matches.replaceChildren(...results.map(itemLink));
    matches.hidden = !results.length;
  }
  input.addEventListener("input", suggest);
  input.addEventListener("focus", suggest);
  form.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      input.focus();
      matches.hidden = true;
    }
  });
  form.addEventListener("submit", event => {
    const results = findItems();
    const first = results[0];
    if (first && (first.href || results.length === 1)) {
      event.preventDefault();
      location.href = first.href || "product.html?item=" + encodeURIComponent(first.slug);
    }
  });
  document.addEventListener("pointerdown", event => {
    if (!form.contains(event.target)) matches.hidden = true;
  });
  form.addEventListener("focusout", event => {
    if (!form.contains(event.relatedTarget)) matches.hidden = true;
  });

  const plural = new Intl.PluralRules("ru");
  function gameInfo(item) {
    const count = item.editionCount;
    if (count > 1) {
      const suffix = { one: "вариант", few: "варианта", many: "вариантов" };
      return count + " " + suffix[plural.select(count)];
    }
    return item.region || "";
  }

  function autoScrollGames(shelf, rail) {
    let inView = false;
    let hovered = false;
    let held = false;
    let direction = 1;
    let frame = 0;
    let resumeTimer = 0;
    let position, previous;

    function tick(now) {
      const end = rail.scrollWidth - rail.clientWidth;
      // Accumulate fractions even on browsers that round scrollLeft to pixels.
      const elapsed = Math.max(0, Math.min(now - previous, 64));
      position += direction * 21 * elapsed / 1000;
      previous = now;
      position = Math.max(0, Math.min(end, position));
      if (position === end) direction = -1;
      else if (position === 0) direction = 1;
      rail.scrollLeft = position;
      frame = requestAnimationFrame(tick);
    }

    syncGames = () => {
      const stopped = !inView || manual || scrolling || document.hidden || motion.matches ||
        hovered || held || resumeTimer || shelf.querySelector(":focus-visible") ||
        document.body.matches(".cart-open, .favorites-open, .support-modal-open") ||
        rail.scrollWidth <= rail.clientWidth;
      if (stopped) {
        cancelAnimationFrame(frame);
        frame = 0;
        if (motion.matches) rail.style.removeProperty("scroll-snap-type");
      } else if (!frame) {
        rail.style.scrollSnapType = "none";
        position = rail.scrollLeft;
        previous = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };
    function rest() {
      clearTimeout(resumeTimer);
      resumeTimer = setTimeout(() => {
        resumeTimer = 0;
        syncGames();
      }, 3500);
      syncGames();
    }
    for (const card of rail.children) {
      card.addEventListener("pointerenter", event => {
        if (event.pointerType !== "mouse") return;
        hovered = true;
        syncGames();
      });
      card.addEventListener("pointerleave", () => { hovered = false; syncGames(); });
    }
    // Let the arrow buttons finish their smooth scroll without fighting autoplay.
    shelf.querySelector(".rail-actions").addEventListener("click", rest, true);
    shelf.addEventListener("focusin", syncGames);
    shelf.addEventListener("focusout", () => requestAnimationFrame(syncGames));
    shelf.addEventListener("touchstart", () => { held = true; syncGames(); }, { passive: true });
    function release() { held = false; rest(); }
    shelf.addEventListener("touchend", release, { passive: true });
    shelf.addEventListener("touchcancel", release, { passive: true });
    rail.addEventListener("wheel", event => {
      if (event.deltaX || event.shiftKey) rest();
    }, { passive: true });
    rail.addEventListener("scroll", () => {
      // Restore native snapping only during a manual swipe, never on hover.
      if (!frame && (held || resumeTimer) && Math.abs(rail.scrollLeft - position) > 2) {
        rail.style.removeProperty("scroll-snap-type");
        if (!held) rest();
      }
    }, { passive: true });
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      syncGames();
    }).observe(rail);
    new ResizeObserver(syncGames).observe(rail);
  }

  function fillShelf(selector, items) {
    const shelf = document.querySelector(selector);
    shelf.removeAttribute("aria-busy");
    shelf.hidden = !items.length;
    if (!items.length) return;
    const rail = shelf.querySelector(".rail");
    rail.replaceChildren();
    items.forEach(item => {
      const card = document.createElement("article");
      const link = itemLink(item);
      card.style.setProperty("--tint", window.VSTORE_ART.tint(item));
      if (item.href) {
        const info = document.createElement("small");
        info.textContent = gameInfo(item);
        link.lastChild.before(info);
      }
      card.append(link);
      if (item.slug) card.append(window.VSTORE_FAVORITES.createToggle(item));
      rail.append(card);
    });
    if (!shelf.hasAttribute("data-games")) return;
    const controls = document.createElement("div");
    controls.className = "rail-actions";
    for (const direction of [-1, 1]) {
      const button = document.createElement("button");
      button.setAttribute("aria-label", direction < 0 ? "Листать назад" : "Листать вперёд");
      button.innerHTML = '<svg aria-hidden="true"><use href="#arrow"/></svg>';
      button.onclick = () => rail.scrollBy({
        left: direction * rail.clientWidth,
        behavior: motion.matches ? "instant" : "smooth"
      });
      controls.append(button);
    }
    shelf.append(controls);
    const desktop = matchMedia("(min-width: 761px)");
    function updateControls() {
      if (!desktop.matches) return;
      controls.firstChild.disabled = rail.scrollLeft <= 1;
      controls.lastChild.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 1;
      controls.hidden = rail.scrollWidth <= rail.clientWidth;
    }
    function syncControls() {
      if (desktop.matches) {
        updateControls();
        rail.addEventListener("scroll", updateControls, { passive: true });
      } else {
        rail.removeEventListener("scroll", updateControls);
      }
    }
    desktop.addEventListener("change", syncControls);
    syncControls();
    new ResizeObserver(updateControls).observe(rail);
    autoScrollGames(shelf, rail);
  }

  const gamesReady = window.VSTORE_LOAD_GAMES();
  Promise.resolve(window.VSTORE_PRODUCTS_READY).then(async () => {
    const products = window.VSTORE_PRODUCTS || [];
    const bySlug = new Map(products.map(item => [item.slug, item]));
    const popular = ["discord", "fortnite", "telegram-premium", "psn", "xbox-game-pass", "app-store", "minecraft"];
    fillShelf("#prices", popular.map(slug => bySlug.get(slug)).filter(Boolean).slice(0, 6));
    window.VSTORE_FAVORITES.refresh();
    inventory = products;
    if (document.activeElement === input) suggest();
    if (!bySlug.has("steam")) {
      fillShelf("[data-games]", []);
      document.querySelectorAll("[data-item=steam]").forEach(link => {
        link.hidden = true;
        link.classList.remove("current");
      });
      setupSlides();
    } else {
      const games = await gamesReady;
      inventory = products.concat(games);
      fillShelf("[data-games]", games.filter(game => game.image).slice(0, 8));
    }
    if (document.activeElement === input) suggest();
  });
})();
