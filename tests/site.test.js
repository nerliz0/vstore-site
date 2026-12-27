const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const htmlFiles = ["index.html", "catalog.html", "product.html", "faq.html", "profile.html", "admin.html"];
const release = require(path.join(root, "package.json")).vstoreRelease;

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

function loadStaticProducts() {
  const context = { window: {} };
  vm.createContext(context);
  vm.runInContext(read("js/products-data.js"), context);
  return context.window.VSTORE_PRODUCTS;
}

test("static catalog has valid unique products and assets", () => {
  const products = loadStaticProducts();
  const slugs = new Set();
  const allowedFilters = new Set(["games", "subs", "cards", "topup"]);

  assert.ok(Array.isArray(products) && products.length > 0);
  for (const product of products) {
    assert.ok(product.slug, "product slug is required");
    assert.ok(product.title, `${product.slug}: title is required`);
    assert.ok(!slugs.has(product.slug), `duplicate slug: ${product.slug}`);
    slugs.add(product.slug);

    assert.ok(Array.isArray(product.filters) && product.filters.length, `${product.slug}: filters are required`);
    for (const filter of product.filters) {
      assert.ok(allowedFilters.has(filter), `${product.slug}: unknown filter ${filter}`);
    }

    for (const field of ["image", "featuredImage", "featuredMobileImage"]) {
      if (product[field]) {
        assert.ok(
          fs.existsSync(path.join(root, product[field])),
          `${product.slug}: missing ${field} ${product[field]}`
        );
      }
    }
  }
});

