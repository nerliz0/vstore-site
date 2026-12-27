(function () {
  "use strict";

  function startProduct() {
  var products = window.VSTORE_PRODUCTS || [];
  var config = window.VSTORE_CONFIG || {};
  var params = new URLSearchParams(window.location.search);
  var requestedSlug = params.get("item") || "fortnite";
  var product = products.find(function (item) {
    return item.slug === requestedSlug;
  });
  var fallbackProduct = products[0];
  var orderPanel = document.querySelector("[data-product-order-panel]");
  var priceLayout = document.querySelector(".product-prices__layout");
  var orderImage = document.querySelector("[data-order-image]");
  var prices = document.querySelector("[data-product-prices]");
  var pricesEmpty = document.querySelector("[data-product-prices-empty]");
  var regionPicker = document.querySelector("[data-product-regions]");
  var regionList = document.querySelector("[data-product-region-list]");
  var regionStatus = document.querySelector("[data-product-region-status]");
  var selectedPriceCard = null;
  var selectedRegion = null;
  var selectedOptionName = "";
  var selectedOptionPrice = "";
  var options = window.VSTORE_OPTIONS;
  var recentRepeatItem = null;

  if (!product) {
    product = fallbackProduct;
    if (product) {
      window.history.replaceState(null, "", "product.html?item=" + product.slug);
    }
  }

  if (!product) {
    document.body.classList.add("has-data-error");
    return;
  }

  function setText(selector, value) {
    Array.prototype.slice.call(document.querySelectorAll(selector)).forEach(function (node) {
      node.textContent = value;
    });
  }

  function createTag(label) {
    var tag = document.createElement("span");
    tag.className = "product-tag";
    tag.textContent = label;
    return tag;
  }

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function createBenefit(benefit, index) {
    var item = document.createElement("article");
    var icon = document.createElement("span");
    var copy = document.createElement("span");

    item.className = "product-benefit";
    icon.className = "product-benefit__icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = benefit.icon || ["✓", "↯", "◇", "◎"][index % 4];
    copy.textContent = benefit.label || benefit;

    item.appendChild(icon);
    item.appendChild(copy);
    return item;
  }

  function createDetailItem(text, index) {
    var item = document.createElement("article");
    var marker = document.createElement("span");
    var copy = document.createElement("p");

    item.className = "product-info-item";
    marker.className = "product-info-item__marker";
    marker.setAttribute("aria-hidden", "true");
    marker.textContent = String(index + 1).padStart(2, "0");
    copy.textContent = text;

    item.appendChild(marker);
    item.appendChild(copy);
    return item;
  }

  function packArt(pack, tier, photo) {
    var art = document.createElement("span");
    art.className = "pack-art";
    art.setAttribute("aria-hidden", "true");
    var url = options.photoUrl(photo);
    if (url) {
      var image = document.createElement("img");
      image.alt = "";
      image.loading = "lazy";
      image.onerror = function () { art.replaceWith(packArt(pack, tier)); };
      image.src = url;
      art.classList.add("pack-photo");
      art.appendChild(image);
      return art;
    }
    var unit = pack && pack.unit;
    if (!pack || /^(TR|TRY|RUB|USD|INR)$/.test(unit)) {
      var service = document.createElement("img");
      service.alt = "";
      service.src = window.VSTORE_ART.thumbnail(product.image) || "favicon.svg";
      service.onerror = function () { service.hidden = true; };
      art.classList.add("pack-pass");
      art.appendChild(service);
      return art;
    }

    var ns = "http://www.w3.org/2000/svg";
    var picture = document.createElementNS(ns, "svg");
    picture.setAttribute("viewBox", "0 0 160 100");
    function stamp(id, x, y, scale, angle) {
      var use = document.createElementNS(ns, "use");
      use.setAttribute("href", "assets/catalog/packs.svg#" + id);
      use.setAttribute("transform", "translate(" + x + " " + y + ") rotate(" + angle + ") scale(" + scale + ")");
      picture.appendChild(use);
    }
    function stack(x, y, count) {
      for (var n = 0; n < count; n++) stamp("disc", x, y - n * 6, 0.94, 0);
    }
    if (unit.includes("⭐") || unit === "GENESIS CRYSTALS") {
      var shape = unit.includes("⭐") ? "star" : "crystal";
      if (tier > 1) stamp(shape, 119, 53, .42 + tier * .052, 24);
      if (tier > 2) stamp(shape, 41, 58, .38 + tier * .05, -25);
      if (tier > 4) stamp(shape, 105, 25, .48, 16);
      stamp(shape, tier === 2 ? 68 : 80, 52, .78 + tier * .032, -9);
    } else {
      if (tier >= 2) stack(106, 66, tier * 2 - 2);
      if (tier >= 3) stack(49, 65, tier + 1);
      if (tier >= 5) stack(78, 42, tier - 1);
      if (tier >= 4) stack(123, 75, tier - 2);
      var x = tier === 2 ? 63 : 80;
      var y = tier > 2 ? 57 : 51;
      stamp("medal", x, y, 1.08, -12);
      var letters = document.createElementNS(ns, "text");
      letters.setAttribute("transform", "translate(" + x + " " + (y + 6) + ") rotate(-12)");
      letters.setAttribute("text-anchor", "middle");
      letters.textContent = unit === "ROBUX" ? "R$" : unit;
      picture.appendChild(letters);
      if (unit === "GC") art.classList.add("pack-silver");
    }
    stamp("glint", tier >= 3 ? 31 : 48, 25, .86, 8);
    stamp("glint", tier >= 2 ? 138 : 117, 62, .6, 0);
    art.appendChild(picture);
    return art;
  }

  function createPriceGroup(group) {
    var block = document.createElement("section");
    var title = document.createElement("h3");
    var list = document.createElement("div");
    var best = options.bestValue(group.rows);
    var preset = options.recipient(product.slug, group);
    var packs = group.rows.map(function (row) { return options.denomination(row[0]); });
    var amounts = Array.from(new Set(packs.filter(Boolean).map(function (pack) { return pack.amount; })))
      .sort(function (a,b) { return a - b; });
    block.className = "product-price-group";
    list.className = "product-price-list";
    title.textContent = group.title === product.title || group.title === "Основные позиции"
      ? "Выберите вариант" : group.title;
    block.appendChild(title);

    group.rows.forEach(function (row, index) {
      var item = document.createElement("button");
      var name = document.createElement("span");
      var price = document.createElement("strong");
      var check = document.createElement("i");
      var pack = packs[index];
      var tier = pack ? 1 + Math.round(5 * amounts.indexOf(pack.amount) / Math.max(1, amounts.length - 1)) : 1;
      item.className = "product-price-item";
      item.type = "button";
      item.setAttribute("aria-pressed", "false");
      name.className = "pack-name";
      name.textContent = row[0];
      item.dataset.optionName = group.edition ? group.title + " · " + row[0] : row[0];
      price.textContent = row[1];
      check.className = "pack-check";
      check.setAttribute("aria-hidden", "true");
      item.append(packArt(pack, tier, row[3]), name, price, check);
      if (index === best) {
        var badge = document.createElement("small");
        badge.className = "pack-deal";
        badge.textContent = "Выгоднее";
        badge.title = "Наименьшая цена за единицу в этой группе";
        item.appendChild(badge);
      }
      item.addEventListener("click", function () {
        selectPrice(item, item.dataset.optionName, row[1], row[2], preset);
      });
      list.appendChild(item);
    });
    block.appendChild(list);
    return block;
  }

  function createRegionButton(region) {
    var button = document.createElement("button");
    var code = document.createElement("span");
    var copy = document.createElement("span");
    var name = document.createElement("strong");
    var currency = document.createElement("small");

    button.className = "product-region";
    button.type = "button";
    button.setAttribute("aria-pressed", "false");
    button.dataset.regionCode = region.code;
    code.className = "product-region__code";
    code.textContent = region.code;
    copy.className = "product-region__copy";
    name.textContent = region.name;
    currency.textContent = "Номиналы в " + region.currency;
    copy.appendChild(name);
    copy.appendChild(currency);
    button.appendChild(code);
    button.appendChild(copy);
    button.addEventListener("click", function () {
      selectRegion(region, button);
    });

    return button;
  }

  function renderPriceGroups(groups) {
    if (!prices) return;
    prices.replaceChildren();
    groups = groups || [];
    var editions = groups.filter(group => group.edition);
    if (editions.length) {
      var picker = document.createElement("section");
      var heading = document.createElement("h3");
      heading.textContent = "Выберите издание";
      var tabs = document.createElement("div");
      tabs.className = "edition-tabs";
      picker.append(heading,tabs);
      prices.appendChild(picker);
      var blocks = editions.map(createPriceGroup);
      blocks.forEach(function (block,i) {
        var tab = document.createElement("button");
        tab.type = "button";
        tab.textContent = editions[i].title;
        block.querySelector("h3").textContent = "Выберите вариант";
        block.editionTab = tab;
        tab.onclick = function () {
          if (!block.hidden) return;
          clearSelection();
          blocks.forEach(function (other) {
            other.hidden = other !== block;
            other.editionTab.setAttribute("aria-pressed", String(other === block));
          });
        };
        block.hidden = i !== 0;
        tab.setAttribute("aria-pressed",String(i === 0));
        tabs.appendChild(tab);
        prices.appendChild(block);
      });
    }
    groups.filter(group => !group.edition).forEach(group => prices.appendChild(createPriceGroup(group)));
  }

  function selectRegion(region, button) {
    selectedRegion = region;

    if (regionList) {
      regionList.querySelectorAll(".product-region").forEach(function (item) {
        var isActive = item === button;
        item.classList.toggle("is-selected", isActive);
        item.setAttribute("aria-pressed", String(isActive));
      });
    }

    clearSelection();
    renderPriceGroups(region.prices);
    if (prices) prices.hidden = false;
    if (pricesEmpty) pricesEmpty.hidden = true;
    if (regionStatus) regionStatus.textContent = "Выбран регион: " + region.name;

    var orderRegionRow = document.querySelector("[data-order-region-row]");
    if (orderRegionRow) orderRegionRow.hidden = false;
    setText("[data-order-region]", region.name + " (" + region.code + ")");
  }

  function buildTelegramLink(item) {
    var managerUrl = config.telegram || "https://t.me/MenagerVstore";
    var text = [
      "Здравствуйте!", config.orderPrefix || "Хочу купить:", item.title,
      item.regionName ? "Регион: " + item.regionName + " (" + item.regionCode + ")" : "",
      item.optionName, item.note, "Количество: " + item.quantity, "Итого: " + totalLabel()
    ].filter(Boolean).join("\n");
    return managerUrl.replace(/\/?$/, "") + "?text=" + encodeURIComponent(text);
  }

  function normalizeText(value) {
    return String(value || "")
      .toLocaleLowerCase("ru-RU")
      .replace(/ё/g, "е")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
  }

  function getDefaultOptionDetails(optionName) {
    var productSlug = normalizeText(product.slug);
    var optionKey = normalizeText(optionName);
    var titleKey = normalizeText(product.title);

    if (optionKey.indexOf("crew") !== -1 || optionKey.indexOf("отряд") !== -1) {
      return {
        summary: "Оформляем Fortnite Crew на ваш аккаунт вручную.",
        need: "До оплаты уточните способ активации без передачи пароля и кодов входа.",
        guarantee: "Гарантия на весь срок подписки."
      };
    }

    if (optionKey.indexOf("v bucks") !== -1 || optionKey.indexOf("bucks") !== -1 || optionKey.indexOf("в бак") !== -1) {
      return {
        summary: "Пополнение V-Bucks с ручной проверкой перед выдачей.",
        need: "Менеджер подскажет актуальный способ и данные для оформления.",
        guarantee: "Проверяем заказ перед выдачей."
      };
    }

    if (optionKey.indexOf("battle pass") !== -1 || optionKey.indexOf("батл") !== -1) {
      return {
        summary: "Оформление Battle Pass после подтверждения актуального сезона.",
        need: "После оплаты менеджер уточнит аккаунт и способ выдачи.",
        guarantee: "Сопровождаем до успешной активации."
      };
    }

    if (productSlug.indexOf("telegram") !== -1 || titleKey.indexOf("telegram") !== -1) {
      return {
        summary: optionKey.indexOf("star") !== -1 || optionKey.indexOf("звезд") !== -1
          ? "Звезды Telegram отправляются на указанный аккаунт."
          : "Premium оформляется официальным подарком.",
        need: "Нужен ваш @username или ссылка на профиль.",
        guarantee: "Без входа в аккаунт."
      };
    }

    if (productSlug.indexOf("steam") !== -1 || titleKey.indexOf("steam") !== -1) {
      return {
        summary: "Пополнение Steam проводится по логину аккаунта.",
        need: "Нужен именно логин Steam, не никнейм.",
        guarantee: "Перед выдачей проверяем регион и сумму."
      };
    }

    if (options.fields[recipientType]) {
      return {
        summary: "Проверьте данные получателя и отправьте заказ менеджеру в Telegram.",
        guarantee: product.guarantee
      };
    }
    if (optionKey || productSlug || titleKey) {
      return {
        summary: "Позиция оформляется вручную через менеджера.",
        need: "После оплаты менеджер уточнит данные для выдачи.",
        guarantee: product.guarantee || "Гарантия после выдачи."
      };
    }

    return null;
  }

  function normalizeOptionDetails(details, optionName) {
    var normalized = null;

    if (typeof details === "string") {
      normalized = { summary: details };
    } else if (Array.isArray(details)) {
      normalized = { bullets: details };
    } else if (details && typeof details === "object") {
      normalized = details;
    }

    if (!normalized || (!normalized.summary && !normalized.need && !normalized.guarantee && !asArray(normalized.bullets).length)) {
      normalized = getDefaultOptionDetails(optionName);
    }

    return normalized;
  }

  function createOrderNoteLine(label, value) {
    var line = document.createElement("p");
    var strong = document.createElement("strong");
    strong.textContent = label;
    line.appendChild(strong);
    line.appendChild(document.createTextNode(" " + value));
    return line;
  }

  function renderOrderNote(details, optionName) {
    var note = document.querySelector("[data-order-note]");
    var body = document.querySelector("[data-order-note-body]");
    var toggle = document.querySelector("[data-order-note-toggle]");
    var icon = toggle ? toggle.querySelector("i") : null;
    var normalized = normalizeOptionDetails(details, optionName);


    if (!note || !body || !toggle || !normalized) return;

    body.replaceChildren();

    if (normalized.summary) {
      var summary = document.createElement("p");
      summary.textContent = normalized.summary;
      body.appendChild(summary);
    }

    asArray(normalized.bullets).slice(0, 4).forEach(function (bullet) {
      var line = document.createElement("p");
      line.className = "product-order__note-bullet";
      line.textContent = "✓ " + bullet;
      body.appendChild(line);
    });

    if (normalized.need) body.appendChild(createOrderNoteLine("Нужно:", normalized.need));
    if (normalized.guarantee) body.appendChild(createOrderNoteLine("Гарантия:", normalized.guarantee));

    note.hidden = false;
    note.classList.remove("is-open");
    body.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
    if (icon) icon.textContent = "↓";
  }

  var account = orderPanel.querySelector("#order-account");
  var server = orderPanel.querySelector("select");
  var help = orderPanel.querySelector("[data-help-toggle]");
  var hint = orderPanel.querySelector("#recipient-hint");
  var errorBox = orderPanel.querySelector("[data-order-error]");
  var mobile = window.matchMedia("(max-width: 900px)");
  var bar = document.querySelector("[data-order-bar]");
  var sheet = document.querySelector("[data-order-sheet]");
  var less = orderPanel.querySelector("[data-less]");
  var more = orderPanel.querySelector("[data-more]");
  var quantity = 1;
  var recipientType = "none";

  // Move the same controls into a native modal so selection, focus and validation stay in sync.
  function placePanel() {
    if (sheet.open) sheet.close();
    (mobile.matches ? sheet : priceLayout).appendChild(orderPanel);
  }
  mobile.addEventListener("change", placePanel);
  bar.addEventListener("click", function () {
    sheet.showModal();
    sheet.scrollTop = 0;
  });
  orderPanel.querySelector("[data-sheet-close]").onclick = function () { sheet.close(); };
  sheet.addEventListener("click", function (event) {
    if (event.target === sheet) sheet.close();
  });
  help.onclick = function () {
    hint.hidden = !hint.hidden;
    help.setAttribute("aria-expanded", String(!hint.hidden));
  };
  account.oninput = function () { account.setCustomValidity(""); };
  server.onchange = function () { server.setCustomValidity(""); };

  function showRecipient(type) {
    var field = options.fields[type];
    errorBox.hidden = true;
    if (type !== recipientType) {
      account.value = "";
      account.setCustomValidity("");
      server.setCustomValidity("");
      server.replaceChildren(new Option("Выберите сервер",""));
      (field?.servers || []).forEach(function (name) { server.add(new Option(name,name)); });
    }
    recipientType = type;
    orderPanel.querySelector("[data-recipient]").hidden = !field;
    if (!field) return;
    orderPanel.querySelector("[data-recipient-label]").textContent = field.label;
    orderPanel.querySelector("[data-server]").hidden = !field.servers;
    account.inputMode = field.numeric ? "numeric" : "text";
    account.placeholder = field.placeholder;
    hint.textContent = field.hint;
    hint.hidden = true;
    help.textContent = field.help;
    help.setAttribute("aria-expanded", "false");
  }

  function selection() {
    if (!selectedOptionName || !selectedOptionPrice) return null;
    var field = options.fields[recipientType];
    var note = "";
    if (field) {
      var value = account.value.trim();
      account.setCustomValidity(field.pattern.test(value) ? "" : field.error);
      if (!account.reportValidity()) return null;
      if (recipientType === "telegram" && !value.startsWith("@")) value = "@" + value;
      note = field.label + ": " + value;
      if (field.servers) {
        server.setCustomValidity(server.value ? "" : "Выберите сервер персонажа.");
        if (!server.reportValidity()) return null;
        note += " · Сервер: " + server.value;
      }
    }
    return {
      slug: product.slug, title: product.title, image: product.image,
      regionCode: selectedRegion ? selectedRegion.code : "",
      regionName: selectedRegion ? selectedRegion.name : "",
      optionName: selectedOptionName, priceLabel: selectedOptionPrice,
      priceValue: options.price(selectedOptionPrice), quantity: quantity,
      note: note, tabOnly: Boolean(note)
    };
  }

  function totalLabel() {
    var cost = options.price(selectedOptionPrice);
    if (!cost) return selectedOptionPrice || product.priceFrom || "—";
    var prefix = /^от/i.test(selectedOptionPrice.trim()) ? "от " : "";
    return prefix + (cost * quantity).toLocaleString("ru-RU") + " ₽";
  }

  function setQuantity(next) {
    quantity = Math.min(99, Math.max(1, Math.floor(next)));
    less.disabled = quantity <= 1;
    more.disabled = quantity >= 99;
    setText("[data-quantity]", quantity);
    setText("[data-order-price]", totalLabel());
    setText("[data-order-name]", selectedOptionName || "Выберите вариант");
    if (quantity > 1) bar.querySelector("[data-order-name]").textContent = quantity + " × " + selectedOptionName;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      orderPanel.querySelector(".order-total strong").animate?.(
        [{ opacity: .5, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], 220);
    }
  }
  less.onclick = function () { setQuantity(quantity - 1); };
  more.onclick = function () { setQuantity(quantity + 1); };

  function addCurrentSelectionToCart() {
    var item = selection();
    if (!item) return;
    if (window.VSTORE_CART.add(item)) {
      if (sheet.open) sheet.close();
    } else {
      errorBox.textContent = "Корзина заполнена. Освободите место или оформите заказ сразу.";
      errorBox.hidden = false;
    }
  }

  // Resolve repeats against today's catalog. Never restore a recipient or an old price.
  function repeatItem(item) {
    if (product.regions?.length) {
      var index = product.regions.findIndex(function (region) {
        return item.regionCode ? region.code === item.regionCode : region.name === item.regionName;
      });
      if (index < 0) return false;
      regionList.children[index].click();
    }
    var card = Array.from(prices.querySelectorAll(".product-price-item")).find(function (entry) {
      return entry.dataset.optionName === item.optionName;
    });
    if (!card) return false;
    card.closest(".product-price-group").editionTab?.click();
    card.click();
    setQuantity(Number(item.quantity) || 1);
    card.scrollIntoView({block:"center"});
    if (mobile.matches) bar.click();
    return true;
  }

  function createRepeatHint(item) {
    var hint = document.createElement("aside");
    var copy = document.createElement("div");
    var eyebrow = document.createElement("span");
    var title = document.createElement("strong");
    var meta = document.createElement("p");
    var button = document.createElement("button");

    hint.className = "product-repeat";
    hint.setAttribute("aria-label", "Быстрый повтор заказа");
    copy.className = "product-repeat__copy";
    eyebrow.textContent = "Вы брали недавно";
    title.textContent = item.optionName || "Позиция из каталога";
    meta.textContent = [
      item.regionName,
      item.priceLabel
    ].filter(Boolean).join(" · ");
    button.className = "product-repeat__button";
    button.type = "button";
    button.textContent = "Повторить";
    button.addEventListener("click", function () {
      if (!repeatItem(item)) {
        meta.textContent = "Этот вариант больше не доступен. Выберите другой.";
        button.disabled = true;
      }
    });

    copy.appendChild(eyebrow);
    copy.appendChild(title);
    copy.appendChild(meta);
    hint.appendChild(copy);
    hint.appendChild(button);
    return hint;
  }

  function initRepeatHint() {
    if (!window.VSTORE_CART || typeof window.VSTORE_CART.getRecent !== "function") return;
    recentRepeatItem = window.VSTORE_CART.getRecent(product.slug);
    if (!recentRepeatItem || priceLayout.hidden) return;

    var pricesHead = document.querySelector(".product-prices__head");
    if (pricesHead) {
      pricesHead.insertAdjacentElement("afterend", createRepeatHint(recentRepeatItem));
    }
  }

  function selectPrice(card, optionName, optionPrice, optionDetails, preset) {
    if (selectedPriceCard) {
      selectedPriceCard.classList.remove("is-selected");
      selectedPriceCard.setAttribute("aria-pressed", "false");
    }

    selectedPriceCard = card;
    selectedOptionName = optionName;
    selectedOptionPrice = optionPrice;
    card.classList.add("is-selected");
    card.setAttribute("aria-pressed", "true");

    if (orderPanel) orderPanel.classList.remove("is-empty");

    setText("[data-order-product]", product.title);
    showRecipient(preset);
    setQuantity(1);
    bar.hidden = false;
    renderOrderNote(optionDetails, optionName);
  }

  function clearSelection() {
    if (selectedPriceCard) {
      selectedPriceCard.classList.remove("is-selected");
      selectedPriceCard.setAttribute("aria-pressed", "false");
      selectedPriceCard = null;
    }
    selectedOptionName = "";
    selectedOptionPrice = "";
    showRecipient("none");
    bar.hidden = true;
    if (sheet.open) sheet.close();

    if (orderPanel) orderPanel.classList.add("is-empty");

    setText("[data-order-product]", product.title);
    setText("[data-order-name]", "Выберите вариант");
    setText("[data-order-price]", product.priceFrom || "—");

    var note = document.querySelector("[data-order-note]");
    var body = document.querySelector("[data-order-note-body]");
    var toggle = document.querySelector("[data-order-note-toggle]");
    if (note) note.hidden = true;
    if (body) {
      body.hidden = true;
      body.replaceChildren();
    }
    if (toggle) toggle.setAttribute("aria-expanded", "false");
  }

  function updateMetadata() {
    var title = document.title;
    var description = product.description + " Цена " + product.priceFrom + ". Оформление через Telegram.";
    var metaDescription = document.querySelector('meta[name="description"]');
    var canonical = document.querySelector('link[rel="canonical"]');
    var productUrl = new URL("product.html?item=" + product.slug, window.location.href).href;
    var imageUrl = new URL(product.image, window.location.href).href;

    if (metaDescription) metaDescription.setAttribute("content", description);
    if (canonical) canonical.setAttribute("href", productUrl);

    document.querySelectorAll('[property="og:title"]').forEach(function (node) {
      node.setAttribute("content", title);
    });
    document.querySelectorAll('[property="og:description"]').forEach(function (node) {
      node.setAttribute("content", description);
    });
    document.querySelectorAll('[property="og:image"]').forEach(function (node) {
      node.setAttribute("content", imageUrl);
    });
    document.querySelectorAll('[property="og:url"]').forEach(function (node) {
      node.setAttribute("content", productUrl);
    });
  }

  setText("[data-product-description]", product.description);
  setText("[data-product-guarantee]", product.guarantee || "Гарантия после выдачи");

  var panel = document.querySelector("[data-product-panel]");
  if (product.accent) document.documentElement.style.setProperty("--product-accent", product.accent);
  if (product.accentRgb) document.documentElement.style.setProperty("--product-accent-rgb", product.accentRgb);
  var topup = document.querySelector("[data-steam-topup]");
  var actions = document.querySelector(".product-actions");
  var image = document.querySelector("[data-product-image]");

  function updateHeading() {
    var stars = topup && topup.classList.contains("is-telegram-topup");
    var service = stars ? products.find(function (item) {
      return item.slug === "telegram-premium";
    }) || { slug: "telegram-premium", title: "Telegram", image: "assets/catalog/tg.jpeg" } : product;

    var heading = stars ? "Telegram Stars" : product.title;
    document.title = heading + " — купить в Vstore";
    setText("[data-product-title]", heading);
    setText("[data-product-category]", product.category);
    if (panel) panel.style.setProperty("--tint", window.VSTORE_ART.tint(service));
    if (image) window.VSTORE_ART.setIcon(image, service);
    var mural = document.querySelector("[data-product-mural]");
    var cover = window.VSTORE_ART.thumbnail(service.image);
    mural.hidden = !cover;
    mural.onerror = function () { mural.hidden = true; };
    if (cover) mural.src = cover;
    prices.style.setProperty("--pack-color", window.VSTORE_ART.tint(service));
    if (actions && window.VSTORE_FAVORITES) {
      actions.replaceChildren(window.VSTORE_FAVORITES.createToggle(service, { inline: true, label: true }));
      window.VSTORE_FAVORITES.refresh();
    }
  }

  updateHeading();
  if (topup) topup.addEventListener("topupchange", updateHeading);
  if (orderImage) window.VSTORE_ART.setIcon(orderImage, product);

  setText("[data-order-product]", product.title);
  setText("[data-order-name]", "Выберите вариант");
  setText("[data-order-price]", product.priceFrom || "—");

  var tags = document.querySelector("[data-product-tags]");
  if (tags) {
    product.items.forEach(function (item) {
      tags.appendChild(createTag(item));
    });
  }

  var benefits = document.querySelector("[data-product-benefits]");
  if (benefits) {
    var productBenefits = product.benefits || [
      { icon: "✓", label: "Ручная проверка" },
      { icon: "↯", label: "Ответ 5-15 минут" },
      { icon: "◇", label: "Оформление через Telegram" },
      { icon: "◎", label: product.guarantee || "Гарантия после выдачи" }
    ];
    productBenefits.forEach(function (benefit, index) {
      benefits.appendChild(createBenefit(benefit, index));
    });
  }

  var details = document.querySelector("[data-product-details]");
  if (details) {
    (product.details || [product.description]).forEach(function (detail, index) {
      details.appendChild(createDetailItem(detail, index));
    });
  }

  if (Array.isArray(product.regions) && product.regions.length) {
    if (regionPicker) regionPicker.hidden = false;
    if (prices) prices.hidden = true;
    if (pricesEmpty) pricesEmpty.hidden = false;
    if (regionList) {
      product.regions.forEach(function (region) {
        regionList.appendChild(createRegionButton(region));
      });
    }
  } else {
    renderPriceGroups(product.prices);
    if (!prices.childElementCount) priceLayout.hidden = true;
  }

  placePanel();
  var clear = document.querySelector("[data-order-clear]");
  if (clear) clear.addEventListener("click", clearSelection);

  var orderNoteToggle = document.querySelector("[data-order-note-toggle]");
  if (orderNoteToggle) {
    orderNoteToggle.addEventListener("click", function () {
      var note = document.querySelector("[data-order-note]");
      var body = document.querySelector("[data-order-note-body]");
      var icon = orderNoteToggle.querySelector("i");
      var isOpen = orderNoteToggle.getAttribute("aria-expanded") === "true";
      orderNoteToggle.setAttribute("aria-expanded", String(!isOpen));
      if (note) note.classList.toggle("is-open", !isOpen);
      if (body) body.hidden = isOpen;
      if (icon) icon.textContent = isOpen ? "↓" : "↑";
    });
  }

  document.querySelector("[data-add-cart]").addEventListener("click", addCurrentSelectionToCart);

  var direct = document.querySelector("[data-order-link]");
  if (window.VSTORE_CUSTOMER?.owner) direct.textContent = "Оформить заказ";
  direct.addEventListener("click", function (event) {
    var item = selection();
    if (!item) {
      event.preventDefault();
      return;
    }
    var link = buildTelegramLink(item);
    if (window.VSTORE_ORDERS.checkout(event, [item], link)) {
      if (sheet.open) sheet.close();
      return;
    }
    direct.href = link;
    window.setTimeout(function () { direct.href = config.telegram; }, 0);
  });
  initRepeatHint();
  if (params.get("repeat") && product.slug === requestedSlug && product.slug !== "steam" && !priceLayout.hidden) {
    var found = repeatItem({optionName: params.get("repeat"), regionName: params.get("region"), quantity: params.get("qty")});
    if (!found) {
      pricesEmpty.hidden = false;
      pricesEmpty.querySelector("strong").textContent = "Предыдущий вариант недоступен";
      pricesEmpty.querySelector("p").textContent = "Выберите другой вариант из актуального списка.";
    }
  }
  updateMetadata();
  }

  Promise.resolve(window.VSTORE_PRODUCTS_READY || window.VSTORE_PRODUCTS)
    .then(startProduct)
    .catch(startProduct);
})();
