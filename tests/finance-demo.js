// Standalone in-memory fixture. No SDK, sessions, storage or network.
(() => {
  const { mount, dateKey, shift } = window.VSTORE_FINANCE;
  const today = dateKey(Date.now());
  const products = [
    ["Xbox Game Pass", "США", "Essential · 3 месяца", 1890, 1340],
    ["Fortnite", "", "2400 V-Bucks", 1200, 850],
    ["Steam", "Global", "ARC Raiders", 2450, 2080],
    ["App Store", "Турция", "500 TRY", 1290, 990],
    ["PUBG Mobile", "", "660 UC", 820, 670],
  ];
  const sales = [];
  function sale(day, index, pending = false, extra = false) {
    const who = index % 2;
    const basket = extra
      ? [products[index % 5], products[(index + 1) % 5]]
      : [products[index % 5]];
    sales.push({
      order_id: crypto.randomUUID(),
      manager_id: String(who),
      manager: ["Илья", "Максим"][who],
      completed_at:
        shift(today, -day) +
        "T" +
        String(18 - (sales.length % 9)).padStart(2, "0") +
        ":00:00Z",
      items: basket.map(([title, region, option, price], i) => ({
        title,
        region,
        option,
        price,
        quantity: i + 1,
      })),
      actual: pending
        ? null
        : basket.map(([, , , price, cost]) => ({
            price: price * 100,
            cost: cost * 100,
          })),
      fee: pending ? 0 : 4500,
      revision: 0,
    });
  }
  sale(0, 0, true);
  sale(1, 2, true, true);
  for (let day = 0; day < 30; day++) {
    for (let i = 0; i < [4, 2, 6, 3, 1, 5, 3][day % 7]; i++)
      sale(day, day + i, false, i === 2);
  }
  const expenses = ["Реклама в Telegram", "Дизайн карточек"].map((note, i) => ({
    id: crypto.randomUUID(),
    note,
    spent_on: shift(today, i ? -4 : -1),
    amount: i ? 100000 : 32000,
    revision: 0,
    voided: false,
  }));
  mount(document.querySelector("#workspace"), {
    from(name) {
      const rows = name === "finance_sales" ? sales : expenses;
      const checks = [];
      let patch, insert;
      const matches = (row) => checks.every((check) => check(row));
      const time = (row) => Date.parse(row.completed_at || row.spent_on);
      return {
        select() {
          return this;
        },
        order() {
          return this;
        },
        eq(k, v) {
          checks.push((r) => r[k] === v);
          return this;
        },
        gte(k, v) {
          checks.push((r) => Date.parse(r[k]) >= Date.parse(v));
          return this;
        },
        lt(k, v) {
          checks.push((r) => Date.parse(r[k]) < Date.parse(v));
          return this;
        },
        range(lo, hi) {
          // Exercise pagination even when the API caps a response at 20 rows.
          const result = rows.filter(matches);
          return {
            count: result.length,
            data: structuredClone(
              result
                .sort((a, b) => time(b) - time(a))
                .slice(lo, Math.min(hi + 1, lo + 20)),
            ),
          };
        },
        update(data) {
          patch = data;
          return this;
        },
        insert(data) {
          insert = data;
          return this;
        },
        maybeSingle() {
          if (insert) {
            const row = { ...insert, revision: 0, voided: false };
            rows.push(row);
            return { data: row };
          }
          const row = rows.find(matches);
          if (row) Object.assign(row, patch);
          return { data: row };
        },
      };
    },
  });
})();
