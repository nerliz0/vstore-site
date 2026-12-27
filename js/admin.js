(function () {
  "use strict";

  var loginView = document.querySelector("[data-login-view]");
  var adminView = document.querySelector("[data-admin-view]");
  var loginForm = document.querySelector("[data-login-form]");
  var loginStatus = document.querySelector("[data-login-status]");
  var list = document.querySelector("[data-products-list]");
  var count = document.querySelector("[data-products-count]");
  var form = document.querySelector("[data-product-form]");
  var editorTitle = document.querySelector("[data-editor-title]");
  var saveStatus = document.querySelector("[data-save-status]");
  var benefitsList = document.querySelector("[data-benefits-list]");
  var detailsList = document.querySelector("[data-details-list]");
  var pricesList = document.querySelector("[data-prices-list]");
  var regionsList = document.querySelector("[data-regions-list]");
  var productsPanel = document.querySelector("[data-products-panel]");
  var steamPanel = document.querySelector("[data-steam-panel]");
  var steamList = document.querySelector("[data-steam-list]");
  var steamCount = document.querySelector("[data-steam-count]");
  var steamForm = document.querySelector("[data-steam-form]");
  var steamEditorTitle = document.querySelector("[data-steam-editor-title]");
  var steamStatus = document.querySelector("[data-steam-status]");
  var steamEditionsList = document.querySelector("[data-steam-editions-list]");
  var steamSearchInput = document.querySelector("[data-steam-search]");
  var steamPlatformTabs = document.querySelectorAll("[data-key-platform]");
  var currentProduct = null;
  var currentSteamKey = null;
  var products = [];
  var steamKeys = [];
  var slugTouched = false;
  var productSearch = document.querySelector("[data-products-search]");
  var steamKeysPlatformSupported = true;
  var activeSteamPlatform = "all";
  var keyPlatformLabels = {
    steam: "Steam",
    rockstar: "Rockstar",
    "xbox-keys": "Xbox",
    "psn-keys": "PSN / PS5"
  };
  var defaultSteamKeys = [
    {
      platform: "steam",
      title: "ARC Raiders",
      region: "global",
      priceLabel: "от 2300 ₽",
      priceValue: 2300,
      tags: ["Новинки"],
      aliases: ["arc", "arc raiders", "арк", "арк рейдерс"],
      cover: "arc-raiders.jpg",
      sortOrder: 5,
      active: true
    },
    {
      platform: "steam",
      title: "Marvel's Spider-Man Remastered",
      region: "RU/CIS",
      priceLabel: "от 1490 ₽",
      priceValue: 1490,
      tags: ["Marvel"],
      aliases: ["marvel", "spider man", "spiderman", "spider-man", "паук", "человек паук"],
      cover: "marvel.jpg",
      sortOrder: 10,
      active: true
    },
    {
      platform: "steam",
      title: "DARK SOULS II: Scholar of the First Sin",
      region: "Global",
      priceLabel: "от 1469 ₽",
      priceValue: 1469,
      tags: ["Dark Souls"],
      aliases: ["dark souls 2", "dark souls ii", "ds2", "дарк соулс 2"],
      cover: "dark-souls2 scholar.jpg",
      sortOrder: 20,
      active: true
    },
    {
      platform: "steam",
      title: "DARK SOULS: REMASTERED",
      region: "Global",
      priceLabel: "от 2100 ₽",
      priceValue: 2100,
      tags: ["Dark Souls"],
      aliases: ["dark souls", "dark souls remastered", "ds1", "дарк соулс"],
      cover: "dark souls re.jpg",
      sortOrder: 30,
      active: true
    },
    {
      platform: "steam",
      title: "Red Dead Redemption 2",
      region: "RU/CIS",
      priceLabel: "от 1490 ₽",
      priceValue: 1490,
      tags: ["RDR", "Rockstar"],
      aliases: ["rdr", "rdr2", "red dead", "ред дед", "рдр", "рдр2"],
      cover: "",
      sortOrder: 40,
      active: true
    },
    {
      platform: "steam",
      title: "GTA V",
      region: "Global",
      priceLabel: "от 990 ₽",
      priceValue: 990,
      tags: ["GTA", "Rockstar"],
      aliases: ["gta", "gta 5", "gta v", "гта", "гта 5"],
      cover: "",
      sortOrder: 50,
      active: true
    },
    {
      platform: "steam",
      title: "Counter-Strike 2",
      region: "Global",
      priceLabel: "от 750 ₽",
      priceValue: 750,
      tags: ["CS2"],
      aliases: ["cs2", "counter strike", "кс", "кс2", "контра"],
      cover: "",
      sortOrder: 60,
      active: true
    },
    {
      platform: "steam",
      title: "Elden Ring",
      region: "Global",
      priceLabel: "от 1990 ₽",
      priceValue: 1990,
      tags: ["Новинки"],
      aliases: ["elden", "elden ring", "элден", "елден"],
      cover: "elden.jpg",
      sortOrder: 70,
      active: true
    },
    {
      platform: "steam",
      title: "Hogwarts Legacy",
      region: "Global",
      priceLabel: "от 1590 ₽",
      priceValue: 1590,
      tags: ["Новинки"],
      aliases: ["hogwarts", "хогвартс", "гарри поттер"],
      cover: "",
      sortOrder: 80,
      active: true
    },
    {
      platform: "steam",
      title: "Cyberpunk 2077",
      region: "RU/CIS",
      priceLabel: "Цена по запросу",
      priceValue: 0,
      tags: ["Новинки"],
      aliases: ["cyberpunk", "cyber punk", "киберпанк"],
      cover: "",
      sortOrder: 90,
      active: true
    },
    {
      platform: "rockstar",
      title: "Grand Theft Auto V",
      region: "Rockstar",
      priceLabel: "по запросу",
      priceValue: 0,
      tags: ["GTA", "Rockstar"],
      aliases: ["gta", "gta v", "gta 5", "гта", "гта 5", "rockstar", "рокстар"],
      cover: "",
      editions: [
        {
          name: "Standard Edition",
          region: "Rockstar",
          priceLabel: "по запросу",
          priceValue: 0,
          note: "Ключ Rockstar Launcher"
        }
      ],
      sortOrder: 10,
      active: true
    },
    {
      platform: "rockstar",
      title: "Red Dead Redemption 2",
      region: "Rockstar",
      priceLabel: "по запросу",
      priceValue: 0,
      tags: ["RDR", "Rockstar"],
      aliases: ["rdr", "rdr2", "red dead", "ред дед", "рдр", "рдр2", "rockstar", "рокстар"],
      cover: "",
      editions: [
        {
          name: "Standard Edition",
          region: "Rockstar",
          priceLabel: "по запросу",
          priceValue: 0,
          note: "Ключ Rockstar Launcher"
        }
      ],
      sortOrder: 20,
      active: true
    },
    {
      platform: "xbox-keys",
      title: "Xbox Game Pass Ultimate",
      region: "TR",
      priceLabel: "по запросу",
      priceValue: 0,
      tags: ["Xbox", "Game Pass", "Подписка"],
      aliases: ["xbox", "game pass", "ultimate", "иксбокс", "икс бокс", "гейм пасс"],
      cover: "",
      editions: [
        {
          name: "1 месяц",
          region: "TR",
          priceLabel: "по запросу",
          priceValue: 0,
          note: "Ключ или оформление Xbox Game Pass Ultimate"
        },
        {
          name: "3 месяца",
          region: "TR",
          priceLabel: "по запросу",
          priceValue: 0,
          note: "Ключ или оформление Xbox Game Pass Ultimate"
        }
      ],
      sortOrder: 10,
      active: true
    },
    {
      platform: "xbox-keys",
      title: "Xbox ключ игры",
      region: "Global",
      priceLabel: "по запросу",
      priceValue: 0,
      tags: ["Xbox", "Игры"],
      aliases: ["xbox key", "xbox game", "ключ xbox", "иксбокс", "икс бокс"],
      cover: "",
      editions: [
        {
          name: "Standard Edition",
          region: "Global",
          priceLabel: "по запросу",
          priceValue: 0,
          note: "Шаблон для Xbox-игры. Переименуй под нужный товар."
        }
      ],
      sortOrder: 20,
      active: true
    },
    {
      platform: "psn-keys",
      title: "PlayStation Store Card",
      region: "TR",
      priceLabel: "по запросу",
      priceValue: 0,
      tags: ["PlayStation", "PSN", "Карты"],
      aliases: ["psn", "playstation", "ps5", "ps store", "псн", "плейстейшен"],
      cover: "",
      editions: [
        {
          name: "PSN Gift Card",
          region: "TR",
          priceLabel: "по запросу",
          priceValue: 0,
          note: "Код пополнения кошелька PlayStation Network"
        }
      ],
      sortOrder: 10,
      active: true
    },
    {
      platform: "psn-keys",
      title: "PS5 ключ игры",
      region: "TR",
      priceLabel: "по запросу",
      priceValue: 0,
      tags: ["PlayStation", "PS5", "Игры"],
      aliases: ["ps5 key", "psn game", "ключ ps5", "пс5", "плейстейшен"],
      cover: "",
      editions: [
        {
          name: "Standard Edition",
          region: "TR",
          priceLabel: "по запросу",
          priceValue: 0,
          note: "Шаблон для PSN/PS5-игры. Переименуй под нужный товар."
        }
      ],
      sortOrder: 20,
      active: true
    }
  ];

  if (window.self !== window.top) {
    loginStatus.textContent = "Откройте админку в отдельной вкладке.";
    return;
  }

  if (!window.supabase || !window.VSTORE_SUPABASE_URL || !window.VSTORE_SUPABASE_ANON_KEY) {
    if (loginStatus) loginStatus.textContent = "Supabase не подключен. Проверь js/supabase-config.js.";
    return;
  }

  var client = window.supabase.createClient(
    window.VSTORE_SUPABASE_URL,
    window.VSTORE_SUPABASE_ANON_KEY,
    { auth: { persistSession: false, detectSessionInUrl: false } }
  );

  // Discard the previous SDK's persistent session for this project only.
  if (loginForm) {
    var project = new URL(window.VSTORE_SUPABASE_URL).hostname.split(".")[0];
    try { localStorage.removeItem("sb-" + project + "-auth-token"); } catch {}
    window.addEventListener("pageshow", function (event) {
      if (event.persisted) window.location.reload();
    });
  }

  function setStatus(node, text) {
    if (!node) return;
    node.textContent = text || "";
    var panel = node.closest(".admin-layout");
    if (panel) panel.querySelector("[data-list-status]").textContent = node.textContent;
  }

  function toList(value) {
    return String(value || "")
      .split(",")
      .map(function (item) { return item.trim(); })
      .filter(Boolean);
  }

  function fromList(value) {
    return Array.isArray(value) ? value.join(", ") : "";
  }

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function firstValue() {
    for (var index = 0; index < arguments.length; index += 1) {
      if (arguments[index] !== undefined && arguments[index] !== null && arguments[index] !== "") {
        return arguments[index];
      }
    }
    return "";
  }

  function normalizeSteamEditions(item) {
    var editions = asArray(item && item.editions).map(function (edition, index) {
      var priceValue = firstValue(edition.priceValue, edition.price_value, item.priceValue, item.price_value, 0);

      return {
        ...(edition.hidden ? {hidden:true} : {}),
        name: edition.name || edition.title || (index ? "Edition " + (index + 1) : "Standard Edition"),
        region: edition.region || item.region || "Global",
        priceLabel: edition.priceLabel || edition.price_label || item.priceLabel || item.price_label || "",
        priceValue: Number(priceValue) || 0,
        note: edition.note || edition.description || ""
      };
    }).filter(function (edition) {
      return edition.name || edition.region || edition.priceLabel || edition.priceValue || edition.note;
    });

    if (!editions.length && item) {
      editions.push({
        name: "Standard Edition",
        region: item.region || "Global",
        priceLabel: item.priceLabel || item.price_label || "",
        priceValue: Number(item.priceValue || item.price_value) || 0,
        note: ""
      });
    }

    return editions;
  }

  function makeSlug(value) {
    var map = {
      а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z",
      и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r",
      с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "c", ч: "ch", ш: "sh", щ: "sch",
      ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya"
    };

    return String(value || "")
      .toLowerCase()
      .split("")
      .map(function (char) { return map[char] !== undefined ? map[char] : char; })
      .join("")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .replace(/-{2,}/g, "-") || "new-product";
  }

  function productToRow(product) {
    return {
      slug: product.slug,
      title: product.title,
      category: product.category || "",
      filters: product.filters || [],
      image: product.image || "",
      featured_image: product.featuredImage || product.featured_image || "",
      featured_mobile_image: product.featuredMobileImage || product.featured_mobile_image || "",
      featured_title: product.featuredTitle || product.featured_title || product.title,
      aliases: product.aliases || [],
      items: product.items || [],
      price_from: product.priceFrom || product.price_from || "",
      description: product.description || "",
      accent: product.accent || "#8b5cf6",
      accent_rgb: product.accentRgb || product.accent_rgb || "139, 92, 246",
      watermark: product.watermark || product.title || "",
      benefits: product.benefits || [],
      details: product.details || [],
      guarantee: product.guarantee || "",
      prices: product.prices || [],
      regions: product.regions || [],
      active: product.active !== false,
      sort_order: Number.isFinite(Number(product.sortOrder ?? product.sort_order))
        ? Number(product.sortOrder ?? product.sort_order)
        : 100
    };
  }

  function rowToProduct(row) {
    return {
      id: row.id,
      updatedAt: row.updated_at,
      slug: row.slug,
      title: row.title,
      category: row.category || "",
      filters: row.filters || [],
      image: row.image || "",
      featuredImage: row.featured_image || "",
      featuredMobileImage: row.featured_mobile_image || "",
      featuredTitle: row.featured_title || "",
      aliases: row.aliases || [],
      items: row.items || [],
      priceFrom: row.price_from || "",
      description: row.description || "",
      accent: row.accent || "#8b5cf6",
      accentRgb: row.accent_rgb || "139, 92, 246",
      watermark: row.watermark || "",
      benefits: row.benefits || [],
      details: row.details || [],
      guarantee: row.guarantee || "",
      prices: row.prices || [],
      regions: row.regions || [],
      active: row.active !== false,
      sortOrder: row.sort_order ?? 100
    };
  }

  function steamKeyToRow(item) {
    return {
      platform: item.platform || "steam",
      title: item.title || "",
      region: item.region || "Global",
      price_label: item.priceLabel || item.price_label || "",
      price_value: Number(item.priceValue || item.price_value) || 0,
      tags: item.tags || [],
      aliases: item.aliases || [],
      cover: item.cover || "",
      editions: normalizeSteamEditions(item),
      active: item.active !== false,
      sort_order: Number.isFinite(Number(item.sortOrder ?? item.sort_order))
        ? Number(item.sortOrder ?? item.sort_order)
        : 100
    };
  }

  function withoutPlatform(row) {
    var copy = Object.assign({}, row);
    delete copy.platform;
    return copy;
  }

  function isMissingPlatformError(error) {
    var message = String(error && error.message || "");
    return /platform/i.test(message) && /schema cache|could not find|column/i.test(message);
  }

  function getPlatformMigrationHint() {
    return "В Supabase не хватает колонки platform. Выполни supabase/patch-steam-keys-platform.sql в SQL Editor, потом нажми Reload schema в API settings.";
  }

  function rowToSteamKey(row) {
    return {
      id: row.id,
      updatedAt: row.updated_at,
      platform: row.platform || "steam",
      title: row.title || "",
      region: row.region || "Global",
      priceLabel: row.price_label || "",
      priceValue: Number(row.price_value) || 0,
      tags: row.tags || [],
      aliases: row.aliases || [],
      cover: row.cover || "",
      editions: normalizeSteamEditions(row),
      active: row.active !== false,
      sortOrder: row.sort_order ?? 100
    };
  }

  function getKeyPlatformLabel(platform) {
    return keyPlatformLabels[platform] || platform || "Steam";
  }

  function getNewSteamKeyPlatform() {
    return activeSteamPlatform && activeSteamPlatform !== "all" ? activeSteamPlatform : "steam";
  }

  function createEmptySteamKey(platform) {
    var nextPlatform = platform || getNewSteamKeyPlatform();
    return {
      platform: nextPlatform,
      title: "",
      region: "Global",
      priceLabel: "по запросу",
      priceValue: 0,
      tags: [],
      aliases: [],
      cover: "",
      editions: [{ name: "Standard Edition", region: "Global", priceLabel: "по запросу", priceValue: 0, note: "" }],
      active: true,
      sortOrder: 100
    };
  }

  function showAdmin() {
    if (loginView) loginView.hidden = true;
    if (adminView) adminView.hidden = false;
  }

  function showLogin() {
    if (loginView) loginView.hidden = false;
    if (adminView) adminView.hidden = true;
  }

  function createEmptyProduct() {
    return {
      slug: "",
      title: "",
      category: "Игры",
      filters: ["games"],
      image: "",
      featuredImage: "",
      featuredMobileImage: "",
      featuredTitle: "",
      aliases: [],
      items: [],
      priceFrom: "по запросу",
      description: "",
      accent: "#8b5cf6",
      accentRgb: "139, 92, 246",
      watermark: "VSTORE",
      benefits: [
        { icon: "✓", label: "Ручная выдача" },
        { icon: "↯", label: "Ответ 5-15 минут" }
      ],
      details: [],
      guarantee: "",
      prices: [],
      regions: [],
      active: true,
      sortOrder: 100
    };
  }

  function createElement(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function showPage(editor, page) {
    editor.querySelectorAll("[data-page]").forEach(function (button) {
      button.setAttribute("aria-pressed", String(button.dataset.page === page));
    });
    editor.querySelectorAll("[data-editor-page]").forEach(function (section) {
      section.hidden = section.dataset.editorPage !== page;
    });
  }

  function canReplace(editor) {
    return !editor.classList.contains("is-dirty") ||
      window.confirm("Есть несохранённые изменения. Отменить их и продолжить?");
  }

  function resetEditor(editor, record, keepPage) {
    editor.classList.remove("is-dirty");
    editor.querySelector("[data-conflict]").hidden = true;
    editor.querySelector("[type=submit]").disabled = false;
    editor.querySelector(".admin-delete").disabled = false;
    editor.querySelector(".admin-delete").hidden = !record.id;
    editor.querySelector("[data-copy-record]").hidden = !record.id;
    setStatus(editor.querySelector('[role="status"]'), "");
    if (!keepPage) showPage(editor, "main");
  }

  function openEditor(editor) {
    editor.closest(".admin-layout").classList.add("is-editing");
    window.scrollTo(0, 0);
    editor.querySelector("h1").focus({ preventScroll: true });
  }

  function copyRecord(editor, status) {
    var keys = editor === steamForm;
    var source = keys ? currentSteamKey : currentProduct;
    if (!source || !source.id) return;
    if (editor.classList.contains("is-dirty") &&
        !window.confirm("Перенести текущие правки в копию? Оригинал останется в последней сохранённой версии.")) return;

    // Keep the live fields, including file selections, but detach the original ID/version.
    var title = keys ? editor.elements.keyTitle : editor.elements.title;
    var base = title.value.trim() + " (копия)";
    var name = base;
    var suffix = 2;
    var records = keys ? steamKeys : products;
    while (records.some(function (item) { return item.title === name; })) {
      name = base + " " + suffix++;
    }
    if (keys) {
      currentSteamKey = createEmptySteamKey(source.platform);
      editor.elements.keyActive.checked = false;
      renderSteamList();
    } else {
      currentProduct = createEmptyProduct();
      editor.elements.active.checked = false;
      slugTouched = false;
      renderList();
    }
    resetEditor(editor, {});
    title.value = name;
    title.dispatchEvent(new Event("input", { bubbles: true }));
    if (!keys) {
      var slug = editor.elements.slug;
      var prefix = slug.value || "copy";
      var index = 2;
      while (products.some(function (item) { return item.slug === slug.value; })) {
        slug.value = prefix + "-" + index++;
      }
    }
    openEditor(editor);
    title.select();
    setStatus(status, "Копия не сохранена. Включите «На витрине» для публикации.");
  }

  function setupEditor(editor, status) {
    var panel = editor.closest(".admin-layout");
    editor.querySelector("[data-copy-record]").onclick = function () { copyRecord(editor, status); };
    editor.querySelector("[data-reload-record]").onclick = function () {
      if (!canReplace(editor)) return;
      runAction(editor, function () { return syncEditor(editor, true); });
    };
    function markDirty() {
      editor.classList.add("is-dirty");
      setStatus(status, "Не сохранено");
    }
    editor.addEventListener("input", function (event) {
      markDirty();
      if (event.target.name === "title") editorTitle.textContent = event.target.value.trim() || "Новый товар";
      if (event.target.name === "keyTitle") steamEditorTitle.textContent = event.target.value.trim() || "Новый ключ";
    });
    editor.addEventListener("click", function (event) {
      var button = event.target.closest("button");
      if (!button) return;
      if (button.hasAttribute("data-page")) showPage(editor, button.dataset.page);
      if (button.matches(".admin-mini-button, .admin-icon-button")) markDirty();
      if (button.matches(".admin-mini-button")) {
        var section = button.closest(".admin-card, .admin-builder-card");
        var added = section.querySelector(":scope > .admin-stack > :last-child");
        if (added) added.querySelector("input, textarea").focus();
      }
    });
    // Reveal hidden required fields before native validation tries to focus them.
    editor.addEventListener("invalid", function (event) {
      var page = event.target.closest("[data-editor-page]");
      if (page && editor.querySelector(":invalid") === event.target) showPage(editor, page.dataset.editorPage);
    }, true);
    editor.querySelector("[data-back]").addEventListener("click", function () {
      if (!canReplace(editor)) return;
      if (editor.classList.contains("is-dirty")) {
        if (editor === form) fillForm(products.find(function (p) { return p.id === currentProduct.id; }) || createEmptyProduct());
        else fillSteamForm(steamKeys.find(function (k) { return k.id === currentSteamKey.id; }) || createEmptySteamKey());
      }
      setStatus(status, "");
      panel.classList.remove("is-editing");
      var selected = panel.querySelector(".admin-product.is-active") || panel.querySelector("input[type=search]");
      selected.focus({ preventScroll: true });
      selected.scrollIntoView({ block: "nearest" });
    });
  }

  async function runAction(editor, action) {
    var panel = editor.closest(".admin-layout");
    if (panel.inert) return;
    editor.writeEpoch = (editor.writeEpoch || 0) + 1;
    panel.inert = true;
    try {
      await action();
    } catch (error) {
      setStatus(editor.querySelector('[role="status"]'), "Ошибка: " + error.message);
    } finally {
      panel.inert = false;
    }
  }

  function appendListItem(container, item, meta, selected, imagePath, select) {
    var button = createElement("button", "admin-product");
    button.type = "button";
    button.classList.toggle("is-active", selected);
    button.setAttribute("aria-pressed", String(selected));
    var icon = createElement("span", "admin-thumb", item.title.slice(0, 1));
    if (imagePath) {
      var image = document.createElement("img");
      image.alt = "";
      image.loading = "lazy";
      image.addEventListener("error", function () { image.remove(); });
      image.src = imagePath;
      icon.appendChild(image);
    }
    icon.setAttribute("aria-hidden", "true");
    button.appendChild(icon);
    var label = createElement("span", "admin-item");
    button.title = item.title;
    label.appendChild(createElement("strong", null, item.title));
    label.appendChild(createElement("small", null, meta));
    button.appendChild(label);
    if (!item.active) button.appendChild(createElement("small", "admin-hidden", "Скрыт"));
    button.addEventListener("click", select);
    container.appendChild(button);
  }

  function createInput(label, value, placeholder, datasetName) {
    var wrapper = createElement("label");
    var caption = createElement("span", null, label);
    var input = document.createElement("input");
    input.value = value == null ? "" : value;
    input.placeholder = placeholder || "";
    if (datasetName) input.dataset[datasetName] = "";
    wrapper.appendChild(caption);
    wrapper.appendChild(input);
    return wrapper;
  }

  function createTextarea(label, value, placeholder, datasetName) {
    var wrapper = createElement("label");
    var caption = createElement("span", null, label);
    var input = document.createElement("textarea");
    input.rows = 3;
    input.value = value == null ? "" : value;
    input.placeholder = placeholder || "";
    if (datasetName) input.dataset[datasetName] = "";
    wrapper.appendChild(caption);
    wrapper.appendChild(input);
    return wrapper;
  }

  function createRemoveButton(label) {
    var button = createElement("button", "admin-icon-button", label || "Удалить");
    button.type = "button";
    if (label === "×") button.setAttribute("aria-label", "Удалить строку");
    button.addEventListener("click", function () {
      var card = button.closest("[data-builder-card]");
      if (card) card.remove();
      updatePreview();
    });
    return button;
  }

  function appendBenefit(benefit) {
    var item = createElement("article", "admin-builder-row");
    item.dataset.builderCard = "";
    item.dataset.benefitItem = "";
    item.appendChild(createInput("Иконка", benefit && benefit.icon, "✓", "benefitIcon"));
    item.appendChild(createInput("Текст", typeof benefit === "string" ? benefit : benefit && benefit.label, "Официальное оформление", "benefitLabel"));
    item.appendChild(createRemoveButton("×"));
    benefitsList.appendChild(item);
  }

  function appendDetail(text) {
    var item = createElement("article", "admin-builder-row admin-builder-row--wide");
    item.dataset.builderCard = "";
    item.dataset.detailItem = "";
    item.appendChild(createTextarea("Пункт", text, "Опишите шаг, гарантию или условие", "detailText"));
    item.appendChild(createRemoveButton("×"));
    detailsList.appendChild(item);
  }

  async function resizePhoto(file) {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 10 * 1024 * 1024) {
      throw new Error("Выберите PNG, JPG или WebP до 10 МБ.");
    }
    var bitmap = await createImageBitmap(file);
    var canvas = document.createElement("canvas");
    try {
      var scale = Math.min(1, 640 / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    } finally {
      bitmap.close();
    }
    var blob = await new Promise(function (done) { canvas.toBlob(done, "image/webp", .9); });
    if (!blob || blob.size > 2097152) throw new Error("Не удалось сжать фото.");
    return blob;
  }

  var uploadedPhotos = new WeakMap();

  function appendPhoto(item, initial) {
    var box = createElement("div", "price-photo");
    var preview = createElement("img");
    preview.loading = "lazy";
    preview.alt = "Фото варианта";
    var label = createInput("Фото варианта", initial, "https://… или assets/…", "priceImage");
    var input = label.querySelector("input");
    var file = createElement("input");
    file.type = "file";
    file.accept = "image/png,image/jpeg,image/webp";
    file.hidden = true;
    var upload = createElement("button", null, "Загрузить фото");
    var reset = createElement("button", null, "Убрать");
    var hint = createElement("small");
    hint.setAttribute("role", "status");
    upload.type = reset.type = "button";
    box.append(preview, label, file, upload, copyButton("Медиатека", function () {
      workspace.pick(input);
    }), reset, hint);
    item.appendChild(box);

    function show(url) {
      preview.hidden = !url;
      reset.hidden = !url && !input.value;
      hint.textContent = "";
      if (url) preview.src = url;
      else preview.removeAttribute("src");
    }
    function onBrokenLink() {
      preview.hidden = true;
      hint.textContent = "Фото не открывается. Проверьте ссылку.";
    }
    preview.onerror = onBrokenLink;
    function update() {
      var url = window.VSTORE_OPTIONS.photoUrl(input.value);
      input.setCustomValidity(input.value.trim() && !url ? "Укажите HTTPS-ссылку или путь assets/…" : "");
      show(url);
    }
    input.oninput = function () {
      file.value = "";
      update();
    };
    update();
    upload.onclick = function () { file.click(); };
    reset.onclick = function () {
      file.value = input.value = "";
      input.dispatchEvent(new Event("input", { bubbles: true }));
    };
    file.onchange = function () {
      var selected = file.files[0];
      if (!selected) return;
      var url = URL.createObjectURL(selected);
      preview.onload = preview.onerror = function (event) {
        URL.revokeObjectURL(url);
        if (event.type === "error") hint.textContent = "Не удалось открыть фото. Выберите другой файл.";
        preview.hidden = event.type === "error";
        preview.onload = null;
        preview.onerror = onBrokenLink;
      };
      input.value = "";
      input.setCustomValidity("");
      show(url);
      hint.textContent = "Файл загрузится при сохранении товара.";
    };
    item.copyPhoto = function (source) {
      var original = source.querySelector("input[type=file]");
      if (original.files.length) {
        // Give the copy its own FileList so clearing either input leaves the other intact.
        var transfer = new DataTransfer();
        transfer.items.add(original.files[0]);
        file.files = transfer.files;
        file.dispatchEvent(new Event("change", { bubbles: true }));
        file.dispatchEvent(new Event("input", { bubbles: true }));
      } else {
        input.value = source.querySelector("[data-price-image]").value;
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
    };
    item.uploadPhoto = async function () {
      var selected = file.files[0];
      if (!selected) return;
      if (uploadedPhotos.has(selected)) {
        input.value = uploadedPhotos.get(selected);
        file.value = "";
        update();
        return;
      }
      var blob;
      try {
        blob = await resizePhoto(file.files[0]);
      } catch (error) {
        showPage(form, "prices");
        hint.textContent = error instanceof DOMException ? "Не удалось открыть фото. Выберите другой файл." : error.message;
        box.scrollIntoView({ block: "center" });
        throw new Error(hint.textContent);
      }
      var bucket = client.storage.from("variant-photos");
      var path = crypto.randomUUID() + (blob.type === "image/webp" ? ".webp" : ".png");
      var result = await bucket.upload(path, blob, { contentType: blob.type });
      if (result.error) throw new Error("Фото не загружено. Проверьте хранилище variant-photos и права доступа.");
      input.value = bucket.getPublicUrl(path).data.publicUrl;
      uploadedPhotos.set(selected, input.value);
      file.value = "";
      update();
    };
  }

  function copyButton(text, action) {
    var button = createElement("button", "copy-action", text);
    button.type = "button";
    button.onclick = action;
    return button;
  }

  function duplicateRow(item, copy) {
    item.after(copy);
    var fields = "input:not([type=file]):not([data-price-image]), textarea";
    var originals = item.querySelectorAll(fields);
    copy.querySelectorAll(fields).forEach(function (field, i) {
      field.value = originals[i].value;
    });
    if (copy.copyPhoto) copy.copyPhoto(item);
    var name = copy.querySelector(fields);
    name.dispatchEvent(new Event("input", { bubbles: true }));
    name.select();
    copy.scrollIntoView({ block: "center" });
  }

  function appendPriceRow(container, row) {
    var details = row && row[2];
    var detailsValue = "";

    if (typeof details === "string") {
      detailsValue = details;
    } else if (Array.isArray(details)) {
      detailsValue = details.join("\n");
    } else if (details && typeof details === "object") {
      detailsValue = [
        details.summary,
        details.need ? "Нужно: " + details.need : "",
        details.guarantee ? "Гарантия: " + details.guarantee : "",
        asArray(details.bullets).length ? "Плюсы: " + asArray(details.bullets).join(", ") : ""
      ].filter(Boolean).join("\n");
    }

    var item = createElement("article", "admin-price-row");
    item.dataset.builderCard = "";
    item.dataset.priceRow = "";
    item.originalDetails = details;
    item.initialDescription = detailsValue;
    item.appendChild(createInput("Позиция", row && row[0], "1000 UC", "priceName"));
    item.appendChild(createInput("Цена", row && row[1], "990 ₽", "priceValue"));
    item.appendChild(createTextarea("Мини-описание", detailsValue, "Что получит покупатель", "priceDetails"));
    item.appendChild(createRemoveButton("×"));
    appendPhoto(item, row && row[3]);
    var actions = createElement("div", "row-copies");
    actions.appendChild(copyButton("Дублировать позицию", function () {
      duplicateRow(item, appendPriceRow(container, ["", "", item.originalDetails]));
    }));
    var repeat = copyButton("Фото из строки выше", function () {
      var previous = item.previousElementSibling;
      if (!previous) return;
      if (!previous.querySelector("input[type=file]").files.length &&
          !previous.querySelector("[data-price-image]").value.trim()) {
        setStatus(saveStatus, "В строке выше нет фото.");
        return;
      }
      item.copyPhoto(previous);
    });
    repeat.dataset.repeatPhoto = "";
    actions.appendChild(repeat);
    workspace.moveControls(item, actions);
    item.appendChild(actions);
    container.appendChild(item);
    return item;
  }

  function foldable(card, field, fallback) {
    var toggle = copyButton("", function () { card.fold(!card.classList.contains("folded")); });
    toggle.classList.add("fold-toggle");
    card.fold = function (closed) {
      card.classList.toggle("folded", closed);
      toggle.setAttribute("aria-expanded", String(!closed));
      toggle.textContent = closed ? "▸ " + (card.querySelector(field).value.trim() || fallback) +
        " · позиций " + card.querySelectorAll("[data-price-row]").length : "▾ Свернуть";
    };
    card.prepend(toggle);
    card.fold(false);
  }

  function addEdition(target) {
    var card = appendPriceGroup({edition:true, title:"", rows:[["",""]]},target);
    var input = card.querySelector("[data-group-title]");
    input.dispatchEvent(new Event("input",{bubbles:true}));
    input.focus();
  }

  function appendPriceGroup(group, parent) {
    var target = parent || pricesList;
    var card = createElement("section", "admin-builder-card");
    var head = createElement("div", "admin-builder-card__head");
    var titleLabel = createInput(group?.edition ? "Название издания" : "Название группы", group && group.title, group?.edition ? "Например, Essential" : "Основные позиции", "groupTitle");
    var addRow = createElement("button", "admin-mini-button", "Добавить строку");
    var rows = createElement("div", "admin-stack");

    card.dataset.builderCard = "";
    card.dataset.priceGroup = "";
    if (group?.edition) card.dataset.edition = "";
    rows.dataset.priceRows = "";
    addRow.type = "button";
    addRow.addEventListener("click", function () {
      appendPriceRow(rows, ["", ""]);
    });

    var recipientLabel = createElement("label");
    recipientLabel.appendChild(createElement("span", null, "Данные получателя при заказе"));
    var preset = document.createElement("select");
    preset.dataset.recipient = "";
    Object.entries(window.VSTORE_OPTIONS.presets).forEach(function (entry) {
      preset.add(new Option(entry[1], entry[0]));
    });
    preset.value = group && group.recipient || "auto";
    recipientLabel.appendChild(preset);
    head.appendChild(titleLabel);
    head.appendChild(addRow);
    head.appendChild(createRemoveButton("Удалить группу"));
    card.appendChild(head);
    card.appendChild(recipientLabel);
    card.appendChild(rows);
    var tools = createElement("div", "group-tools");
    tools.appendChild(copyButton("Дублировать группу", function () {
      var clone = appendPriceGroup({ edition:group?.edition, title: titleLabel.querySelector("input").value + " (копия)", recipient: preset.value }, target);
      card.after(clone);
      var dest = clone.querySelector("[data-price-rows]");
      dest.replaceChildren();
      Array.from(rows.children).forEach(function (src) {
        var next = appendPriceRow(dest, ["", "", src.originalDetails]);
        ["price-name", "price-value", "price-details"].forEach(function (key) {
          var field = "[data-" + key + "]";
          next.querySelector(field).value = src.querySelector(field).value;
        });
        next.copyPhoto(src);
      });
      var name = clone.querySelector("[data-group-title]");
      name.dispatchEvent(new Event("input", { bubbles: true }));
      name.select();
    }));
    workspace.moveControls(card, tools);
    head.after(tools);
    asArray(group && group.rows).forEach(function (row) { appendPriceRow(rows, row); });
    if (!asArray(group && group.rows).length) appendPriceRow(rows, ["", ""]);
    foldable(card, "[data-group-title]", group?.edition ? "Издание" : "Группа");
    target.appendChild(card);
    return card;
  }

  function visibilityButton(card, name, hidden) {
    var toggle = copyButton("", function () {
      draw(!card.hasAttribute("data-offline"));
      card.querySelector("input").dispatchEvent(new Event("input", { bubbles: true }));
    });
    function draw(off) {
      card.toggleAttribute("data-offline", off);
      toggle.textContent = (off ? "Показать " : "Скрыть ") + name;
      toggle.title = off ? "Скрыто с витрины" : "На витрине";
    }
    draw(Boolean(hidden));
    return toggle;
  }

  function appendRegion(region) {
    var card = createElement("section", "admin-builder-card admin-region-card");
    var head = createElement("div", "admin-region-grid");
    var groups = createElement("div", "admin-stack");
    var tools = createElement("div", "admin-builder-tools");
    var addGroup = createElement("button", "admin-mini-button", "Добавить группу прайса");

    card.dataset.builderCard = "";
    card.dataset.region = "";
    groups.dataset.regionPriceGroups = "";
    addGroup.type = "button";
    addGroup.addEventListener("click", function () {
      appendPriceGroup({ title: "Прайс", rows: [["", ""]] }, groups);
    });

    head.appendChild(createInput("Код", region && region.code, "TR", "regionCode"));
    head.appendChild(createInput("Название", region && region.name, "Турция", "regionName"));
    head.appendChild(createInput("Валюта", region && region.currency, "TRY", "regionCurrency"));
    tools.appendChild(addGroup);
    tools.appendChild(copyButton("+ Издание", function () { addEdition(groups); }));
    workspace.moveControls(card, tools);
    tools.appendChild(visibilityButton(card, "регион", region?.hidden));
    tools.appendChild(createRemoveButton("Удалить регион"));
    card.appendChild(head);
    card.appendChild(tools);
    card.appendChild(groups);
    asArray(region && region.prices).forEach(function (group) { appendPriceGroup(group, groups); });
    if (!asArray(region && region.prices).length) {
      appendPriceGroup({ title: "Прайс", rows: [["", ""]] }, groups);
    }
    foldable(card, "[data-region-name]", "Регион");
    regionsList.appendChild(card);
  }

  function appendSteamEdition(edition) {
    if (!steamEditionsList) return;

    var item = createElement("article", "admin-price-row admin-steam-edition-row");
    item.dataset.builderCard = "";
    item.dataset.steamEdition = "";
    item.appendChild(createInput("Издание", edition && edition.name, "Standard Edition", "steamEditionName"));
    item.appendChild(createInput("Регион", edition && edition.region, "Global", "steamEditionRegion"));
    item.appendChild(createInput("Цена на витрине", edition && edition.priceLabel, "от 1490 ₽", "steamEditionPriceLabel"));
    item.appendChild(createInput("В корзине, ₽", edition && edition.priceValue, "1490", "steamEditionPriceValue"));
    item.querySelector("[data-steam-edition-price-value]").type = "number";
    item.appendChild(createTextarea("Пометка", edition && edition.note, "Например, включает все дополнения", "steamEditionNote"));
    item.appendChild(createRemoveButton("×"));
    item.appendChild(copyButton("Дублировать издание", function () {
      duplicateRow(item, appendSteamEdition({hidden:item.hasAttribute("data-offline")}));
    }));
    var moves = createElement("div", "row-copies");
    moves.appendChild(visibilityButton(item, "издание", edition?.hidden));
    workspace.moveControls(item, moves);
    item.appendChild(moves);
    steamEditionsList.appendChild(item);
    return item;
  }

  function readBenefits() {
    return Array.prototype.slice.call(benefitsList.querySelectorAll("[data-benefit-item]"))
      .map(function (item) {
        return {
          icon: item.querySelector("[data-benefit-icon]").value.trim() || "✓",
          label: item.querySelector("[data-benefit-label]").value.trim()
        };
      })
      .filter(function (item) { return item.label; });
  }

  function readDetails() {
    return Array.prototype.slice.call(detailsList.querySelectorAll("[data-detail-item]"))
      .map(function (item) { return item.querySelector("[data-detail-text]").value.trim(); })
      .filter(Boolean);
  }

  function readPriceGroups(container) {
    return Array.prototype.slice.call(container.querySelectorAll(":scope > [data-price-group]"))
      .map(function (group) {
        var title = group.querySelector("[data-group-title]").value.trim() || "Прайс";
        var rows = Array.prototype.slice.call(group.querySelectorAll(":scope [data-price-row]"))
          .map(function (row) {
            var priceRow = [
              row.querySelector("[data-price-name]").value.trim(),
              row.querySelector("[data-price-value]").value.trim()
            ];
            var details = row.querySelector("[data-price-details]").value.trim();
            if (row.originalDetails && details === row.initialDescription.trim()) {
              priceRow.push(row.originalDetails);
            } else if (details) {
              priceRow.push({ summary: details });
            }
            var photo = window.VSTORE_OPTIONS.photoUrl(row.querySelector("[data-price-image]").value);
            if (photo) {
              if (priceRow.length === 2) priceRow.push(null);
              priceRow.push(photo);
            }
            return priceRow;
          })
          .filter(function (row) { return row[0] || row[1]; });
        var recipient = group.querySelector("[data-recipient]").value;
        var result = {title:title, rows:rows};
        if (recipient && recipient !== "auto") result.recipient = recipient;
        if (group.hasAttribute("data-edition")) result.edition = true;
        return result;
      })
      .filter(function (group) { return group.rows.length; });
  }

  function readRegions() {
    return Array.prototype.slice.call(regionsList.querySelectorAll(":scope > [data-region]"))
      .map(function (region) {
        return {
          ...(region.hasAttribute("data-offline") ? {hidden:true} : {}),
          code: region.querySelector("[data-region-code]").value.trim(),
          name: region.querySelector("[data-region-name]").value.trim(),
          currency: region.querySelector("[data-region-currency]").value.trim(),
          prices: readPriceGroups(region.querySelector("[data-region-price-groups]"))
        };
      })
      .filter(function (region) {
        return region.code || region.name || region.prices.length;
      });
  }

  function readSteamEditions() {
    if (!steamEditionsList) return [];

    return Array.prototype.slice.call(steamEditionsList.querySelectorAll("[data-steam-edition]"))
      .map(function (item) {
        return {
          ...(item.hasAttribute("data-offline") ? {hidden:true} : {}),
          name: item.querySelector("[data-steam-edition-name]").value.trim(),
          region: item.querySelector("[data-steam-edition-region]").value.trim() || "Global",
          priceLabel: item.querySelector("[data-steam-edition-price-label]").value.trim(),
          priceValue: Number(item.querySelector("[data-steam-edition-price-value]").value) || 0,
          note: item.querySelector("[data-steam-edition-note]").value.trim()
        };
      })
      .filter(function (edition) {
        return edition.name || edition.region || edition.priceLabel || edition.priceValue || edition.note;
      });
  }

  function renderList() {
    if (!list) return;
    list.replaceChildren();
    var query = productSearch.value.trim().toLowerCase();
    var visible = products.filter(function (product) {
      return [product.title, product.slug, product.category, product.aliases, product.items]
        .join(" ").toLowerCase().includes(query);
    });
    count.textContent = query ? visible.length + "/" + products.length : String(products.length);
    if (!visible.length) {
      list.appendChild(createElement("p", "admin-empty", query ? "Ничего не найдено" : "Добавьте первый товар"));
    }
    visible.forEach(function (product) {
      var selected = currentProduct && currentProduct.id === product.id;
      var meta = [product.category, product.priceFrom].filter(Boolean).join(" · ");
      appendListItem(list, product, meta, selected, product.image, function () {
        if (!selected && !canReplace(form)) return;
        if (!selected) fillForm(product);
        openEditor(form);
      });
    });
  }

  function updateSteamPlatformTabs() {
    if (!steamPlatformTabs.length) return;

    steamPlatformTabs.forEach(function (button) {
      var platform = button.dataset.keyPlatform || "all";
      var platformCount = platform === "all"
        ? steamKeys.length
        : steamKeys.filter(function (item) { return (item.platform || "steam") === platform; }).length;
      var countNode = button.querySelector("[data-key-platform-count]");

      button.classList.toggle("is-active", platform === activeSteamPlatform);
      if (countNode) countNode.textContent = String(platformCount);
    });
  }

  function renderSteamList() {
    if (!steamList) return;
    steamList.replaceChildren();
    var query = steamSearchInput ? steamSearchInput.value.trim().toLowerCase() : "";

    var platformKeys = steamKeys.filter(function (item) {
      return activeSteamPlatform === "all" || (item.platform || "steam") === activeSteamPlatform;
    });

    var visibleKeys = platformKeys.filter(function (item) {
      if (!query) return true;
      return [
        item.title,
        getKeyPlatformLabel(item.platform),
        item.region,
        item.priceLabel,
        asArray(item.tags).join(" "),
        asArray(item.aliases).join(" "),
        normalizeSteamEditions(item).map(function (edition) {
          return [edition.name, edition.region, edition.priceLabel, edition.note].join(" ");
        }).join(" ")
      ].join(" ").toLowerCase().indexOf(query) !== -1;
    });

    updateSteamPlatformTabs();

    if (steamCount) {
      steamCount.textContent = query
        ? String(visibleKeys.length) + "/" + platformKeys.length
        : String(platformKeys.length);
    }

    if (!visibleKeys.length) {
      var emptyText = platformKeys.length
        ? "Ничего не найдено. Попробуй другое название, регион или тег."
        : "В этой платформе пока нет ключей. Нажми «Новый ключ» и добавь первую позицию.";
      steamList.appendChild(createElement("p", "admin-empty", emptyText));
      return;
    }

    visibleKeys.forEach(function (item) {
      var selected = currentSteamKey && currentSteamKey.id === item.id;
      var meta = [getKeyPlatformLabel(item.platform), item.region, item.priceLabel].filter(Boolean).join(" · ");
      var cover = item.cover && !item.cover.includes("/") ? "assets/catalog/steam-keys/" + item.cover : item.cover;
      appendListItem(steamList, item, meta, selected, cover, function () {
        if (!selected && !canReplace(steamForm)) return;
        if (!selected) fillSteamForm(item);
        openEditor(steamForm);
      });
    });
  }

  function clearBuilderLists() {
    benefitsList.replaceChildren();
    detailsList.replaceChildren();
    pricesList.replaceChildren();
    regionsList.replaceChildren();
  }

  function fillForm(product, keepPage) {
    resetEditor(form, product, keepPage);
    currentProduct = product;
    slugTouched = Boolean(product.id);
    if (editorTitle) editorTitle.textContent = product.title || "Новый товар";

    form.elements.slug.value = product.slug || "";
    form.elements.title.value = product.title || "";
    form.elements.category.value = product.category || "";
    form.elements.priceFrom.value = product.priceFrom || "";
    form.elements.image.value = product.image || "";
    form.elements.featuredImage.value = product.featuredImage || "";
    form.elements.featuredMobileImage.value = product.featuredMobileImage || "";
    form.elements.featuredTitle.value = product.featuredTitle || "";
    form.elements.filters.value = fromList(product.filters);
    form.elements.items.value = fromList(product.items);
    form.elements.aliases.value = fromList(product.aliases);
    form.elements.sortOrder.value = product.sortOrder ?? 100;
    form.elements.description.value = product.description || "";
    form.elements.accent.value = product.accent || "#8b5cf6";
    form.elements.accentRgb.value = product.accentRgb || "139, 92, 246";
    form.elements.watermark.value = product.watermark || "";
    form.elements.guarantee.value = product.guarantee || "";
    form.elements.active.checked = product.active !== false;

    clearBuilderLists();
    asArray(product.benefits).forEach(appendBenefit);
    if (!asArray(product.benefits).length) appendBenefit({ icon: "✓", label: "" });
    asArray(product.details).forEach(appendDetail);
    if (!asArray(product.details).length) appendDetail("");
    asArray(product.prices).forEach(function (group) { appendPriceGroup(group, pricesList); });
    if (!asArray(product.prices).length) appendPriceGroup({ title: "Основные позиции", rows: [["", ""]] }, pricesList);
    asArray(product.regions).forEach(appendRegion);

    renderList();
    workspace.presence();
    updatePreview();
  }

  function fillSteamForm(item, keepPage) {
    if (!steamForm) return;
    resetEditor(steamForm, item, keepPage);
    currentSteamKey = item;
    if (steamEditorTitle) steamEditorTitle.textContent = item.title || "Новый ключ";

    if (steamForm.elements.keyPlatform) steamForm.elements.keyPlatform.value = item.platform || "steam";
    steamForm.elements.keyTitle.value = item.title || "";
    steamForm.elements.keyRegion.value = item.region || "";
    steamForm.elements.keyPriceLabel.value = item.priceLabel || "";
    steamForm.elements.keyPriceValue.value = item.priceValue || "";
    steamForm.elements.keyTags.value = fromList(item.tags);
    steamForm.elements.keyAliases.value = fromList(item.aliases);
    steamForm.elements.keyCover.value = item.cover || "";
    steamForm.elements.keySortOrder.value = item.sortOrder ?? 100;
    steamForm.elements.keyActive.checked = item.active !== false;
    if (steamEditionsList) {
      steamEditionsList.replaceChildren();
      normalizeSteamEditions(item).forEach(appendSteamEdition);
    }

    renderSteamList();
    workspace.presence();
  }

  function readSteamForm() {
    return {
      id: currentSteamKey ? currentSteamKey.id : null,
      platform: steamForm.elements.keyPlatform ? steamForm.elements.keyPlatform.value : "steam",
      title: steamForm.elements.keyTitle.value.trim(),
      region: steamForm.elements.keyRegion.value.trim() || "Global",
      priceLabel: steamForm.elements.keyPriceLabel.value.trim(),
      priceValue: Number(steamForm.elements.keyPriceValue.value) || 0,
      tags: toList(steamForm.elements.keyTags.value),
      aliases: toList(steamForm.elements.keyAliases.value),
      cover: steamForm.elements.keyCover.value.trim(),
      editions: readSteamEditions(),
      sortOrder: Number(steamForm.elements.keySortOrder.value || 100),
      active: steamForm.elements.keyActive.checked
    };
  }

  function readForm() {
    return {
      id: currentProduct ? currentProduct.id : null,
      slug: form.elements.slug.value.trim(),
      title: form.elements.title.value.trim(),
      category: form.elements.category.value.trim(),
      priceFrom: form.elements.priceFrom.value.trim(),
      image: form.elements.image.value.trim(),
      featuredImage: form.elements.featuredImage.value.trim(),
      featuredMobileImage: form.elements.featuredMobileImage.value.trim(),
      featuredTitle: form.elements.featuredTitle.value.trim(),
      filters: toList(form.elements.filters.value),
      items: toList(form.elements.items.value),
      aliases: toList(form.elements.aliases.value),
      sortOrder: Number(form.elements.sortOrder.value || 100),
      description: form.elements.description.value.trim(),
      accent: form.elements.accent.value.trim() || "#8b5cf6",
      accentRgb: form.elements.accentRgb.value.trim() || "139, 92, 246",
      watermark: form.elements.watermark.value.trim(),
      guarantee: form.elements.guarantee.value.trim(),
      active: form.elements.active.checked,
      benefits: readBenefits(),
      details: readDetails(),
      prices: readPriceGroups(pricesList),
      regions: readRegions()
    };
  }

  function updatePreview() {
    if (!form) return;
    var image = document.querySelector("[data-preview-image]");
    var title = document.querySelector("[data-preview-title]");
    var category = document.querySelector("[data-preview-category]");
    var description = document.querySelector("[data-preview-description]");
    var price = document.querySelector("[data-preview-price]");
    var tags = document.querySelector("[data-preview-tags]");
    var imagePath = form.elements.image.value.trim() || "favicon.svg";

    if (image && image.getAttribute("src") !== imagePath) image.src = imagePath;
    if (title) title.textContent = form.elements.title.value.trim() || "Товар";
    if (category) category.textContent = form.elements.category.value.trim() || "Категория";
    if (description) description.textContent = form.elements.description.value.trim() || "Описание товара появится здесь.";
    if (price) price.textContent = form.elements.priceFrom.value.trim() || "по запросу";
    if (tags) {
      tags.replaceChildren();
      toList(form.elements.items.value).slice(0, 4).forEach(function (item) {
        tags.appendChild(createElement("span", null, item));
      });
    }
  }

  // Only accept a write if the version we opened is still current in Postgres.
  function versioned(query, record) {
    if (!record.updatedAt) throw new Error("Нет версии записи. Обновите список перед изменением.");
    return query.eq("id", record.id).eq("updated_at", record.updatedAt);
  }

  function conflict(editor) {
    editor.querySelector("[data-conflict]").hidden = false;
    editor.querySelector("[type=submit]").disabled = true;
    editor.querySelector(".admin-delete").disabled = true;
  }

  async function writeRecord(table, record, row, editor) {
    var source = client.from(table);
    var query = record && record.id
      ? versioned(row ? source.update(row) : source.delete(), record)
      : source.insert(row);
    var result = await query.select(row ? "*" : "id").maybeSingle();
    if (!result.error && !result.data) {
      conflict(editor);
      throw new Error("Запись изменилась или удалена. Ваши правки не отправлены.");
    }
    return result;
  }

  var syncing = new Set();
  async function syncEditor(editor, force) {
    var keys = editor === steamForm;
    var table = keys ? "steam_keys" : "products";
    var panel = keys ? steamPanel : productsPanel;
    var status = keys ? steamStatus : saveStatus;
    var snapshot = keys ? steamKeys : products;
    var active = keys ? currentSteamKey : currentProduct;
    if (!force && (!active || panel.hidden || panel.inert || syncing.has(editor))) return;
    var epoch = editor.writeEpoch;
    function expired() { return !force && (panel.inert || editor.writeEpoch !== epoch); }
    if (!force) syncing.add(editor);
    try {
      if (!force) {
        var versions = await client.from(table).select("id,updated_at");
        if (expired()) return;
        if (versions.error) throw versions.error;
        var known = new Map(snapshot.map(function (item) { return [item.id, item.updatedAt]; }));
        if (known.size === versions.data.length && versions.data.every(function (row) {
          return known.get(row.id) === row.updated_at;
        })) return;
      }
      var result = await client.from(table).select("*");
      if (expired()) return;
      if (result.error) throw result.error;
      var records = result.data.map(keys ? rowToSteamKey : rowToProduct).sort(sortRecords);
      if (keys) steamKeys = records;
      else products = records;
      (keys ? renderSteamList : renderList)();
      // The selection or draft may have changed during the network request.
      active = keys ? currentSteamKey : currentProduct;
      if (!active || !active.id) {
        if (!editor.classList.contains("is-dirty") && !panel.classList.contains("is-editing") && records.length) {
          (keys ? fillSteamForm : fillForm)(records[0]);
        }
        return;
      }
      var latest = records.find(function (item) { return item.id === active.id; });
      if (!force && latest && latest.updatedAt === active.updatedAt) return;
      if (!force && editor.classList.contains("is-dirty")) {
        conflict(editor);
        return;
      }
      if (!latest) {
        latest = records.find(function (item) {
          return !keys || activeSteamPlatform === "all" || item.platform === activeSteamPlatform;
        }) || (keys ? createEmptySteamKey(getNewSteamKeyPlatform()) : createEmptyProduct());
      }
      (keys ? fillSteamForm : fillForm)(latest, latest.id === active.id);
      setStatus(status, latest.id === active.id ? "Обновлено из базы" : "Предыдущая запись удалена");
    } catch (error) {
      if (!expired()) setStatus(status, "Не удалось обновить данные. Проверьте соединение.");
    } finally {
      if (!force) syncing.delete(editor);
    }
  }

  function syncVisible() {
    if (document.hidden || adminView.hidden) return;
    if (!productsPanel.hidden) syncEditor(form);
    if (!steamPanel.hidden) syncEditor(steamForm);
  }

  async function loadProducts() {
    setStatus(saveStatus, "Загружаю товары...");
    var result = await client
      .from("products")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("title", { ascending: true });

    if (result.error) {
      setStatus(saveStatus, "Ошибка: " + result.error.message);
      return;
    }

    products = (result.data || []).map(rowToProduct);
    renderList();
    if (products.length) fillForm(products[0]);
    else fillForm(createEmptyProduct());
    setStatus(saveStatus, products.length ? "" : "База пустая. Можно импортировать текущий каталог.");
  }

  function sortRecords(a, b) {
    return (a.platform || "").localeCompare(b.platform || "") ||
      a.sortOrder - b.sortOrder || a.title.localeCompare(b.title, "ru");
  }

  async function saveProduct() {
    setStatus(saveStatus, "Сохраняю...");

    try {
      if (!form.elements.slug.value.trim() || !form.elements.title.value.trim()) throw new Error("Укажите название и адрес товара.");

      for (const edition of form.querySelectorAll("[data-edition]")) {
        var title = edition.querySelector("[data-group-title]").value.trim();
        var parent = edition.parentElement;
        var duplicate = Array.from(parent.children).some(other => other !== edition && other.hasAttribute("data-edition") &&
          other.querySelector("[data-group-title]").value.trim().toLowerCase() === title.toLowerCase());
        if (!title || duplicate || !Array.from(edition.querySelectorAll("[data-price-name]")).some(input => input.value.trim())) {
          showPage(form,"prices");
          edition.closest("[data-region]")?.fold(false);
          edition.fold(false);
          edition.scrollIntoView({block:"center"});
          throw new Error("Укажите уникальное название издания и хотя бы одну позицию.");
        }
      }
      var variants = form.querySelectorAll("[data-price-row]");
      for (var variant of variants) {
        if ((variant.querySelector("[data-price-image]").value.trim() || variant.querySelector("input[type=file]").files.length) &&
            !variant.querySelector("[data-price-name]").value.trim()) {
          showPage(form, "prices");
          throw new Error("Укажите название позиции с фото.");
        }
      }
      for (var entry of variants) await entry.uploadPhoto();
      var row = productToRow(readForm());
      var result = await writeRecord("products", currentProduct, row, form);

      if (result.error) throw result.error;
      var saved = rowToProduct(result.data);
      products = products.filter(function (entry) { return entry.id !== saved.id; }).concat(saved).sort(sortRecords);
      fillForm(saved, true);
      setStatus(saveStatus, "Сохранено");
    } catch (error) {
      setStatus(saveStatus, "Ошибка: " + error.message);
    }
  }

  async function deleteProduct() {
    if (!currentProduct || !currentProduct.id) return;
    if (!window.confirm("Удалить товар " + currentProduct.title + "?")) return;

    setStatus(saveStatus, "Удаляю...");
    var result = await writeRecord("products", currentProduct, null, form);
    if (result.error) {
      setStatus(saveStatus, "Ошибка: " + result.error.message);
      return;
    }

    currentProduct = null;
    productsPanel.classList.remove("is-editing");
    await loadProducts();
  }

  async function importStaticProducts() {
    var staticProducts = window.VSTORE_PRODUCTS || [];
    if (!staticProducts.length) {
      setStatus(saveStatus, "Статичный каталог не найден.");
      return;
    }

    setStatus(saveStatus, "Импортирую " + staticProducts.length + " товаров...");
    var rows = staticProducts.map(function (product, index) {
      var row = productToRow(product);
      row.sort_order = index + 1;
      return row;
    });
    var result = await client
      .from("products")
      .upsert(rows, { ignoreDuplicates: true, onConflict: "slug" })
      .select("id");

    if (result.error) {
      setStatus(saveStatus, "Ошибка импорта: " + result.error.message);
      return;
    }

    setStatus(saveStatus, "Каталог импортирован");
    await loadProducts();
  }

  async function loadSteamKeys() {
    if (!steamList) return;
    setStatus(steamStatus, "Загружаю ключи...");

    try {
      var result = await client
        .from("steam_keys")
        .select("*")
        .order("platform", { ascending: true })
        .order("sort_order", { ascending: true })
        .order("title", { ascending: true });

      if (result.error && isMissingPlatformError(result.error)) {
        steamKeysPlatformSupported = false;
        result = await client
          .from("steam_keys")
          .select("*")
          .order("sort_order", { ascending: true })
          .order("title", { ascending: true });
      } else {
        steamKeysPlatformSupported = true;
      }

      if (result.error) throw result.error;
      steamKeys = (result.data || []).map(rowToSteamKey);
      renderSteamList();
      var firstVisibleKey = steamKeys.find(function (item) {
        return activeSteamPlatform === "all" || (item.platform || "steam") === activeSteamPlatform;
      });
      if (firstVisibleKey) fillSteamForm(firstVisibleKey);
      else fillSteamForm(createEmptySteamKey(getNewSteamKeyPlatform()));
      if (!steamKeysPlatformSupported) {
        setStatus(steamStatus, "Ключи загружены в старом режиме. " + getPlatformMigrationHint());
      } else {
        setStatus(steamStatus, steamKeys.length ? "" : "Таблица пустая. Можно импортировать текущие ключи.");
      }
    } catch (error) {
      steamKeys = [];
      renderSteamList();
      setStatus(steamStatus, "Ошибка ключей: " + error.message + ". Проверь таблицу steam_keys в Supabase.");
    }
  }

  async function saveSteamKey() {
    setStatus(steamStatus, "Сохраняю ключ...");

    try {
      var item = readSteamForm();
      if (!item.title) throw new Error("Нужно название игры.");

      var row = steamKeyToRow(item);
      var result = await writeRecord("steam_keys", currentSteamKey, row, steamForm);

      if (result.error && isMissingPlatformError(result.error)) {
        steamKeysPlatformSupported = false;
        if ((row.platform || "steam") !== "steam") {
          throw new Error(getPlatformMigrationHint() + " Без неё можно сохранять только обычные Steam ключи.");
        }
        var legacyRow = withoutPlatform(row);
        result = await writeRecord("steam_keys", currentSteamKey, legacyRow, steamForm);
      }

      if (result.error) throw result.error;
      var saved = rowToSteamKey(result.data);
      steamKeys = steamKeys.filter(function (entry) { return entry.id !== saved.id; }).concat(saved).sort(sortRecords);
      if (activeSteamPlatform !== "all") activeSteamPlatform = saved.platform;
      fillSteamForm(saved, true);
      setStatus(steamStatus, "Ключ сохранён");
    } catch (error) {
      setStatus(steamStatus, "Ошибка: " + error.message);
    }
  }

  async function deleteSteamKey() {
    if (!currentSteamKey || !currentSteamKey.id) return;
    if (!window.confirm("Удалить ключ " + currentSteamKey.title + "?")) return;

    setStatus(steamStatus, "Удаляю ключ...");
    var result = await writeRecord("steam_keys", currentSteamKey, null, steamForm);
    if (result.error) {
      setStatus(steamStatus, "Ошибка: " + result.error.message);
      return;
    }

    currentSteamKey = null;
    steamPanel.classList.remove("is-editing");
    await loadSteamKeys();
  }

  async function importStaticSteamKeys() {
    setStatus(steamStatus, "Импортирую ключи...");
    var rows = defaultSteamKeys.map(function (item) {
      return steamKeyToRow(item);
    });
    var result = await client
      .from("steam_keys")
      .upsert(rows, { ignoreDuplicates: true, onConflict: "platform,title,region" })
      .select("id");

    if (result.error && isMissingPlatformError(result.error)) {
      steamKeysPlatformSupported = false;
      var legacyRows = rows.map(withoutPlatform);
      result = await client
        .from("steam_keys")
        .upsert(legacyRows, { ignoreDuplicates: true, onConflict: "title,region" })
        .select("id");
    } else {
      steamKeysPlatformSupported = true;
    }

    if (result.error) {
      setStatus(steamStatus, "Ошибка импорта: " + result.error.message);
      return;
    }

    setStatus(
      steamStatus,
      steamKeysPlatformSupported
        ? "Ключи импортированы: Steam, Rockstar, Xbox и PSN/PS5."
        : "Steam ключи импортированы в старом режиме. " + getPlatformMigrationHint()
    );
    await loadSteamKeys();
  }

  var workspace, loadOrders, initialProducts;
  async function ensureProducts() {
    if (!currentProduct && !initialProducts) {
      initialProducts = runAction(form, loadProducts).finally(function () { initialProducts = null; });
    }
    await initialProducts;
    return products;
  }

  function switchAdminTab(tab) {
    var isSteam = tab === "steam";
    var orders = document.querySelector("[data-orders]");
    if (orders) orders.hidden = tab !== "orders";
    if (productsPanel) productsPanel.hidden = tab !== "products";
    if (steamPanel) steamPanel.hidden = !isSteam;
    document.body.dataset.adminMode = tab;
    workspace.show(tab);
    if (tab === "orders") {
      if (!loadOrders) loadOrders = window.VSTORE_ORDERS.historyPanel(orders, client);
      loadOrders();
    }
    if (window.location.hash !== "#" + tab) {
      window.history.replaceState(null, "", "#" + tab);
    }
    document.querySelectorAll("[data-admin-tab]").forEach(function (button) {
      button.classList.toggle("is-active", button.dataset.adminTab === tab);
    });
    if (tab === "products" && !currentProduct) ensureProducts();
    else if (isSteam && !currentSteamKey) runAction(steamForm, loadSteamKeys);
    else syncVisible();
    window.scrollTo(0, 0);
  }

  async function enterAdmin(session) {
    if (!session || !session.user) {
      showLogin();
      return false;
    }

    setStatus(loginStatus, "Проверяю права...");
    var accessResult = await client
      .from("admin_users")
      .select("user_id")
      .eq("user_id", session.user.id)
      .maybeSingle();

    if (accessResult.error) {
      showLogin();
      setStatus(loginStatus, "Не удалось проверить права: " + accessResult.error.message);
      return false;
    }

    if (!accessResult.data) {
      await client.auth.signOut();
      showLogin();
      setStatus(loginStatus, "У этой учетной записи нет прав администратора.");
      return false;
    }

    setStatus(loginStatus, "");
    workspace = window.VSTORE_WORKSPACE({
      client, user: session.user, form, steamForm, switchAdminTab,
      products: ensureProducts, current: editor => editor === form ? currentProduct : currentSteamKey,
      refresh: syncVisible,
      newProduct: async function () {
        await ensureProducts();
        if (!productsPanel.hidden && !productsPanel.inert) newProduct.click();
      }
    });
    showAdmin();
    window.setInterval(syncVisible, 15000);
    window.addEventListener("focus", syncVisible);
    window.addEventListener("online", syncVisible);
    document.addEventListener("visibilitychange", syncVisible);
    var tab = window.location.hash.slice(1);
    switchAdminTab(["products","steam","orders","finance","history","media"].includes(tab) ? tab : "overview");
    return true;
  }

  async function init() {
    var sessionResult = await client.auth.getSession();
    if (sessionResult.error) {
      showLogin();
      setStatus(loginStatus, "Не удалось проверить сессию: " + sessionResult.error.message);
      return;
    }

    if (sessionResult.data && sessionResult.data.session) {
      await enterAdmin(sessionResult.data.session);
      return;
    }

    showLogin();
  }

  if (loginForm) {
    loginForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      var submit = loginForm.querySelector("button");
      if (submit.disabled) return;
      submit.disabled = true;
      setStatus(loginStatus, "Вхожу...");
      var data = new FormData(loginForm);
      loginForm.elements.password.value = "";
      try {
        var result = await client.auth.signInWithPassword({
          email: String(data.get("email") || "").trim(),
          password: String(data.get("password") || "")
        });
        if (result.error) {
          setStatus(loginStatus, "Не удалось войти. Проверьте данные или повторите попытку позже.");
          return;
        }
        await enterAdmin(result.data && result.data.session);
      } catch {
        showLogin();
        setStatus(loginStatus, "Не удалось проверить доступ. Попробуйте позже.");
      } finally {
        submit.disabled = false;
      }
    });
    Array.from(loginForm.elements).forEach(function (field) { field.disabled = false; });
    setStatus(loginStatus, "");
  }

  if (form) {
    setupEditor(form, saveStatus);
    productSearch.addEventListener("input", renderList);
    window.addEventListener("beforeunload", function (event) {
      if (!adminView.hidden && adminView.querySelector(".is-dirty")) {
        event.preventDefault();
        event.returnValue = true;
      }
    });
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      runAction(form, saveProduct);
    });
    form.addEventListener("input", function (event) {
      if (event.target.name === "slug") slugTouched = true;
      if (event.target.name === "title" && !slugTouched) {
        form.elements.slug.value = makeSlug(event.target.value);
      }
      updatePreview();
    });
  }

  if (steamForm) {
    setupEditor(steamForm, steamStatus);
    steamForm.addEventListener("submit", function (event) {
      event.preventDefault();
      runAction(steamForm, saveSteamKey);
    });
  }

  if (steamSearchInput) {
    steamSearchInput.addEventListener("input", renderSteamList);
  }

  steamPlatformTabs.forEach(function (button) {
    button.addEventListener("click", function () {
      if (activeSteamPlatform === button.dataset.keyPlatform || !canReplace(steamForm)) return;
      activeSteamPlatform = button.dataset.keyPlatform || "all";
      steamSearchInput.value = "";

      var firstVisibleKey = steamKeys.find(function (item) {
        return activeSteamPlatform === "all" || (item.platform || "steam") === activeSteamPlatform;
      });

      if (firstVisibleKey) fillSteamForm(firstVisibleKey);
      else fillSteamForm(createEmptySteamKey(getNewSteamKeyPlatform()));
    });
  });

  document.querySelectorAll("[data-admin-tab]").forEach(function (button) {
    button.addEventListener("click", function () {
      switchAdminTab(button.dataset.adminTab || "products");
    });
  });

  var signOut = document.querySelector("[data-sign-out]");
  if (signOut) {
    signOut.addEventListener("click", async function () {
      if (!canReplace(form) || !canReplace(steamForm)) return;
      showLogin();
      try {
        await client.auth.signOut({ scope: "local" });
      } finally {
        // Drop in-memory credentials and editor data even if offline.
        window.location.reload();
      }
    });
  }

  var newProduct = document.querySelector("[data-new-product]");
  if (newProduct) {
    newProduct.addEventListener("click", function () {
      if (!canReplace(form)) return;
      productSearch.value = "";
      fillForm(createEmptyProduct());
      openEditor(form);
      form.elements.title.select();
    });
  }

  var importProducts = document.querySelector("[data-import-products]");
  if (importProducts) importProducts.addEventListener("click", function () {
    if (!canReplace(form) || !window.confirm("Добавить недостающие записи из файлов сайта? Существующие записи останутся без изменений.")) return;
    runAction(form, importStaticProducts);
  });

  var importSteamKeys = document.querySelector("[data-import-steam-keys]");
  if (importSteamKeys) importSteamKeys.addEventListener("click", function () {
    if (!canReplace(steamForm) || !window.confirm("Добавить недостающие записи из файлов сайта? Существующие записи останутся без изменений.")) return;
    runAction(steamForm, importStaticSteamKeys);
  });

  var deleteButton = document.querySelector("[data-delete-product]");
  if (deleteButton) deleteButton.addEventListener("click", function () {
    runAction(form, deleteProduct);
  });

  var deleteSteamButton = document.querySelector("[data-delete-steam-key]");
  if (deleteSteamButton) deleteSteamButton.addEventListener("click", function () {
    runAction(steamForm, deleteSteamKey);
  });

  var addBenefit = document.querySelector("[data-add-benefit]");
  if (addBenefit) addBenefit.addEventListener("click", function () { appendBenefit({ icon: "✓", label: "" }); });

  var newSteamKey = document.querySelector("[data-new-steam-key]");
  if (newSteamKey) {
    newSteamKey.addEventListener("click", function () {
      if (!canReplace(steamForm)) return;
      steamSearchInput.value = "";
      fillSteamForm(createEmptySteamKey(getNewSteamKeyPlatform()));
      openEditor(steamForm);
      steamForm.elements.keyTitle.select();
    });
  }

  var addSteamEdition = document.querySelector("[data-add-steam-edition]");
  if (addSteamEdition) {
    addSteamEdition.addEventListener("click", function () {
      appendSteamEdition({ name: "Standard Edition", region: steamForm.elements.keyRegion.value.trim() || "Global", priceLabel: "", priceValue: 0, note: "" });
    });
  }

  var addDetail = document.querySelector("[data-add-detail]");
  if (addDetail) addDetail.addEventListener("click", function () { appendDetail(""); });

  document.querySelector("[data-new-edition]")?.addEventListener("click", () => addEdition(pricesList));
  for (const [selector,closed] of [["[data-fold-all]",true],["[data-expand-all]",false]]) {
    document.querySelector(selector)?.addEventListener("click", function () {
      form.querySelectorAll("[data-region],[data-price-group]").forEach(card => card.fold(closed));
    });
  }
  var addPriceGroup = document.querySelector("[data-add-price-group]");
  if (addPriceGroup) addPriceGroup.addEventListener("click", function () {
    appendPriceGroup({ title: "Прайс", rows: [["", ""]] }, pricesList);
  });

  var addRegion = document.querySelector("[data-add-region]");
  if (addRegion) addRegion.addEventListener("click", function () {
    appendRegion({ code: "", name: "", currency: "", prices: [{ title: "Прайс", rows: [["", ""]] }] });
  });

  init();
})();