test("HTML local resources exist and use one release token", () => {
  for (const htmlFile of htmlFiles) {
    const html = read(htmlFile);
    const references = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((match) => match[1]);

    for (const reference of references) {
      if (/^(?:https?:|mailto:|tel:|#)/.test(reference)) continue;
      const localPath = reference.split(/[?#]/)[0];
      assert.ok(fs.existsSync(path.join(root, localPath)), `${htmlFile}: missing ${localPath}`);

      if (/^(?:css|js)\//.test(localPath)) {
        const version = new URLSearchParams(reference.split("?")[1] || "").get("v");
        assert.equal(version, release, `${htmlFile}: ${localPath} has an outdated release token`);
      }
    }
  }
});

test("home hero is a product storefront with direct actions", () => {
  const html = read("index.html");
  assert.match(html, /class="campaign"/);
  assert.match(html, /href="catalog\.html"/);
  assert.match(html, /href="product\.html\?item=steam"/);
  assert.match(html, /href="product\.html\?item=steam&amp;service=stars"/);
  assert.match(html, /href="catalog\.html\?filter=games"/);
  assert.match(html, /class="shelf" data-games/);
});

test("mobile storefront keeps images and quick amounts compact", () => {
  const html = read("index.html");
  const home = read("css/home.css");
  assert.match(home, /\.rail\s*{[^}]*grid-auto-flow:\s*column/s);
  for (const asset of ["steam-print.svg", "telegram-print.svg", "sky-games.webp"]) {
    assert.ok(html.includes("assets/home/" + asset));
  }
  assert.match(read("css/style.css"), /\.steam-topup__quick\s*{[^}]*repeat\(auto-fit,\s*minmax\(64px,\s*1fr\)\)/s);
});

test("CSS assets and built-in Steam covers exist", () => {
  const cssDir = path.join(root, "css");
  for (const filename of fs.readdirSync(cssDir).filter((name) => name.endsWith(".css"))) {
    const css = read(path.join("css", filename));
    const references = [...css.matchAll(/url\(["']?([^)"']+)/g)].map((match) => match[1]);
    for (const reference of references) {
      if (/^(?:https?:|data:)/.test(reference)) continue;
      assert.ok(
        fs.existsSync(path.resolve(cssDir, reference.split(/[?#]/)[0])),
        `css/${filename}: missing ${reference}`
      );
    }
  }

  const steamKeys = read("js/steam-keys.js");
  const covers = [...steamKeys.matchAll(/cover:\s*"([^"]+)"/g)]
    .map((match) => match[1])
    .filter(Boolean);
  for (const cover of covers) {
    const relativePath = cover.startsWith("assets/")
      ? cover
      : path.join("assets", "catalog", "steam-keys", cover);
    assert.ok(fs.existsSync(path.join(root, relativePath)), `missing Steam cover: ${relativePath}`);
  }
});

test("all JavaScript files parse", () => {
  const filenames = fs.readdirSync(path.join(root, "js")).filter((name) => name.endsWith(".js"));
  for (const filename of filenames) {
    assert.doesNotThrow(() => new vm.Script(read(path.join("js", filename)), { filename }));
  }
});

test("desktop key cards use five-up fixed grid tracks", () => {
  const productCss = read("css/product.css");
  assert.match(
    productCss,
    /--steam-key-card-width:\s*clamp\(176px,\s*calc\(20%\s*-\s*0\.52rem\),\s*192px\)/
  );
  assert.match(
    productCss,
    /\.steam-keys__grid\s*{[^}]*grid-template-columns:\s*repeat\(auto-fill,\s*minmax\(0,\s*var\(--steam-key-card-width\)\)\)/s
  );
  assert.match(productCss, /\.steam-keys__panel::before\s*{[^}]*content:\s*none/s);
  assert.match(productCss, /\.steam-keys__empty\s*{[^}]*grid-column:\s*1\s*\/\s*-1/s);
});

function storefront(fetch, cache = new Map()) {
  const context = {
    console: { warn() {} }, URL, AbortController, setTimeout, clearTimeout, fetch,
    sessionStorage: {
      getItem: key => cache.get(key) || null,
      setItem: (key, value) => cache.set(key, value)
    },
    window: {
      VSTORE_PRODUCTS: [{ slug: "fallback" }],
      VSTORE_SUPABASE_URL: "https://example.supabase.co",
      VSTORE_SUPABASE_ANON_KEY: "public-key"
    }
  };
  vm.runInNewContext(read("js/supabase-products.js"), context);
  return context.window;
}

test("successful empty Supabase catalog does not restore static products", async () => {
  const site = storefront(async () => ({ ok: true, json: async () => [] }));
  await site.VSTORE_PRODUCTS_READY;
  assert.equal(site.VSTORE_PRODUCTS.length, 0);
});

test("public catalog reuses anonymous reads and isolates platforms", async () => {
  const cache = new Map();
  const calls = [];
  const fetch = async (url, options) => {
    calls.push({ url, options });
    return { ok: true, json: async () => [{ slug: "demo", title: "Test" }] };
  };
  for (let i = 0; i < 10; i++) {
    const site = storefront(fetch, cache);
    await Promise.all([site.VSTORE_PRODUCTS_READY, site.VSTORE_LOAD_KEYS("steam"),
      site.VSTORE_LOAD_KEYS("steam"), site.VSTORE_LOAD_KEYS("psn-keys")]);
    assert.equal(site.VSTORE_PRODUCTS[0].slug, "demo");
  }
  assert.equal(calls.length, 3);
  for (const {url, options} of calls) {
    assert.equal(url.searchParams.get("active"), "eq.true");
    assert.ok(!url.searchParams.get("select").includes("*"));
    assert.deepEqual(Object.keys(options.headers), ["apikey"]);
    assert.equal(options.credentials, "omit");
    assert.equal(options.redirect, "error");
  }
  for (const [key, value] of cache) cache.set(key, JSON.stringify({...JSON.parse(value), until: 1}));
  await storefront(fetch, cache).VSTORE_PRODUCTS_READY;
  assert.equal(calls.length, 4);
});

test("failed requests do not poison or retry the catalog cache", async () => {
  const cache = new Map();
  let calls = 0;
  const site = storefront(async () => { calls++; return { ok: false, status: 429 }; }, cache);
  await site.VSTORE_PRODUCTS_READY;
  assert.equal(site.VSTORE_PRODUCTS[0].slug, "fallback");
  assert.equal(cache.size, 0);
  assert.equal(calls, 1);
});

test("only login pages preload the Auth SDK and admin login fails closed", () => {
  for (const name of htmlFiles) {
    const html = read(name);
    assert.match(html, /Content-Security-Policy/);
    assert.match(html, /base-uri 'none'/);
    assert.match(html, /name="referrer" content="no-referrer"/);
    assert.doesNotMatch(html, /script-src[^;]*'unsafe-/);
    if (name === "profile.html" || name === "admin.html") {
      assert.match(html, /<script[^>]+supabase-js@[^>]+integrity="sha384-/);
    } else {
      assert.doesNotMatch(html, /<script[^>]+supabase-js@/);
    }
  }
  const admin = read("admin.html");
  assert.match(admin, /<form[^>]*method="post"[^>]*data-login-form/);
  assert.match(admin, /<input disabled type="password"/);
  assert.match(admin, /form-action 'none'/);
  assert.match(admin, /integrity="sha384-/);
  assert.match(read("js/admin.js"), /persistSession: false, detectSessionInUrl: false/);
});

test("authenticated non-admin sessions are rejected", async () => {
  let signOutCalls = 0;
  let checkedTable = "";
  const accessQuery = {
    select() { return this; },
    eq() { return this; },
    maybeSingle() { return Promise.resolve({ data: null, error: null }); }
  };
  const client = {
    auth: {
      getSession: () => Promise.resolve({
        data: { session: { user: { id: "user-without-admin-role" } } },
        error: null
      }),
      signOut: async () => { signOutCalls += 1; }
    },
    from(table) {
      checkedTable = table;
      return accessQuery;
    }
  };
  const context = {
    console,
    localStorage: { getItem: () => null, setItem() {} },
    window: {
      VSTORE_PRODUCTS: [],
      VSTORE_SUPABASE_URL: "https://example.supabase.co",
      VSTORE_SUPABASE_ANON_KEY: "public-key",
      supabase: { createClient: () => client },
      location: { hash: "" }
    },
    document: {
      querySelector: () => null,
      querySelectorAll: () => []
    }
  };

  vm.createContext(context);
  vm.runInContext(read("js/admin.js"), context);
  await new Promise((resolve) => setImmediate(resolve));
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(checkedTable, "admin_users");
  assert.equal(signOutCalls, 1);
});

function cartContext(storage, session) {
  const context = {
    CustomEvent: function CustomEvent(type, options) {
      this.type = type;
      this.detail = options.detail;
    },
    Intl,
    console,
    window: {
      VSTORE_CONFIG: {},
      localStorage: {
        getItem: (key) => storage.get(key) || null,
        setItem: (key, value) => storage.set(key, value),
        removeItem: key => storage.delete(key)
      },
      sessionStorage: {
        getItem: key => session.get(key) || null,
        setItem: (key, value) => session.set(key, value),
        removeItem: key => session.delete(key)
      },
      addEventListener() {},
      dispatchEvent() {},
      setTimeout() {}
    },
    document: {
      readyState: "loading",
      addEventListener() {}
    }
  };

  vm.createContext(context);
  vm.runInContext(read("js/cart.js"), context);
  return context.window.VSTORE_CART;
}

test("legacy top-up identifiers move out of persistent cart and recent orders", () => {
  const topup = {slug:"steam", note:"Логин Steam: test_123", priceValue:100};
  const storage = new Map([
    ["vstore-cart-v1", JSON.stringify([topup])],
    ["vstore-cart-recent-v1", JSON.stringify(topup)]
  ]);
  const session = new Map();
  const cart = cartContext(storage, session);
  assert.equal(cart.getCount(), 1);
  cart.add({slug:"telegram-premium", note:"Username: @test_123", tabOnly:true, priceValue:50});
  cart.add({slug:"discord", priceValue:90});
  assert.equal(cartContext(storage, session).getCount(), 3);
  assert.equal(cartContext(storage, new Map()).getCount(), 1);
  assert.ok(!JSON.stringify([...storage]).includes("test_123"));
});

test("cart merges equal items and calculates totals", () => {
  const cart = cartContext(new Map(), new Map());
  const item = {
    slug: "steam",
    title: "Steam",
    optionName: "1000 ₽",
    priceLabel: "1 150 ₽",
    priceValue: 1150,
    quantity: 1
  };

  assert.equal(cart.add(item), true);
  assert.equal(cart.add(item), true);
  assert.equal(cart.getItems().length, 1);
  assert.equal(cart.getCount(), 2);
  assert.equal(cart.getTotal(), 2300);
});

test("Supabase schema includes editions and admin RLS", () => {
  const schema = read("supabase/schema.sql");
  assert.match(schema, /editions jsonb not null/);
  assert.match(schema, /alter table public\.admin_users enable row level security/);
  assert.match(schema, /using \(\(select public\.is_admin\(\)\)\)/);
  assert.match(schema, /revoke all on public\.admin_users, public\.products, public\.steam_keys/);
  assert.match(schema, /grant select \(user_id\) on public\.admin_users to authenticated/);
});

function customerContext(storage = new Map()) {
  const localStorage = {
    getItem: key => storage.get(key) || null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key)
  };
  const ctx = {
    localStorage,
    sessionStorage: {getItem: () => null},
    window: { addEventListener() {} }, document: { addEventListener() {}, querySelector: () => null }, setInterval() {}
  };
  vm.runInNewContext(read("js/customer.js"),ctx);
  return ctx.window.VSTORE_CUSTOMER;
}

test("customer sync preserves unrelated changes, deletions and the larger guest quantity", () => {
  const { merge } = customerContext();
  const a = {id:"a",quantity:1};
  const b = {id:"b",quantity:3};
  const base = {cart:[a,b],favorites:[{slug:"steam"}],cover:"lilac"};
  const local = {...base,cart:[{...a,quantity:2}, b],favorites:[]};
  const remote = {...base,cart:[a,{id:"c",quantity:1}],cover:"mint"};
  const next = merge(base,local,remote);
  assert.equal(next.cart.length,2);
  assert.equal(next.cart[0].quantity,2);
  assert.equal(next.cart[1].id,"c");
  assert.equal(next.favorites.length,0);
  assert.equal(next.cover,"mint");
  const guest = merge({...base,cart:[]},local,{...base,cart:[{...a,quantity:4}]});
  assert.equal(guest.cart[0].quantity,4);
  assert.throws(()=>merge(base,{...base,cart:Array.from({length:31},(_,i)=>({id:i}))},base),/capacity/);
});

test("customer cache keys isolate guest and signed in users", () => {
  const key = "vstore-cart-v1";
  const storage = new Map([[key,JSON.stringify([{id:"a",quantity:1}])]]);
  assert.equal(customerContext(storage).key(key),key);
  storage.set("vstore-customer-v1",JSON.stringify({user:{id:"alice"}}));
  const first = customerContext(storage);
  assert.ok(storage.has(first.key(key)));
  assert.ok(!storage.has(key));
  storage.set("vstore-customer-v1",JSON.stringify({user:{id:"bob"}}));
  assert.ok(!storage.has(customerContext(storage).key(key)));
});

function productOptions() {
  const context = { window: {}, URL };
  vm.runInNewContext(read("js/product-options.js"), context);
  return context.window.VSTORE_OPTIONS;
}

test("pack comparison includes bonuses and rejects ties, quotes and mixed units", () => {
  const { price, bestValue } = productOptions();
  assert.equal(price("от 1 100 ₽"), 1100);
  assert.equal(price("по запросу"), 0);
  assert.equal(price("100–200 ₽"), 0);
  assert.equal(bestValue([["100 GC","90 ₽"],["500 + 100 GC","500 ₽"]]), 1);
  assert.equal(bestValue([["100 GC","90 ₽"],["500 GC","450 ₽"]]), -1);
  assert.equal(bestValue([["100 GC","90 ₽"],["500 UC","400 ₽"]]), -1);
  assert.equal(bestValue([["50 ⭐","75 ₽"],["100 ⭐","от 120 ₽"]]), -1);
  assert.equal(bestValue([["50 ⭐","75 ₽"],["100 ⭐","по запросу"]]), -1);
  assert.equal(bestValue([["1 месяц","99 ₽"],["1 год","900 ₽"]]), -1);
  assert.equal(bestValue([["100 UC","90 ₽"]]), -1);
});

test("recipient settings can override a single price group without changing the others", () => {
  const { recipient } = productOptions();
  const pubg = loadStaticProducts().find(p => p.slug === "pubg-battlegrounds");
  const [uc, gc] = pubg.prices;
  assert.equal(recipient(pubg.slug, uc), "pubg");
  assert.equal(recipient(pubg.slug, gc), "none");
  assert.equal(recipient(pubg.slug, {...uc,recipient:"none"}), "none");
  assert.equal(recipient("Genshin Impact",gc), "genshin");
  assert.equal(recipient("telegram-premium",gc), "telegram");
  assert.equal(recipient("new-product",{...gc,recipient:"steam"}), "steam");
  assert.equal(recipient("new-product",{...gc,recipient:"password"}), "none");
});

test("different game IDs stay separate and never enter the shared cart or recent purchases", () => {
  const storage = new Map(), session = new Map();
  const cart = cartContext(storage, session);
  const item = {slug:"pubg-battlegrounds",optionName:"660 UC",priceValue:820,quantity:2,tabOnly:true};
  cart.add({...item,note:"ID игрока: 5123456789"});
  cart.add({...item,note:"ID игрока: 5123456788"});
  assert.equal(cart.getItems().length,2);
  assert.equal(cart.getTotal(),3280);
  assert.equal(cart.getRecent(item.slug),null);
  assert.equal(cartContext(storage,session).getCount(),4);
  assert.equal(cartContext(storage,new Map()).getCount(),0);
  assert.ok(!JSON.stringify([...storage]).includes("512345678"));
});

test("variant photos allow local assets and HTTPS while legacy rows keep automatic art", () => {
  const { photoUrl, bestValue } = productOptions();
  const url = "https://example.org/800.webp";
  assert.equal(photoUrl(" " + url), url);
  assert.equal(photoUrl("assets/catalog/fort.jpeg"), "assets/catalog/fort.jpeg");
  for (const value of [undefined, null, {}, "assets/../file", "javascript:x", "data:image/png;base64,abc", "https://user:pass@example.org/"]) {
    assert.equal(photoUrl(value), "");
  }
  assert.equal(bestValue([["60 UC", "90 ₽", null, url], ["600 UC", "820 ₽"]]), 1);
});

test("order polling checks versions first and fetches items only on change", async () => {
  const calls = [];
  let tick;
  let rows = [];
  const query = {
    select(fields) { calls.push(fields); return this; },
    eq() { return this; }, order() { return this; }, limit() { return this; },
    abortSignal() { return { data: rows }; }
  };
  const ctx = {
    window: { addEventListener() {} }, AbortSignal,
    document: { createElement: () => ({
      append() {}, setAttribute() {}, querySelectorAll: () => [], replaceChildren() {}
    }) },
    setInterval(fn) { tick = fn; }
  };
  vm.runInNewContext(read("js/orders.js"),ctx);
  const root = { offsetWidth: 300, replaceChildren() {} };
  const load = ctx.window.VSTORE_ORDERS.historyPanel(root, { from: () => query }, "buyer");
  await load();
  tick();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls.length, 2);
  assert(!calls[1].includes("items"));
  rows = [{ id: "new", status: "new", updated_at: "today" }];
  tick();
  rows = [];
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls.length, 4);
  assert(calls[3].includes("items"));
  root.offsetWidth = 0;
  tick();
  assert.equal(calls.length, 4);
});

test("customer sync coalesces simultaneous tab wake events without delaying edits", async () => {
  const events = {};
  const listen = (name, fn) => { events[name] = fn; };
  let reads = 0;
  const ctx = {
    window: { addEventListener: listen },
    document: { addEventListener: listen, querySelector: () => null },
    localStorage: { getItem: key => key === "vstore-customer-v1" ? '{"user":{"id":"buyer"}}' : null },
    navigator: { locks: { request: async () => { reads++; } } },
    performance, setInterval() {}
  };
  vm.runInNewContext(read("js/customer.js"),ctx);
  events.visibilitychange();
  events.focus();
  events.pageshow({ persisted: true });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(reads, 1);
  await events["vstore:cart-change"]();
  assert.equal(reads, 2);
});

test("storefront excludes hidden regions and editions without reviving empty lists", async () => {
  const hidden = {hidden:true, region:"TR", priceValue:10};
  const visible = {region:"US", priceValue:20, priceLabel:"20 ₽"};
  const window = {VSTORE_SUPABASE_URL:"https://example.test",VSTORE_SUPABASE_ANON_KEY:"test"};
  vm.runInNewContext(read("js/supabase-products.js"), {
    window, URL, AbortController, setTimeout, clearTimeout, console,
    fetch: async url => ({ok:true, json:async () => [[hidden],[hidden,visible],[]].map((rows,i) =>
      ({title:"Test",slug:String(i),regions:rows,editions:rows,price_label:"10 ₽"}))})
  });
  const products = await window.VSTORE_PRODUCTS_READY;
  assert.equal(products.length,2);
  assert.deepEqual(products[0].regions,[visible]);
  const keys = await window.VSTORE_LOAD_KEYS("steam");
  assert.equal(keys.length,2);
  assert.deepEqual(keys[0].editions,[visible]);
  assert.equal(keys[0].price_label,"20 ₽");
});
