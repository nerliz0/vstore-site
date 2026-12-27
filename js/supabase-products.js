(function () {
  "use strict";

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function mapProduct(row) {
    return {
      slug: row.slug,
      title: row.title,
      category: row.category || "",
      filters: asArray(row.filters),
      image: row.image || "",
      featuredImage: row.featured_image || row.image || "",
      featuredMobileImage: row.featured_mobile_image || row.featured_image || row.image || "",
      featuredTitle: row.featured_title || row.title,
      aliases: asArray(row.aliases),
      items: asArray(row.items),
      priceFrom: row.price_from || "",
      description: row.description || "",
      accent: row.accent || "#8b5cf6",
      accentRgb: row.accent_rgb || "139, 92, 246",
      watermark: row.watermark || row.title,
      benefits: asArray(row.benefits),
      details: asArray(row.details),
      guarantee: row.guarantee || "",
      prices: asArray(row.prices),
      regions: asArray(row.regions).filter(region => !region.hidden)
    };
  }

  // Only public catalog data goes through this client. No Auth SDK or user session.
  var fields = {
    products: "slug,title,category,filters,image,featured_image,featured_mobile_image,featured_title,aliases,items,price_from,description,accent,accent_rgb,watermark,benefits,details,guarantee,prices,regions",
    steam_keys: "title,region,price_label,price_value,tags,aliases,cover,editions"
  };
  var pending = new Map();
  var cacheLifetime = 45000;

  function validRows(rows, url) {
    return Array.isArray(rows) && rows.every(function (row) {
      return row && typeof row.title === "string" &&
        (!url.pathname.endsWith("/products") || typeof row.slug === "string");
    });
  }

  async function request(url, signal) {
    var response = await fetch(url, {
      headers: { apikey: window.VSTORE_SUPABASE_ANON_KEY },
      credentials: "omit",
      redirect: "error",
      cache: "no-store",
      signal: signal
    });
    if (!response.ok) {
      // Older Steam-only installations predate the platform column.
      if (response.status === 400 && url.searchParams.get("platform") === "eq.steam") {
        var error = await response.json();
        if (error.code === "42703" && /platform/i.test(error.message)) {
          url.searchParams.delete("platform");
          return request(url, signal);
        }
      }
      throw new Error("Catalog request failed");
    }
    var rows = await response.json();
    if (!validRows(rows, url)) throw new Error("Invalid catalog response");
    return rows;
  }

  async function readRows(url) {
    var key = "vstore-public-v1:" + url.href;
    try {
      var cached = JSON.parse(sessionStorage.getItem(key));
      if (cached && cached.until > Date.now() &&
          cached.until <= Date.now() + cacheLifetime && validRows(cached.rows, url)) return cached.rows;
    } catch { /* Storage is optional in private browsing. */ }

    var controller = new AbortController();
    var timeout = setTimeout(function () { controller.abort(); }, 5000);
    try {
      var rows = await request(url, controller.signal);
      try {
        sessionStorage.setItem(key, JSON.stringify({ until: Date.now() + cacheLifetime, rows: rows }));
      } catch { /* A full cache must not break the store. */ }
      return rows;
    } finally {
      clearTimeout(timeout);
    }
  }

  function loadRows(table, platform) {
    if (!Object.prototype.hasOwnProperty.call(fields, table) || !window.VSTORE_SUPABASE_ANON_KEY) {
      throw new Error("Invalid public catalog configuration");
    }
    var url = new URL("/rest/v1/" + table, window.VSTORE_SUPABASE_URL);
    url.searchParams.set("select", fields[table]);
    url.searchParams.set("active", "eq.true");
    if (platform) url.searchParams.set("platform", "eq." + platform);
    url.searchParams.set("order", "sort_order.asc,title.asc");
    var key = url.href;
    if (!pending.has(key)) {
      pending.set(key, readRows(url).finally(function () { pending.delete(key); }));
    }
    return pending.get(key);
  }

  async function loadProducts() {
    try {
      var rows = await loadRows("products");
      // An empty successful result means the administrator hid all products.
      window.VSTORE_PRODUCTS = rows.filter(row => !asArray(row.regions).length || row.regions.some(region => !region.hidden)).map(mapProduct);
    } catch {
      console.warn("Vstore: используется резервный каталог.");
    }
    return window.VSTORE_PRODUCTS || [];
  }

  window.VSTORE_LOAD_KEYS = async function (platform) {
    const rows = await loadRows("steam_keys", platform);
    return rows.flatMap(row => {
      const editions = asArray(row.editions);
      if (!editions.some(item => item.hidden)) return [row];
      const visible = editions.filter(item => !item.hidden);
      if (!visible.length) return [];
      const first = visible.reduce((a,b) => Number(a.priceValue) <= Number(b.priceValue) ? a : b);
      return [{...row, editions:visible, region:first.region, price_label:first.priceLabel, price_value:first.priceValue}];
    });
  };
  window.VSTORE_PRODUCTS_READY = loadProducts();
})();
