const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const window = {};
vm.runInNewContext(fs.readFileSync("js/finance.js", "utf8"), { window });
const { dateKey, shift, cents, calculate, report } = window.VSTORE_FINANCE;
const sale = {
  completed_at: "2026-12-31T21:05:00Z",
  manager: "Максим",
  manager_id: "1",
  items: [
    { title: "Xbox", region: "США", option: "1 мес", quantity: 2 },
    { title: "Xbox", region: "Турция", option: "1 мес", quantity: 1 },
  ],
  actual: [
    { price: 10000, cost: 8000 },
    { price: 10000, cost: 12000 },
  ],
  fee: 101,
};
test("Moscow dates across midnight and the year boundary", () => {
  assert.equal(dateKey("2026-12-31T20:59:59Z"), "2026-12-31");
  assert.equal(dateKey(sale.completed_at), "2027-01-01");
  assert.equal(shift("2027-01-01", -1), "2026-12-31");
});
test("parse rubles without rounding invalid decimals or accepting negative costs", () => {
  assert.equal(cents(" 1 200,50 "), 120050);
  assert.equal(cents("0.1"), 10);
  assert.equal(cents("0"), 0);
  for (const s of ["", "-2", "0.001", "1,5.2", "1 2", "1e4", "10000000000"])
    assert.equal(cents(s), null);
});
test("per-unit prices and costs, commission in whole kopecks, negative profit", () => {
  const { row, lines } = calculate(sale);
  assert.equal(row.revenue, 30000);
  assert.equal(row.cost, 28000);
  assert.equal(row.profit, 1899);
  assert.equal(lines[0].fee, 67);
  assert.equal(lines[1].fee, 34);
  assert.equal(lines[1].profit, -2034);
  assert.equal(lines[0].profit + lines[1].profit, row.profit);
  const free = calculate({
    ...sale,
    actual: [
      { price: 0, cost: 1 },
      { price: 0, cost: 1 },
    ],
  });
  assert.equal(free.row.profit, -104);
  assert.equal(free.lines[0].fee + free.lines[1].fee, 101);
});
test("isolate reporting period, exclude pending and voids, split variants by region and managers by identity", () => {
  const day = "2027-01-01";
  const { summary, days, team, products, variants } = report(
    [
      sale,
      { ...sale, manager_id: "2" },
      { ...sale, actual: null },
      { ...sale, completed_at: "2027-01-01T21:00:00Z" },
    ],
    [
      { spent_on: day, amount: 4000 },
      { spent_on: day, amount: 900, voided: true },
      { spent_on: "2026-12-31", amount: 700 },
    ],
    day,
    day,
  );
  assert.equal(summary.count, 2);
  assert.equal(summary.profit, -202);
  assert.equal(days.get(day).profit, -202);
  assert.equal(team.length, 2);
  assert.equal(team[0].profit, 1899);
  assert.equal(products.length, 1);
  assert.equal(products[0].count, 6);
  assert.equal(products[0].profit, 3798);
  assert.equal(variants.length, 2);
  assert.match(variants[0].name, /США/);
  assert.equal(variants[1].profit, -4068);
});
