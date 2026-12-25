(function () {
  "use strict";

  // The preset belongs to the price group, including groups inside a region.
  const presets = {
    auto: "Определить автоматически",
    none: "Без дополнительных полей",
    pubg: "PUBG Mobile · ID игрока",
    genshin: "Genshin Impact · UID и сервер",
    telegram: "Telegram · @username",
    steam: "Steam · логин"
  };
  const fields = {
    pubg: {
      label: "ID игрока", placeholder: "Например, 5123456789", numeric: true,
      help: "Где найти ID?", hint: "Откройте профиль в PUBG Mobile и скопируйте цифры рядом с ID под ником.",
      pattern: /^[0-9]{5,15}$/, error: "Укажите игровой ID цифрами, без пробелов."
    },
    genshin: {
      label: "UID", placeholder: "UID персонажа", numeric: true,
      help: "Где найти UID?", hint: "Скопируйте UID из правого нижнего угла экрана игры. Проверьте сервер персонажа.",
      pattern: /^[0-9]{9,10}$/, error: "Укажите 9 или 10 цифр UID.",
      servers: ["Европа", "Азия", "Америка", "TW, HK, MO"]
    },
    telegram: {
      label: "Имя в Telegram", placeholder: "@username",
      help: "Где найти имя?", hint: "Откройте профиль получателя и скопируйте имя после @.",
      pattern: /^@?[a-zA-Z][a-zA-Z0-9_]{3,31}$/, error: "Проверьте имя пользователя Telegram."
    },
    steam: {
      label: "Логин Steam", placeholder: "Логин для входа",
      help: "Где найти логин?", hint: "Откройте «Об аккаунте» в Steam. Скопируйте логин учётной записи, он может отличаться от никнейма.",
      pattern: /^[a-zA-Z0-9_]{2,64}$/, error: "Проверьте логин Steam."
    }
  };

  function recipient(slug, group) {
    if (group.recipient && Object.hasOwn(presets, group.recipient) && group.recipient !== "auto") return group.recipient;
    if (slug === "pubg-battlegrounds" && group.rows.some(row => /\bUC\b/i.test(row[0]))) return "pubg";
    if (/^genshin[ -]impact$/i.test(slug)) return "genshin";
    if (slug === "telegram-premium") return "telegram";
    if (slug === "steam") return "steam";
    return "none";
  }

  function price(label) {
    const match = String(label).replace(/\s/g,"").match(/^(?:от)?(\d+)(?:₽|руб\.?|р\.?)?$/i);
    return match ? Number(match[1]) : 0;
  }
  function denomination(name) {
    // Compare like units only, counting explicitly listed bonus currency.
    const match = String(name).trim().match(/^([\d\s]+)(?:\+\s*(\d+))?\s*(UC|GC|MC|VP|BFC|RP|TR|TRY|RUB|INR|USD|Robux|Genesis Crystals|⭐️?)$/i);
    if (!match) return null;
    return { amount: Number(match[1].replace(/\s/g,"")) + Number(match[2] || 0), unit: match[3].toUpperCase() };
  }
  function bestValue(rows) {
    if (rows.length < 2) return -1;
    const packs = rows.map(row => denomination(row[0]));
    if (packs.some(pack => !pack?.amount || pack.unit !== packs[0].unit)) return -1;
    const rates = rows.map((row,i) => price(row[1]) / packs[i].amount);
    if (rates.some((rate,i) => !rate || /от/i.test(rows[i][1]))) return -1;
    const best = Math.min(...rates);
    return rates.indexOf(best) === rates.lastIndexOf(best) ? rates.indexOf(best) : -1;
  }
  function photoUrl(value) {
    if (typeof value !== "string") return "";
    const path = value.trim();
    if (/^assets\//.test(path) && !/[\\?#]|\.\.|%2e/i.test(path)) return path;
    if (!/^https:\/\//i.test(path)) return "";
    try {
      const url = new URL(path);
      return url.username || url.password ? "" : url.href;
    } catch { return ""; }
  }
  window.VSTORE_OPTIONS = { photoUrl, presets, fields, recipient, price, denomination, bestValue };
})();
