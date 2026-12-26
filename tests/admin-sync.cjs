// Browser integration test. Supabase requests are intercepted in both sessions.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const user = { id: crypto.randomUUID(), email: "a@b.com" };
let stamp = 0,
  imports = 0;
const version = () => new Date(1790000000000 + stamp++).toISOString();
const db = {
  products: [
    {
      title: "Fortnite",
      slug: "fortnite",
      category: "Игры",
      price_from: "199 ₽",
      image: "favicon.svg",
      prices: [
        {
          title: "VC",
          rows: [["800", "199 ₽", null, "assets/avatars/nova.svg"]],
        },
      ],
      id: crypto.randomUUID(),
      updated_at: version(),
    },
  ],
  steam_keys: [
    {
      title: "Halo",
      region: "Global",
      platform: "steam",
      id: crypto.randomUUID(),
      updated_at: version(),
    },
  ],
};
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    async function start() {
      const p = await b.newPage({ viewport: { width: 1366, height: 840 } });
      p.setDefaultTimeout(4000);
      p.on("pageerror", console.error);
      p.on("dialog", (d) => d.accept());
      await p.route(/^https:/, async (r) => {
        let req = r.request(),
          url = new URL(req.url()),
          name = url.pathname.split("/").pop();
        if (url.hostname === "cdn.jsdelivr.net")
          return process.env.SUPABASE_SDK_PATH
            ? r.fulfill({
                path: process.env.SUPABASE_SDK_PATH,
                headers: { "Access-Control-Allow-Origin": "*" },
                contentType: "text/javascript",
              })
            : r.continue();
        if (!url.hostname.endsWith(".supabase.co")) return r.abort();
        let json =
          {
            token: {
              user,
              access_token: "token",
              refresh_token: "testing",
              expires_in: 3600,
              token_type: "bearer",
            },
            admin_users: { user_id: user.id },
            ...db,
          }[name] || [];
        if (db[name] && ["PATCH", "DELETE"].includes(req.method())) {
          const row = db[name][0];
          assert.equal(url.searchParams.get("id"), "eq." + row.id);
          assert(url.searchParams.has("updated_at"));
          if (url.searchParams.get("updated_at") !== "eq." + row.updated_at)
            json = [];
          else if (req.method() === "PATCH") {
            Object.assign(row, req.postDataJSON(), { updated_at: version() });
            json = [row];
          } else json = db[name].splice(0, 1);
        }
        if (db[name] && req.method() === "POST") {
          if (!Array.isArray(req.postDataJSON())) {
            const copy = { ...req.postDataJSON(), id: crypto.randomUUID(), updated_at: version() };
            db[name].push(copy);
            return r.fulfill({ json: [copy] });
          }
          assert.match(req.headers().prefer, /resolution=ignore-duplicates/);
          imports++;
          json = [];
        }
        return r.fulfill({ json });
      });
      await p.goto(
        (process.env.TEST_ORIGIN || "http://localhost:8274") + "/admin.html",
      );
      await p.fill("input[name=email]", user.email);
      await p.fill("input[name=password]", "testing");
      await p.click("[data-login-form] button");
      await p.waitForSelector(".admin-product");
      return p;
    }
    const a = await start(),
      c = await start();
    const sync = (p) =>
      p.evaluate(() => window.dispatchEvent(new Event("focus")));
    const title = "input[name=title]",
      save = "[data-product-form] [type=submit]";
    await c.fill(title, "draft");
    await a.fill(title, "new name");
    await a.click(save);
    await a.waitForSelector('[data-save-status]:text-is("Сохранено")');
    await c.click(save);
    await c.waitForSelector("[data-conflict]:visible");
    assert.equal(await c.inputValue(title), "draft");
    assert.equal(db.products[0].title, "new name");
    assert.equal(
      db.products[0].prices[0].rows[0][3],
      "assets/avatars/nova.svg",
    );
    await c.click("[data-reload-record]:visible");
    await c.waitForFunction(
      () => document.querySelector("[name=title]").value === "new name",
    );
    db.products[0].title = "remote";
    db.products[0].updated_at = version();
    await sync(c);
    await c.waitForFunction(
      () => document.querySelector("[name=title]").value === "remote",
    );
    await c.fill(title, "draft2");
    db.products[0].title = "remote2";
    db.products[0].updated_at = version();
    await sync(c);
    await c.waitForSelector("[data-conflict]:visible");
    assert.equal(await c.inputValue(title), "draft2");
    await a.click("[data-delete-product]");
    await a.waitForSelector("[data-conflict]:visible");
    assert.equal(db.products.length, 1);
    await a.click("[data-products-panel] summary");
    await a.click("[data-import-products]");
    await a.waitForFunction(
      () => document.querySelector("[name=title]").value === "remote2",
    );
    assert.equal(imports, 1);
    await a.click("[data-admin-tab=steam]");
    await a.waitForSelector("[data-steam-list] button");
    await a.fill("[name=keyTitle]", "Halo2");
    db.steam_keys[0].updated_at = version();
    await a.click("[data-steam-form] [type=submit]");
    await a.waitForSelector("[data-conflict]:visible");
    assert.equal(db.steam_keys[0].title, "Halo");
    const d = await start();
    await d.click("[data-copy-record]:visible");
    assert.equal(await d.isChecked("[name=active]"), false);
    assert.notEqual(await d.inputValue("[name=slug]"), "fortnite");
    await d.fill(title, "Fortnite Plus");
    await d.click("[data-page=prices]:visible");
    await d.click(".row-copies .copy-action:first-child");
    const rows = d.locator("[data-price-row]");
    assert.equal(await rows.count(), 2);
    const second = rows.nth(1);
    await second.locator("[data-price-name]").fill("2400");
    await second.locator("[data-price-value]").fill("550 ₽");
    await second.locator("[data-price-image]").fill("");
    await second.locator("[data-repeat-photo]").click();
    assert.equal(await second.locator("[data-price-image]").inputValue(), "assets/avatars/nova.svg");
    for (const width of [320, 390, 768, 1366]) {
      await d.setViewportSize({ width, height: 800 });
      assert(await d.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    await d.click(save);
    await d.waitForSelector('[data-save-status]:text-is("Сохранено")');
    assert.equal(db.products.length, 2);
    assert.equal(db.products[0].prices[0].rows.length, 1);
    assert.equal(db.products[1].active, false);
    assert.deepEqual(db.products[1].prices[0].rows[1], ["2400", "550 ₽", null, "assets/avatars/nova.svg"]);
    await rows.first().locator("input[type=file]").setInputFiles("assets/catalog/fort.jpeg");
    await rows.first().locator(".row-copies .copy-action").first().click();
    await rows.first().getByText("Убрать").click();
    assert.equal(await second.locator("input[type=file]").evaluate(el => el.files.length), 1);
    await d.click("[data-admin-tab=steam]");
    await d.click("[data-copy-record]:visible");
    await d.click("[data-page=editions]");
    await d.click("[data-steam-edition] .copy-action");
    assert.equal(await d.locator("[data-steam-edition]").count(), 2);
    assert.equal(await d.isChecked("[name=keyActive]"), false);
    console.log(
      "PASS 2 sessions: stale writes, stale delete, drafts, reload, automatic refresh, import, Steam, variant photo, duplicate drafts and rows",
    );
  } finally {
    await b.close();
  }
})();
