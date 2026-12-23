(function () {
  "use strict";

  const search = document.getElementById("catalog-search");
  const sort = document.getElementById("catalog-sort");
  const filters = Array.from(document.querySelectorAll("[data-catalog-filter]"));
  const grid = document.querySelector("[data-catalog-grid]");
  const empty = document.querySelector("[data-catalog-empty]");
  const status = document.querySelector("[data-catalog-status]");
  const params = new URLSearchParams(location.search);
  let activeFilter = "all";
  let cards = [];

  function initTopup() {
    const panel = document.getElementById("topup");
    const triggers = document.querySelectorAll("[data-quick]");
    function toggle(service) {
      const button = panel.querySelector('[data-topup-service="' + service + '"]');
      const open = panel.hidden || !button.classList.contains("is-active");
      if (open && !button.classList.contains("is-active")) button.click();
      panel.hidden = !open;
      triggers.forEach(trigger => {
        trigger.setAttribute("aria-expanded", String(open && trigger.dataset.quick === service));
      });
      if (open && panel.getBoundingClientRect().bottom > innerHeight - 80) {
        panel.scrollIntoView({ block: "start" });
      }
    }
    triggers.forEach(trigger => trigger.addEventListener("click", () => toggle(trigger.dataset.quick)));
    if (params.get("service") === "stars") toggle("telegram");
  }

  document.addEventListener("DOMContentLoaded", initTopup);

  function normalize(value) {
    return String(value || "")
      .toLocaleLowerCase("ru-RU")
      .replace(/ё/g, "е")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function getProductSearchText(product) {
    var values = [
      product.title,
      product.featuredTitle,
      product.category,
      product.slug,
      product.description
    ]
      .concat(product.items || [])
      .concat(product.aliases || [])
      .concat(product.filters || []);

    if (Array.isArray(product.prices)) {
      product.prices.forEach(function (group) {
        values.push(group.title);
        (group.rows || []).forEach(function (row) {
          values.push(row[0]);
        });
      });
    }

    if (Array.isArray(product.regions)) {
      product.regions.forEach(function (region) {
        values.push(region.code, region.name, region.currency);
        (region.prices || []).forEach(function (group) {
          values.push(group.title);
          (group.rows || []).forEach(function (row) {
            values.push(row[0]);
          });
        });
      });
    }

    return normalize(values.join(" "));
  }

  function createCatalogCard(product) {
    var card = document.createElement("a");
    var media = document.createElement("span");
    var image = document.createElement("img");
    var body = document.createElement("span");
    var title = document.createElement("span");
    var items = document.createElement("span");
    var price = document.createElement("span");
    var action = document.createElement("span");
    var arrow = document.createElement("i");
    const icon = document.createElement("span");

    card.className = "catalog-card";
    card.href = "product.html?item=" + encodeURIComponent(product.slug);
    card.dataset.catalogCard = "";
    card.style.setProperty("--tint", window.VSTORE_ART.tint(product));
    card.dataset.categories = product.filters.join(" ");
    card.dataset.search = getProductSearchText(product);

    media.className = "catalog-card__media";
    icon.className = "catalog-icon";
    icon.textContent = product.title.slice(0, 1);
    const thumbnail = window.VSTORE_ART.thumbnail(product.image);
    if (thumbnail) {
      image.alt = "";
      image.loading = "lazy";
      image.decoding = "async";
      if (thumbnail !== product.image) icon.classList.add("catalog-icon--cover");
      image.onerror = () => {
        icon.classList.remove("catalog-icon--cover");
        icon.textContent = product.title.slice(0, 1);
      };
      image.src = thumbnail;
      icon.replaceChildren(image);
    }
    media.append(icon, window.VSTORE_FAVORITES.createToggle(product));

    body.className = "catalog-card__body";
    title.className = "catalog-card__title";
    title.textContent = product.title;
    items.className = "catalog-card__items";
    items.textContent = product.items.join(" · ") || product.category;
    price.className = "catalog-card__price";
    price.textContent = product.priceFrom;
    action.className = "catalog-card__action";
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "↗︎";
    action.appendChild(arrow);

    body.appendChild(title);
    body.appendChild(items);
    body.appendChild(price);
    body.appendChild(action);
    card.appendChild(media);
    card.appendChild(body);
    return card;
  }

  function renderCatalog() {
    const ordered = cards.slice();
    if (sort.value === "name") {
      ordered.sort((a, b) => a.title.localeCompare(b.title, "ru"));
    } else if (sort.value !== "default") {
      ordered.sort((a, b) => {
        if (a.price === null || b.price === null) return (a.price === null) - (b.price === null);
        return (a.price - b.price) * (sort.value === "low" ? 1 : -1);
      });
    }
    grid.replaceChildren(...ordered.map(entry => entry.card));
    grid.setAttribute("aria-busy", "false");
    applyFilters();
  }

  function applyFilters() {
    const query = normalize(search.value);
    let count = 0;
    for (const { card } of cards) {
      const matchesCategory = activeFilter === "all" || card.dataset.categories.split(" ").includes(activeFilter);
      card.hidden = !matchesCategory || !card.dataset.search.includes(query);
      if (!card.hidden) count++;
    }
    empty.classList.toggle("is-hidden", count > 0);
    status.textContent = count;
    status.setAttribute("aria-label", "Найдено товаров: " + count);
    const url = new URL(location.href);
    for (const [key, value] of Object.entries({
      q: search.value.trim(),
      filter: activeFilter === "all" ? "" : activeFilter,
      sort: sort.value === "default" ? "" : sort.value
    })) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    if (url.href !== location.href) history.replaceState(null, "", url);
  }

  const strip = document.querySelector(".catalog-filters");
  function centerFilter() {
    const button = strip.querySelector(".is-active");
    if (strip.scrollWidth > strip.clientWidth) {
      strip.scrollLeft = button.offsetLeft - strip.offsetLeft - (strip.clientWidth - button.offsetWidth) / 2;
    }
  }
  new ResizeObserver(centerFilter).observe(strip);

  function selectFilter(button) {
    activeFilter = button.dataset.catalogFilter;
    filters.forEach(item => {
      item.classList.toggle("is-active", item === button);
      item.setAttribute("aria-pressed", String(item === button));
    });
    centerFilter();
  }

  function startCatalog() {
    cards = (window.VSTORE_PRODUCTS || []).map(product => {
      const price = (product.priceFrom || "").replace(/\s/g, "").match(/\d+(?:[.,]\d+)?/);
      return {
        title: product.title,
        price: price ? Number(price[0].replace(",", ".")) : null,
        card: createCatalogCard(product)
      };
    });
    renderCatalog();
    window.VSTORE_FAVORITES.refresh();
  }

  search.value = params.get("q") || "";
  if (params.has("sort")) sort.value = params.get("sort");
  if (!sort.value) sort.value = "default";
  selectFilter(filters.find(button => button.dataset.catalogFilter === params.get("filter")) || filters[0]);
  filters.forEach(button => button.addEventListener("click", () => {
    selectFilter(button);
    applyFilters();
  }));
  function showResults() {
    document.querySelector(".catalog-tools").scrollIntoView({ behavior: "instant" });
  }
  search.form.addEventListener("submit", event => {
    event.preventDefault();
    showResults();
    search.blur();
  });
  search.addEventListener("input", () => {
    applyFilters();
    if (grid.getBoundingClientRect().top < 0) showResults();
  });
  sort.addEventListener("change", renderCatalog);
  document.querySelector("[data-reset]").addEventListener("click", () => {
    search.value = "";
    selectFilter(filters[0]);
    applyFilters();
  });
  Promise.resolve(window.VSTORE_PRODUCTS_READY).then(startCatalog, startCatalog);
})();
