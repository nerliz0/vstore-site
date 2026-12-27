// Browser integration test. Supabase requests are intercepted in both sessions.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const user = { id: crypto.randomUUID(), email: "a@b.com" };
let stamp = 0,
  imports = 0;
const removedId = crypto.randomUUID();
const version = () => new Date(1790000000000 + stamp++).toISOString();
const db = {
  products: [
    {
      title: "Fortnite",
      slug: "fortnite",
      active: true,
      sort_order: 10,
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
    async function start(hash = "#products") {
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
        if (name === "admin_heartbeat")
          return r.fulfill({
            json: [
              {
                user_id: "peer",
                editing: db.products[0].id,
                label: "partner@example.com",
              },
            ],
          });
        if (name === "admin_product_batch") {
          db.products[0].active = req.postDataJSON().batch[0].active;
          db.products[0].updated_at = version();
          return r.fulfill({ json: 1 });
        }
        if (name === "variant-photos")
          return r.fulfill({ json: [{ name: "test.webp" }] });
        if (name === "test.webp")
          return r.fulfill({
            path: "assets/catalog/fort.jpeg",
            contentType: "image/jpeg",
          });
        if (name === "catalog_history") {
          if (
            url.searchParams.has("action") ||
            url.searchParams.get("id") === "eq.2"
          ) {
            const deleted = {
              id: 2,
              record_id: removedId,
              title: "Deleted",
              author: user.email,
              happened_at: version(),
              action: "DELETE",
              entity: "products",
              changed: ["title"],
              previous: {
                ...db.products[0],
                id: removedId,
                title: "Deleted",
                slug: "deleted",
                active: true,
              },
            };
            return r.fulfill({
              json: url.searchParams.has("id")
                ? deleted
                : db.products.some((p) => p.id === removedId)
                  ? []
                  : [deleted],
            });
          }
          const entry = {
            id: 1,
            record_id: db.products[0].id,
            author: "partner@example.com",
            title: "Fortnite",
            changed: ["title"],
            changes: { title: "Fortnite" },
            previous: { ...db.products[0], title: "Old Fortnite" },
            action: "UPDATE",
            entity: "products",
            happened_at: version(),
          };
          return r.fulfill({
            json: url.searchParams.has("id") ? entry : [entry],
          });
        }
        if (req.method() === "HEAD")
          return r.fulfill({
            headers: {
              "content-range": "0-1/2",
              "access-control-expose-headers": "content-range",
            },
          });
        if (db[name] && req.method() === "GET" && url.searchParams.has("id"))
          return r.fulfill({
            json: db[name].filter(
              (item) => url.searchParams.get("id") === "eq." + item.id,
            ),
          });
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
            const copy = {
              ...req.postDataJSON(),
              id: req.postDataJSON().id || crypto.randomUUID(),
              updated_at: version(),
            };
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
        (process.env.TEST_ORIGIN || "http://localhost:8274") +
          "/admin.html" +
          hash,
      );
      await p.fill("input[name=email]", user.email);
      await p.fill("input[name=password]", "testing");
      await p.click("[data-login-form] button");
      await p.waitForSelector(hash ? ".admin-product" : ".ws-stats");
      return p;
    }
    {
      const original = structuredClone(db.products);
      const d = await start("");
      const tab = (key) => d.click("[data-admin-tab=" + key + "]");
      await d.waitForSelector(".ws-event");
      for (const width of [320, 390, 768, 1024, 1366]) {
        await d.setViewportSize({ width, height: 820 });
        assert(
          await d.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
      }
      await tab("finance");
      await d.waitForSelector(".fin-kpis");
      assert.equal(await d.locator(".fin-bar").count(), 7);
      await tab("history");
      await d.click(".ws-event");
      await d.waitForSelector(".ws-diff");
      await d.click("#dialog-content .admin-button");
      await d.waitForSelector("#admin-dialog", { state: "hidden" });
      assert.equal(db.products[0].title, "Old Fortnite");
      await d.getByRole("button", { name: "Корзина", exact: true }).click();
      await d.locator(".ws-event").filter({ hasText: "Deleted" }).click();
      await d.getByRole("button", { name: "Вернуть скрытым" }).click();
      await d.waitForSelector("text=Корзина пуста");
      assert.equal(db.products.find((p) => p.id === removedId).active, false);
      await tab("products");
      await d.waitForFunction(
        () => document.querySelector("[name=title]").value === "Old Fortnite",
      );
      await d.click("[data-batch]");
      await d.click(".ws-state");
      await d.click("#dialog-content .admin-button");
      await d.waitForFunction(
        () => document.querySelector("[name=active]").checked === false,
      );
      await d.click("[data-page=prices]:visible");
      await d.click("[data-add-region]");
      await d.fill("[data-region-name]", "Турция");
      const region = d.locator("[data-region]");
      for (const edition of ["Essential","Ultimate"]) {
        await region.getByText("+ Издание", {exact:true}).click();
        const group = region.locator("[data-edition]").last();
        await group.locator("[data-group-title]").fill(edition);
        await group.locator("[data-price-name]").fill("1 месяц");
        await group.locator("[data-price-value]").fill("500 ₽");
      }
      await region.locator("[data-edition] .group-tools [aria-label=Выше]").last().click();
      await d.click("[data-fold-all]");
      assert.equal(await d.locator("[data-price-row]:visible").count(),0);
      await d.click("[data-expand-all]");
      await d.getByText("Скрыть регион", {exact:true}).click();
      await d.click("[data-product-form] [type=submit]");
      await d.waitForSelector('[data-save-status]:text-is("Сохранено")');
      assert.equal(db.products[0].regions[0].hidden,true);
      assert.deepEqual(db.products[0].regions[0].prices.map(g=>[g.title,g.edition]),[["Ultimate",true],["Essential",true]]);
      await d.click("[data-page=prices]:visible");
      await d.getByText("Показать регион", {exact:true}).click();
      await d.locator("[data-region]").getByText("Удалить регион").click();
      await d.click("[data-adjust]");
      await d.click("#dialog-content .admin-button");
      assert.equal(await d.inputValue("[data-price-value]"), "209 ₽");
      await d.click(".group-tools .copy-action");
      assert.equal(await d.locator("[data-price-group]").count(), 2);
      assert.equal(
        await d.locator("[data-price-image]").last().inputValue(),
        "assets/avatars/nova.svg",
      );
      await d.locator(".group-tools [aria-label=Выше]").last().click();
      assert.match(await d.inputValue("[data-group-title]"), /копия/);
      // Both handles must be visible before pressing the mouse button.
      const handles = d.locator(".group-tools [draggable]");
      await handles
        .first()
        .evaluate((node) => node.scrollIntoView({ block: "start" }));
      await handles.first().dragTo(handles.last());
      assert.equal(await d.inputValue("[data-group-title]"), "VC");
      await d.locator(".price-photo .copy-action").first().click();
      await d.click(".ws-photo");
      assert.match(await d.inputValue("[data-price-image]"), /variant-photos/);
      await d.waitForSelector(".peer:visible");
      for (const width of [320, 390, 768, 1024, 1366]) {
        await d.setViewportSize({ width, height: 820 });
        if (width === 320) {
          if (await d.isVisible("[data-products-list]")) {
            await d.locator("[data-products-list] button").first().click();
            await d.click("[data-page=prices]:visible");
          }
        }
        assert(
          await d.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
      }
      await tab("media");
      await d.waitForSelector(".ws-photo");
      console.log(
        "PASS dashboard, rollback, trash, bulk visibility, prices, group copy, move, photo library, presence",
      );

      await d.close();
      db.products = original;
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
    assert.equal(
      await second.locator("[data-price-image]").inputValue(),
      "assets/avatars/nova.svg",
    );
    for (const width of [320, 390, 768, 1366]) {
      await d.setViewportSize({ width, height: 800 });
      assert(
        await d.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    await d.click(save);
    await d.waitForSelector('[data-save-status]:text-is("Сохранено")');
    assert.equal(db.products.length, 2);
    assert.equal(db.products[0].prices[0].rows.length, 1);
    assert.equal(db.products[1].active, false);
    assert.deepEqual(db.products[1].prices[0].rows[1], [
      "2400",
      "550 ₽",
      null,
      "assets/avatars/nova.svg",
    ]);
    await rows
      .first()
      .locator("input[type=file]")
      .setInputFiles("assets/catalog/fort.jpeg");
    await rows.first().locator(".row-copies .copy-action").first().click();
    await rows.first().getByText("Убрать").click();
    assert.equal(
      await second
        .locator("input[type=file]")
        .evaluate((el) => el.files.length),
      1,
    );
    await d.click("[data-admin-tab=steam]");
    await d.click("[data-copy-record]:visible");
    await d.click("[data-page=editions]");
    await d.getByText("Скрыть издание", {exact:true}).click();
    await d.getByText("Показать издание", {exact:true}).click();
    await d.getByText("Дублировать издание", {exact:true}).click();
    assert.equal(await d.locator("[data-steam-edition]").count(), 2);
    assert.equal(await d.isChecked("[name=keyActive]"), false);
    console.log(
      "PASS 2 sessions: stale writes, stale delete, drafts, reload, automatic refresh, import, Steam, variant photo, duplicate drafts and rows",
    );
  } finally {
    await b.close();
  }
})();
