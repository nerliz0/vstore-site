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
