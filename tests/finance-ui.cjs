const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage();
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(4000);
    await p.goto(
      (process.env.TEST_ORIGIN || "http://localhost:8274") +
        "/tests/finance-demo.html",
    );
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    const profit = async () =>
      Number(
        (await p.locator(".fin-kpis strong").first().innerText())
          .replace(/[\s₽]/g, "")
          .replace(",", "."),
      );
    await p.locator(".fin-kpis").waitFor();
    for (const width of [1366, 1024, 768, 390, 320]) {
      await p.setViewportSize({ width, height: 900 });
      if (process.env.SCREENSHOTS)
        await p.screenshot({ path: "/tmp/finance-" + width + ".png" });
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
      await click("30 дней");
      assert.equal(await p.locator(".fin-bar").count(), 30);
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
      await click("7 дней");
    }
    await click("Варианты");
    assert.equal(await p.locator(".fin-rank").count(), 5);
    await click("Продажи · 24");
    await click("Далее →");
    await click("Далее →");
    assert.equal(await p.locator(".fin-entry").count(), 4);
    await click("Проверить · 2");
    await click("Менеджеры");
    assert.equal(await p.locator(".fin-rank").count(), 2);
    await click("Выручка");
    await click("Прибыль");
    const initial = await profit();
    await p.locator(".fin-entry").first().click();
    await p.locator(".fin-line button").first().click();
    await p.locator(".fin-modal input").last().fill("1,50");
    if (process.env.SCREENSHOTS)
      await p.screenshot({ path: "/tmp/finance-dialog.png" });
    assert(
      await p
        .locator("dialog")
        .evaluate((n) => n.scrollWidth === n.clientWidth),
    );
    await click("Включить в отчёт");
    assert.equal(await profit(), initial + 548.5);
    await click("+ Расход");
    await p.getByLabel("На что потратили").fill("Тест");
    await p.getByLabel("Сумма, ₽").fill("123");
    await click("Сохранить расход");
    assert.equal(await profit(), initial + 425.5);
    await p.getByText("Тест", { exact: true }).click();
    p.once("dialog", (d) => d.accept());
    await click("Исключить расход");
    await p.locator("dialog").waitFor({ state: "detached" });
    assert.equal(await profit(), initial + 548.5);
    await click("День");
    assert.equal(await p.locator(".fin-bar").count(), 1);
    assert.deepEqual(errors, []);
    console.log(
      "PASS finance controls, responsive layout, confirmation, expenses",
    );
  } finally {
    await browser.close();
  }
})();
