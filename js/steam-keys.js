(function () {
  "use strict";

  var COVER_DIR = "assets/catalog/steam-keys/";
  var DEFAULT_TAGS = ["GTA", "RDR", "CS2", "EA", "Ubisoft", "Indie", "Новинки"];
  var DEFAULT_GAMES = [
    {
      title: "ARC Raiders",
      region: "global",
      priceLabel: "от 2300 ₽",
      priceValue: 2300,
      tags: ["Новинки"],
      aliases: ["arc", "arc raiders", "арк", "арк рейдерс"],
      cover: "arc-raiders.jpg",
      accent: "235, 210, 55"
    },
    {
      title: "Marvel's Spider-Man Remastered",
      region: "RU/CIS",
      priceLabel: "от 1490 ₽",
      priceValue: 1490,
      tags: ["Marvel"],
      aliases: ["marvel", "spider man", "spiderman", "spider-man", "паук", "человек паук"],
      cover: "marvel.jpg",
      accent: "203, 73, 56"
    },
    {
      title: "DARK SOULS II: Scholar of the First Sin",
      region: "Global",
      priceLabel: "от 1469 ₽",
      priceValue: 1469,
      tags: ["Dark Souls"],
      aliases: ["dark souls 2", "dark souls ii", "ds2", "дарк соулс 2"],
      cover: "dark-souls2 scholar.jpg",
      accent: "214, 174, 76"
    },
    {
      title: "DARK SOULS: REMASTERED",
      region: "Global",
      priceLabel: "от 2100 ₽",
      priceValue: 2100,
      tags: ["Dark Souls"],
      aliases: ["dark souls", "dark souls remastered", "ds1", "дарк соулс"],
      cover: "dark souls re.jpg",
      accent: "155, 129, 203"
    },
    {
      title: "Red Dead Redemption 2",
      region: "RU/CIS",
      priceLabel: "от 1490 ₽",
      priceValue: 1490,
      tags: ["RDR", "Rockstar"],
      aliases: ["rdr", "rdr2", "red dead", "ред дед", "рдр", "рдр2"],
      cover: "",
      accent: "203, 73, 56"
    },
    {
      title: "GTA V",
      region: "Global",
      priceLabel: "от 990 ₽",
      priceValue: 990,
      tags: ["GTA", "Rockstar"],
      aliases: ["gta", "gta 5", "gta v", "гта", "гта 5"],
      cover: "",
      accent: "68, 147, 221"
    },
    {
      title: "Counter-Strike 2",
      region: "Global",
      priceLabel: "от 750 ₽",
      priceValue: 750,
      tags: ["CS2"],
      aliases: ["cs2", "counter strike", "кс", "кс2", "контра"],
      cover: "",
      accent: "236, 150, 55"
    },
    {
      title: "Elden Ring",
      region: "Global",
      priceLabel: "от 1990 ₽",
      priceValue: 1990,
      tags: ["Новинки"],
      aliases: ["elden", "elden ring", "элден", "елден"],
      cover: "elden.jpg",
      accent: "214, 174, 76"
    },
    {
      title: "Hogwarts Legacy",
      region: "Global",
      priceLabel: "от 1590 ₽",
      priceValue: 1590,
      tags: ["Новинки"],
      aliases: ["hogwarts", "хогвартс", "гарри поттер"],
      cover: "",
      accent: "155, 129, 203"
    },
    {
      title: "Cyberpunk 2077",
      region: "RU/CIS",
      priceLabel: "Цена по запросу",
      priceValue: 0,
      tags: ["Новинки"],
      aliases: ["cyberpunk", "cyber punk", "киберпанк"],
      cover: "",
      accent: "235, 210, 55"
    }
  ];
  var DEFAULT_ROCKSTAR_KEYS = [
    {
      title: "GTA V",
      region: "Rockstar / Global",
      priceLabel: "Цена по запросу",
      priceValue: 0,
      tags: ["GTA", "Rockstar"],
      aliases: ["gta", "gta 5", "gta v", "гта", "гта 5", "рокстар"],
      accent: "68, 147, 221",
      editions: [
        { name: "Standard Edition", region: "Rockstar / Global", priceLabel: "Цена по запросу" },
        { name: "Premium Edition", region: "Rockstar / Global", priceLabel: "Цена по запросу" },
        { name: "RU/CIS ключ", region: "Rockstar / RU/CIS", priceLabel: "Цена по запросу" }
      ]
    },
    {
      title: "Red Dead Redemption 2",
      region: "Rockstar / RU/CIS",
      priceLabel: "Цена по запросу",
      priceValue: 0,
      tags: ["RDR", "Rockstar"],
      aliases: ["rdr", "rdr2", "red dead", "ред дед", "рдр", "рдр2", "рокстар"],
      accent: "203, 73, 56",
      editions: [
        { name: "Standard Edition", region: "Rockstar / RU/CIS", priceLabel: "Цена по запросу" },
        { name: "Ultimate Edition", region: "Rockstar / RU/CIS", priceLabel: "Цена по запросу" },
        { name: "Global ключ", region: "Rockstar / Global", priceLabel: "Цена по запросу" }
      ]
    }
  ];
  var DEFAULT_XBOX_KEYS = [
    {
      title: "GTA V Xbox",
      region: "Xbox / Global",
      priceLabel: "Цена по запросу",
      priceValue: 0,
      tags: ["GTA", "Xbox"],
      aliases: ["gta xbox", "гта xbox", "гта иксбокс"],
      accent: "68, 147, 221",
      editions: [
        { name: "Standard Edition", region: "Xbox / Global", priceLabel: "Цена по запросу" },
        { name: "Premium Edition", region: "Xbox / Global", priceLabel: "Цена по запросу" }
      ]
    },
    {
      title: "Red Dead Redemption 2 Xbox",
      region: "Xbox / Global",
      priceLabel: "Цена по запросу",
      priceValue: 0,
      tags: ["RDR", "Xbox"],
      aliases: ["rdr xbox", "rdr2 xbox", "рдр xbox", "ред дед xbox"],
      accent: "203, 73, 56",
      editions: [
        { name: "Standard Edition", region: "Xbox / Global", priceLabel: "Цена по запросу" },
        { name: "Ultimate Edition", region: "Xbox / Global", priceLabel: "Цена по запросу" }
      ]
    }
  ];
  var DEFAULT_PSN_KEYS = [
    {
      title: "PS5 игра",
      region: "PSN / Global",
      priceLabel: "Цена по запросу",
      priceValue: 0,
      tags: ["PS5", "PlayStation", "Игры"],
      aliases: ["ps5", "playstation", "psn", "пс5", "плейстейшен", "плейстешен"],
      accent: "74, 125, 231",
      editions: [
        { name: "Standard Edition", region: "PS5 / Global", priceLabel: "Цена по запросу" },
        { name: "Deluxe Edition", region: "PS5 / Global", priceLabel: "Цена по запросу" },
        { name: "RU/CIS ключ", region: "PS5 / RU/CIS", priceLabel: "Цена по запросу" }
      ]
    },
    {
      title: "GTA V PS5",
      region: "PS5 / Global",
      priceLabel: "Цена по запросу",
      priceValue: 0,
      tags: ["GTA", "PS5"],
      aliases: ["gta ps5", "гта ps5", "гта пс5"],
      accent: "68, 147, 221",
      editions: [
        { name: "Standard Edition", region: "PS5 / Global", priceLabel: "Цена по запросу" },
        { name: "Premium Edition", region: "PS5 / Global", priceLabel: "Цена по запросу" }
      ]
    },
    {
      title: "Red Dead Redemption 2 PS5",
      region: "PS5 / Global",
      priceLabel: "Цена по запросу",
      priceValue: 0,
      tags: ["RDR", "PS5"],
      aliases: ["rdr ps5", "rdr2 ps5", "рдр ps5", "ред дед ps5"],
      accent: "203, 73, 56",
      editions: [
        { name: "Standard Edition", region: "PS5 / Global", priceLabel: "Цена по запросу" },
        { name: "Ultimate Edition", region: "PS5 / Global", priceLabel: "Цена по запросу" }
      ]
    }
  ];

  var KEY_CONFIGS = {
    steam: {
      slug: "steam",
      fallbackTitle: "Steam",
      fallbackImage: "assets/catalog/steam.jpeg",
      eyebrow: "Steam ключи",
      heading: "Найдите игру или отправьте запрос",
      requestText: "Запросить игру →",
      searchPlaceholder: "Найти игру: GTA V, RDR 2, Elden Ring...",
      subhead: "Популярные игры",
      itemLabel: "Steam ключ",
      telegramTitle: "Хочу Steam ключ:",
      tags: DEFAULT_TAGS,
      games: DEFAULT_GAMES,
      supabase: true
    },
    rockstar: {
      slug: "rockstar",
      fallbackTitle: "Rockstar",
      fallbackImage: "assets/catalog/rockstar.jpeg",
      eyebrow: "Rockstar ключи",
      heading: "Выберите игру Rockstar",
      requestText: "Запросить ключ →",
      searchPlaceholder: "Найти игру: GTA V, RDR 2...",
      subhead: "Rockstar ключи",
      itemLabel: "Rockstar ключ",
      telegramTitle: "Хочу Rockstar ключ:",
      tags: ["GTA", "RDR", "Rockstar", "RU/CIS", "Global"],
      games: DEFAULT_ROCKSTAR_KEYS,
      supabase: true
    },
    "xbox-game-pass": {
      slug: "xbox-game-pass",
      platform: "xbox-keys",
      fallbackTitle: "Xbox",
      fallbackImage: "assets/catalog/xbox.jpeg",
      eyebrow: "Xbox ключи",
      heading: "Игры и ключи Xbox",
      requestText: "Запросить Xbox ключ →",
      searchPlaceholder: "Найти игру: GTA V, RDR 2...",
      subhead: "Игры Xbox",
      itemLabel: "Xbox ключ",
      telegramTitle: "Хочу Xbox ключ:",
      tags: ["Xbox", "GTA", "RDR", "Global", "RU/CIS"],
      games: DEFAULT_XBOX_KEYS,
      supabase: true
    },
    psn: {
      slug: "psn",
      platform: "psn-keys",
      fallbackTitle: "PSN",
      fallbackImage: "assets/catalog/psn.jpeg",
      eyebrow: "PS5 ключи",
      heading: "Выберите игру или издание PS5",
      requestText: "Запросить PS5 ключ →",
      searchPlaceholder: "Найти игру: GTA V, RDR 2, PS5...",
      subhead: "PS5 ключи",
      itemLabel: "PS5 ключ",
      telegramTitle: "Хочу PS5 ключ:",
      tags: ["PS5", "PlayStation", "GTA", "RDR", "Global"],
      games: DEFAULT_PSN_KEYS,
      supabase: true
    }
  };
  var KEY_ALIASES = {
    xbox: "xbox-game-pass",
    playstation: "psn",
    "playstation-gift-card": "psn"
  };

  window.VSTORE_DEFAULT_STEAM_KEYS = DEFAULT_GAMES;

  function resolveCoverUrl(cover) {
    var value = String(cover || "").trim();
    if (!value) return "";
    if (/^(https?:)?\/\//i.test(value) || value.charAt(0) === "/" || value.indexOf("assets/") === 0) {
      return value;
    }
    return COVER_DIR + value;
  }

  function normalize(value) {
    return String(value || "")
      .toLocaleLowerCase("ru-RU")
      .replace(/ё/g, "е")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
  }

  function formatPrice(value) {
    return new Intl.NumberFormat("ru-RU").format(Math.round(value)) + " ₽";
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getInitials(title) {
    return String(title || "Steam")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(function (part) { return part.charAt(0); })
      .join("")
      .toUpperCase();
  }

  function gameKey(game) {
    return normalize((game && game.title) || "") + "::" + normalize((game && game.region) || "");
  }

  function normalizeEdition(game, edition, index) {
    var source = edition && typeof edition === "object" ? edition : {};
    var name = source.name || source.title || (index ? "Edition " + (index + 1) : "Standard Edition");
    var region = source.region || (game && game.region) || "Global";
    var priceValue = Number(source.priceValue || source.price_value);
    var priceLabel = source.priceLabel || source.price_label || "";

    if (!priceLabel && Number.isFinite(priceValue) && priceValue > 0) {
      priceLabel = formatPrice(priceValue);
    }

    return {
      id: source.id || normalize(name + " " + region),
      name: name,
      region: region,
      priceLabel: priceLabel || "Цена по запросу",
      priceValue: Number.isFinite(priceValue) ? priceValue : 0,
      note: source.note || source.description || ""
    };
  }

  function getGameEditions(game) {
    var editions = Array.isArray(game && game.editions) ? game.editions : [];

    if (!editions.length) {
      editions = [{
        name: "Standard Edition",
        region: game && game.region,
        priceLabel: game && game.priceLabel,
        priceValue: game && game.priceValue
      }, {
        name: "Другое издание / DLC",
        region: game && game.region,
        priceLabel: "Цена по запросу",
        priceValue: 0,
        note: "Уточним доступные издания и дополнения вручную"
      }];
    }

    return editions.map(function (edition, index) {
      return normalizeEdition(game, edition, index);
    }).filter(function (edition) {
      return edition.name || edition.region || edition.priceLabel;
    });
  }

  function getActiveConfig() {
    var params = new URLSearchParams(window.location.search);
    var slug = params.get("item") || "fortnite";
    return KEY_CONFIGS[KEY_ALIASES[slug] || slug] || null;
  }

  function getKeyProduct(config) {
    var products = window.VSTORE_PRODUCTS || [];
    return products.find(function (product) {
      return product.slug === config.slug;
    }) || {
      slug: config.slug,
      title: config.fallbackTitle,
      image: config.fallbackImage
    };
  }

  function findDefaultGame(row, config) {
    var source = Array.isArray(config && config.games) ? config.games : DEFAULT_GAMES;
    var rowTitle = normalize(row && row.title);
    var rowRegion = normalize(row && row.region);

    return source.find(function (game) {
      return normalize(game.title) === rowTitle && normalize(game.region) === rowRegion;
    }) || source.find(function (game) {
      return normalize(game.title) === rowTitle;
    }) || null;
  }

  function mapSteamKey(row, config) {
    var fallback = findDefaultGame(row, config);

    return {
      id: row.id,
      title: row.title || "",
      region: row.region || "Global",
      priceLabel: row.price_label || "",
      priceValue: Number(row.price_value) || 0,
      tags: Array.isArray(row.tags) && row.tags.length ? row.tags : (fallback && fallback.tags) || [],
      aliases: Array.isArray(row.aliases) && row.aliases.length ? row.aliases : (fallback && fallback.aliases) || [],
      cover: row.cover || (fallback && fallback.cover) || "",
      platform: row.platform || "steam",
      accent: row.accent || (fallback && fallback.accent) || "139, 92, 246",
      editions: Array.isArray(row.editions) ? row.editions : []
    };
  }

  async function loadKeyGames(config) {
    if (
      !config.supabase ||
      !window.supabase ||
      !window.VSTORE_SUPABASE_URL ||
      !window.VSTORE_SUPABASE_ANON_KEY
    ) {
      return config.games;
    }

    try {
      var client = window.supabase.createClient(
        window.VSTORE_SUPABASE_URL,
        window.VSTORE_SUPABASE_ANON_KEY
      );
      var query = client
        .from("steam_keys")
        .select("*")
        .eq("active", true)
        .eq("platform", config.platform || config.slug)
        .order("sort_order", { ascending: true })
        .order("title", { ascending: true });
      var result = await query;

      if (result.error && config.slug === "steam" && /platform/i.test(result.error.message || "")) {
        result = await client
          .from("steam_keys")
          .select("*")
          .eq("active", true)
          .order("sort_order", { ascending: true })
          .order("title", { ascending: true });
      }

      if (result.error) throw result.error;
      // Keep an intentionally empty platform empty. Built-in keys are only a
      // network/configuration fallback, not a replacement for admin choices.
      return Array.isArray(result.data)
        ? result.data.map(function (row) { return mapSteamKey(row, config); })
        : config.games;
    } catch (error) {
      console.warn("Vstore Steam keys fallback:", error);
      return config.games;
    }
  }

  function buildTelegramLink(game, query, edition, keyConfigArg) {
    var siteConfig = window.VSTORE_CONFIG || {};
    var managerUrl = siteConfig.telegram || "https://t.me/MenagerVstore";
    var keyConfig = keyConfigArg || getActiveConfig() || KEY_CONFIGS.steam;
    var chosenEdition = edition || (game ? getGameEditions(game)[0] : null);
    var lines = [
      "Здравствуйте!",
      "",
      keyConfig.telegramTitle,
      game ? "Игра: " + game.title : "Игра: " + (query || "уточнить наличие"),
      chosenEdition && chosenEdition.name ? "Издание: " + chosenEdition.name : "",
      chosenEdition && chosenEdition.region ? "Регион: " + chosenEdition.region : "",
      chosenEdition && chosenEdition.priceLabel ? "Цена: " + chosenEdition.priceLabel : ""
    ].filter(Boolean);

    return managerUrl.replace(/\/?$/, "") + "?text=" + encodeURIComponent(lines.join("\n"));
  }

  function gameMatches(game, query, activeTag) {
    var normalizedQuery = normalize(query);
    var normalizedTag = normalize(activeTag);
    var haystack = normalize([
      game.title,
      game.region,
      (game.tags || []).join(" "),
      (game.aliases || []).join(" ")
    ].join(" "));
    var tagMatch = !normalizedTag || (game.tags || []).some(function (tag) {
      return normalize(tag) === normalizedTag;
    }) || haystack.indexOf(normalizedTag) !== -1;
    var queryMatch = !normalizedQuery || haystack.indexOf(normalizedQuery) !== -1;

    return tagMatch && queryMatch;
  }

  function createKeyCard(game, selectedGame, onSelect, keyConfig) {
    var card = document.createElement("article");
    var cover = document.createElement("div");
    var body = document.createElement("div");
    var title = document.createElement("h3");
    var meta = document.createElement("p");
    var region = document.createElement("span");
    var price = document.createElement("strong");
    var button = document.createElement("button");
    var editions = getGameEditions(game);
    var hasPrice = editions.some(function (edition) { return Boolean(edition.priceValue); });
    var selected = selectedGame && gameKey(selectedGame) === gameKey(game);

    card.className = "steam-key-card";
    if (selected) card.classList.add("is-selected");
    card.style.setProperty("--steam-key-accent", game.accent || "139, 92, 246");
    cover.className = "steam-key-card__cover";
    if (game.cover) {
      cover.classList.add("has-cover");
      cover.style.backgroundImage = "linear-gradient(180deg, transparent, rgba(0,0,0,.42)), url('" + resolveCoverUrl(game.cover) + "')";
    } else {
      cover.setAttribute("aria-label", game.title);
    }
    body.className = "steam-key-card__body";
    title.textContent = game.title;
    meta.textContent = keyConfig.itemLabel;
    region.textContent = editions.length > 1
      ? editions.length + " варианта"
      : editions[0].region || game.region || "Global";
    price.textContent = game.priceLabel || (editions[0] && editions[0].priceLabel) || "Цена по запросу";
    button.type = "button";
    button.textContent = hasPrice ? "Выбрать" : "Уточнить";

    card.tabIndex = 0;
    card.addEventListener("click", function (event) {
      if (event.target.closest("button")) return;
      onSelect(game);
    });
    card.addEventListener("keydown", function (event) {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      onSelect(game);
    });

    button.addEventListener("click", function () {
      onSelect(game);
    });

    cover.setAttribute("aria-hidden", "true");
    body.appendChild(title);
    body.appendChild(meta);
    body.appendChild(region);
    body.appendChild(price);
    body.appendChild(button);
    card.appendChild(cover);
    card.appendChild(body);
    return card;
  }

  function createEditionButton(game, edition, index, selectedIndex, onChoose) {
    var button = document.createElement("button");
    var title = document.createElement("strong");
    var meta = document.createElement("span");
    var price = document.createElement("b");

    button.type = "button";
    button.className = "steam-key-edition";
    if (index === selectedIndex) button.classList.add("is-active");
    title.textContent = edition.name;
    meta.textContent = edition.region || "Global";
    price.textContent = edition.priceLabel || "Цена по запросу";
    button.appendChild(title);
    button.appendChild(meta);
    button.appendChild(price);
    button.addEventListener("click", function () { onChoose(index); });

    return button;
  }

  function renderPicker(picker, game, keyProduct, selectedEditionIndex, onChooseEdition, onClear, keyConfig) {
    picker.replaceChildren();

    if (!game) {
      picker.hidden = true;
      return;
    }

    var editions = getGameEditions(game);
    var activeIndex = Math.max(0, Math.min(selectedEditionIndex || 0, editions.length - 1));
    var activeEdition = editions[activeIndex] || editions[0];
    var hasPrice = Boolean(activeEdition && activeEdition.priceValue);
    var wrap = document.createElement("div");
    var info = document.createElement("div");
    var header = document.createElement("div");
    var title = document.createElement("h3");
    var subtitle = document.createElement("p");
    var clear = document.createElement("button");
    var regions = document.createElement("div");
    var options = document.createElement("div");
    var actions = document.createElement("div");
    var action = document.createElement("button");
    var regionList = Array.from(new Set(editions.map(function (edition) {
      return edition.region || "Global";
    }).filter(Boolean)));
    var activeRegion = (activeEdition && activeEdition.region) || "";

    picker.hidden = false;
    wrap.className = "steam-key-picker__inner";
    info.className = "steam-key-picker__info";
    header.className = "steam-key-picker__head";
    title.textContent = game.title;
    subtitle.textContent = editions.length > 1
      ? "Выберите издание и регион ключа"
      : "Проверьте вариант перед добавлением в корзину";
    clear.type = "button";
    clear.className = "steam-key-picker__clear";
    clear.textContent = "Отменить выбор";
    clear.addEventListener("click", onClear);
    regions.className = "steam-key-picker__regions";
    options.className = "steam-key-picker__options";
    actions.className = "steam-key-picker__actions";

    if (regionList.length > 1) {
      regionList.forEach(function (region) {
        var regionButton = document.createElement("button");
        regionButton.type = "button";
        regionButton.className = "steam-key-region";
        regionButton.textContent = region;
        regionButton.classList.toggle("is-active", region === activeRegion);
        regionButton.addEventListener("click", function () {
          var nextIndex = editions.findIndex(function (edition) {
            return (edition.region || "Global") === region;
          });
          if (nextIndex >= 0) onChooseEdition(nextIndex);
        });
        regions.appendChild(regionButton);
      });
    }

    editions.forEach(function (edition, index) {
      options.appendChild(createEditionButton(game, edition, index, activeIndex, onChooseEdition));
    });

    action.type = "button";
    action.className = "steam-key-picker__action";
    action.textContent = hasPrice ? "Добавить в корзину" : "Уточнить в Telegram";
    action.addEventListener("click", function () {
      if (!hasPrice || !window.VSTORE_CART) {
        window.open(buildTelegramLink(game, "", activeEdition, keyConfig), "_blank", "noopener,noreferrer");
        return;
      }

      var added = window.VSTORE_CART.add({
        slug: keyProduct.slug,
        title: keyProduct.title,
        image: keyProduct.image,
        regionCode: activeEdition.region || "",
        regionName: activeEdition.region || "",
        optionName: keyConfig.itemLabel + ": " + game.title + " — " + activeEdition.name,
        note: [
          "Игра: " + game.title,
          "Издание: " + activeEdition.name,
          "Регион ключа: " + (activeEdition.region || "Global"),
          activeEdition.note
        ].filter(Boolean).join(" · "),
        priceLabel: activeEdition.priceLabel || formatPrice(activeEdition.priceValue),
        priceValue: activeEdition.priceValue
      });

      if (added) {
        action.textContent = "Добавлено";
        window.setTimeout(function () {
          action.textContent = "Добавить в корзину";
        }, 1200);
      }
    });

    header.appendChild(title);
    header.appendChild(subtitle);
    info.appendChild(header);
    if (regionList.length > 1) info.appendChild(regions);
    info.appendChild(options);
    actions.appendChild(action);
    actions.appendChild(clear);
    info.appendChild(actions);
    wrap.appendChild(info);
    picker.appendChild(wrap);
  }

  function renderGames(list, games, selectedGame, onSelect, query, keyConfig) {
    list.replaceChildren();

    if (!games.length) {
      var empty = document.createElement("article");
      var button = document.createElement("a");
      empty.className = "steam-keys__empty";
      empty.innerHTML = '<strong>Не нашли игру?</strong><span>Отправим запрос менеджеру и проверим наличие вручную.</span>';
      button.href = buildTelegramLink(null, query, null, keyConfig);
      button.target = "_blank";
      button.rel = "noopener noreferrer";
      button.textContent = "Уточнить в Telegram";
      empty.appendChild(button);
      list.appendChild(empty);
      return;
    }

    games.forEach(function (game) {
      list.appendChild(createKeyCard(game, selectedGame, onSelect, keyConfig));
    });
  }

  function createMarkup(root, keyProduct, gamesSource, keyConfig) {
    var gamesSourceList = Array.isArray(gamesSource) && gamesSource.length ? gamesSource : keyConfig.games;

    root.innerHTML = '' +
      '<div class="steam-keys__panel">' +
        '<div class="steam-keys__head">' +
          '<div>' +
            '<p class="section__eyebrow">' + escapeHtml(keyConfig.eyebrow) + '</p>' +
            '<h2 id="steam-keys-title">' + escapeHtml(keyConfig.heading) + '</h2>' +
          '</div>' +
          '<a class="steam-keys__request" data-steam-keys-request href="' + escapeHtml(buildTelegramLink(null, "", null, keyConfig)) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(keyConfig.requestText) + '</a>' +
        '</div>' +
        '<label class="steam-keys__search">' +
          '<span aria-hidden="true">⌕</span>' +
          '<input data-steam-keys-search type="search" placeholder="' + escapeHtml(keyConfig.searchPlaceholder) + '" autocomplete="off" />' +
        '</label>' +
        '<div class="steam-keys__tags" aria-label="Быстрые фильтры">' +
          keyConfig.tags.map(function (tag) {
            return '<button type="button" data-steam-keys-tag="' + escapeHtml(tag) + '">' + escapeHtml(tag) + '</button>';
          }).join("") +
        '</div>' +
        '<div class="steam-key-picker" data-steam-key-picker hidden></div>' +
        '<div class="steam-keys__subhead">' + escapeHtml(keyConfig.subhead) + '</div>' +
        '<div class="steam-keys__grid" data-steam-keys-list></div>' +
      '</div>';

    var search = root.querySelector("[data-steam-keys-search]");
    var request = root.querySelector("[data-steam-keys-request]");
    var list = root.querySelector("[data-steam-keys-list]");
    var picker = root.querySelector("[data-steam-key-picker]");
    var activeTag = "";
    var selectedGame = null;
    var selectedEditionIndex = 0;

    function chooseEdition(index) {
      selectedEditionIndex = index;
      renderPicker(picker, selectedGame, keyProduct, selectedEditionIndex, chooseEdition, clearSelection, keyConfig);
    }

    function clearSelection() {
      selectedGame = null;
      selectedEditionIndex = 0;
      renderPicker(picker, null, keyProduct, selectedEditionIndex, chooseEdition, clearSelection, keyConfig);
      update();
    }

    function selectGame(game) {
      selectedGame = game;
      selectedEditionIndex = 0;
      renderPicker(picker, selectedGame, keyProduct, selectedEditionIndex, chooseEdition, clearSelection, keyConfig);
      update();
      if (picker && typeof picker.scrollIntoView === "function") {
        window.setTimeout(function () {
          picker.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 40);
      }
    }

    function update() {
      var query = search ? search.value : "";
      var games = gamesSourceList.filter(function (game) {
        return gameMatches(game, query, activeTag);
      });
      if (request) request.href = buildTelegramLink(null, query, null, keyConfig);
      renderGames(list, games, selectedGame, selectGame, query, keyConfig);
    }

    root.querySelectorAll("[data-steam-keys-tag]").forEach(function (button) {
      button.addEventListener("click", function () {
        var nextTag = button.dataset.steamKeysTag || "";
        activeTag = activeTag === nextTag ? "" : nextTag;
        root.querySelectorAll("[data-steam-keys-tag]").forEach(function (item) {
          item.classList.toggle("is-active", item.dataset.steamKeysTag === activeTag);
        });
        update();
      });
    });

    if (search) {
      search.addEventListener("input", update);
      search.addEventListener("keydown", function (event) {
        if (event.key !== "Enter") return;
        var games = gamesSourceList.filter(function (game) {
          return gameMatches(game, search.value, activeTag);
        });
        if (!games.length) {
          window.open(buildTelegramLink(null, search.value, null, keyConfig), "_blank", "noopener,noreferrer");
        }
      });
    }

    var requested = new URLSearchParams(location.search).get("game");
    var match = requested && gamesSourceList.find(function (game) {
      return gameKey(game) === requested;
    });
    if (match) selectGame(match);
    else {
      update();
      if (location.hash === "#keys") root.scrollIntoView({ block: "start" });
    }
  }

  window.VSTORE_LOAD_GAMES = async function () {
    var games = await loadKeyGames(KEY_CONFIGS.steam);
    return games.map(function (game) {
      var editions = getGameEditions(game);
      return {
        title: game.title,
        aliases: game.aliases,
        image: resolveCoverUrl(game.cover),
        accentRgb: game.accent,
        editionCount: game.editions && game.editions.length,
        region: (editions[0] && editions[0].region) || game.region,
        priceFrom: game.priceLabel || (editions[0] && editions[0].priceLabel),
        href: "product.html?item=steam&game=" + encodeURIComponent(gameKey(game))
      };
    });
  };

  async function init() {
    var root = document.querySelector("[data-steam-keys]");
    var keyConfig = getActiveConfig();
    if (!root || !keyConfig) return;

    document.body.classList.add("has-steam-keys");
    root.hidden = false;
    createMarkup(root, getKeyProduct(keyConfig), await loadKeyGames(keyConfig), keyConfig);
  }

  Promise.resolve(window.VSTORE_PRODUCTS_READY || window.VSTORE_PRODUCTS)
    .then(init)
    .catch(init);
})();
