const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const test = require("node:test");
const vm = require("node:vm");

async function profile({ user, linkingError, pendingLink, google = true, address = "https://vstorex.com/profile.html" } = {}) {
  const nodes = new Map();
  function find(selector) {
    if (!nodes.has(selector)) nodes.set(selector, {
      hidden: true, dataset: {}, children: [],
      querySelector: child => find(selector + " " + child),
      cloneNode() { return this; }, prepend() {}, focus() {},
      append(node) { this.children.push(node); },
      setAttribute(key, value) { this[key] = value; },
      showModal() { this.open = true; }, close() { this.open = false; }
    });
    return nodes.get(selector);
  }
  const calls = [];
  const auth = {
    async exchangeCodeForSession() { return { error: { code: "bad_code_verifier" } }; },
    async getSession() { return { data: { session: user ? { user } : null } }; },
    async getUser() { return { data: { user } }; },
    async signInWithOAuth(request) { calls.push(request); return { error: null }; },
    async updateUser({ data }) {
      calls.push(data);
      return { data: { user: { ...user, user_metadata: data } } };
    },
    async linkIdentity(request) { calls.push(request); return { error: linkingError }; },
    onAuthStateChange() {}
  };
  const window = {
    addEventListener() {},
    VSTORE_SUPABASE_URL: "https://example.supabase.co",
    VSTORE_CUSTOMER: { owner: user?.id, key: name => name, client: async () => ({ auth }) },
    VSTORE_ORDERS: { historyPanel: (_, api, owner) => () => calls.push(owner) },
    VSTORE_CART: { getTotal: () => 0, getCount: () => 0 },
    VSTORE_FAVORITES: { getCount: () => 0, refresh() {} },
    VSTORE_PRODUCTS: []
  };
  const storage = new Map([["vstore-link", pendingLink]]);
  let index = 0;
  vm.runInNewContext(readFileSync(require.resolve("../js/profile.js"), "utf8"), {
    history: { replaceState() {} }, window, URL, URLSearchParams, AbortSignal, location: Object.assign(new URL(address), {replace: value => calls.push(value)}),
    Image: class {},
    sessionStorage: { getItem: key => storage.get(key), setItem: (key,value) => storage.set(key,value), removeItem: key => storage.delete(key) },
    document: { createElement: tag => find(tag + index++), addEventListener() {}, querySelector: find, documentElement: { classList: { contains: () => false } } },
    fetch: async url => {
      calls.push(String(url));
      return { ok: true, json: async () => ({ external: { google } }) };
    }
  });
  await new Promise(resolve => setImmediate(resolve));
  if (!user) assert.equal(calls.shift(), "https://example.supabase.co/auth/v1/settings");
  return { find, calls };
}

test("Telegram sign-in works independently of the built-in Google setting", async () => {
  const { find, calls } = await profile({ google: false });
  assert.equal(find("#login").hidden, true);
  assert.equal(find("#login-telegram").hidden, false);
  await find("#login-telegram").onclick();
  assert.equal(calls[0].provider, "custom:telegram");
  assert.equal(calls[0].options.redirectTo, "https://vstorex.com/profile.html");
});

test("local login moves to the allowed origin before creating a verifier", async () => {
  const { find, calls } = await profile({ address: "http://localhost:5500/profile.html" });
  await find("#login-telegram").onclick();
  assert.deepEqual(calls, ["http://127.0.0.1:5500/profile.html"]);
});

test("failed callback shows a recovery hint and allows Google retry", async () => {
  const { find, calls } = await profile({ address: "https://vstorex.com/profile.html?code=test" });
  assert.match(find("#status").textContent, /одном браузере/);
  await find("#login").onclick();
  assert.equal(calls[0].provider, "google");
});

test("email-less Telegram profile shows the handle and opens orders by Supabase user ID", async () => {
  const user = { id: "buyer", app_metadata: { provider: "custom:telegram" },
    identities: [{ provider: "custom:telegram", identity_data: { name: "Ирина", preferred_username: "buyer_example" } }] };
  const { find, calls } = await profile({ user });
  assert.equal(find("h1").textContent, "Ирина");
  assert.equal(find("#status").textContent, "@buyer_example · Telegram");
  assert.equal(find(".sign-in").hidden, true);
  assert.deepEqual(calls, ["buyer"]);
});

test("avatar selection ignores unknown images and persists only a local character ID", async () => {
  const user = { id: "buyer", user_metadata: { vstore_avatar: "../other", avatar_url: "https://lh3.googleusercontent.com/photo" } };
  const { find, calls } = await profile({ user });
  assert.equal(find(".portrait img").src, "assets/avatars/pixel.svg");
  find(".portrait").onclick();
  const choices = find("#avatars .avatar-grid").children;
  assert.equal(choices.length, 9);
  for (const choice of choices) {
    const src = choice.children[0].src;
    assert.match(src, /^assets\/avatars\/[a-z]+\.svg$/);
    assert.match(readFileSync(require.resolve("../" + src), "utf8"), /^<svg/);
  }
  choices.find(choice => choice.dataset.avatar === "nova").onclick();
  assert.equal(find(".portrait img").src, "assets/avatars/pixel.svg");
  await find("#avatars .apply-avatar").onclick();
  assert.equal(calls[1].vstore_avatar, "nova");
  assert.equal(find(".portrait img").src, "assets/avatars/nova.svg");
  const restored = await profile({ user: { ...user, user_metadata: calls[1] } });
  assert.equal(restored.find(".portrait img").src, "assets/avatars/nova.svg");
});

test("linking uses the existing profile and reports disabled manual linking", async () => {
  const user = { id: "buyer", identities: [{ provider: "google" }] };
  const { find, calls } = await profile({ user, linkingError: { code: "manual_linking_disabled" } });
  assert.equal(find("#provider-google button").hidden, true);
  const link = find("#provider-telegram button");
  assert.equal(link.hidden, false);
  await link.onclick();
  assert.equal(calls[1].provider, "custom:telegram");
  assert.equal(calls[1].options.redirectTo, "https://vstorex.com/profile.html");
  assert.match(find("#link-message").textContent, /отключена/);
  assert.equal(link.disabled, false);
});

test("a conflicting or cancelled link keeps the current order history", async () => {
  const user = { id: "buyer", identities: [{ provider: "custom:telegram" }] };
  for (const [reason, expected] of [["identity_already_exists", /другом профиле/], ["access_denied", /отменена/]]) {
    const address = "https://vstorex.com/profile.html#error=access_denied&error_code=" + reason;
    const { find, calls } = await profile({ user, pendingLink: "google", address });
    assert.match(find("#link-message").textContent, expected);
    assert.equal(find("#logins").open, true);
    assert.deepEqual(calls, ["buyer"]);
  }
});
