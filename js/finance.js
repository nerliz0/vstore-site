(function () {
  "use strict";
  const dayMs = 86400000;
  const dateKey = (time) =>
    new Date(new Date(time).getTime() + 3 * 3600000).toISOString().slice(0, 10);
  const shift = (key, n) =>
    new Date(Date.parse(key) + n * dayMs).toISOString().slice(0, 10);
  const short = (key) => key.slice(8) + "." + key.slice(5, 7);
  const money = (n) =>
    (n / 100).toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " ₽";
  const number = (id) =>
    "№" + id.replaceAll("-", "").slice(0, 12).toUpperCase();
  const margin = (net, revenue) =>
    revenue
      ? ((100 * net) / revenue).toLocaleString("ru-RU", {
          maximumFractionDigits: 1,
        }) + " %"
      : "—";
  const units = (value) =>
    value == null ? "" : String(value / 100).replace(".", ",");
  function cents(input) {
    const value = input.trim();
    if (
      !/^(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[.,]\d{1,2})?$/.test(value)
    )
      return null;
    const m = /^(\d{1,10})(?:[.,](\d{1,2}))?$/.exec(
      value.replace(/[ \u00a0\u202f]/g, ""),
    );
    return m ? Number(m[1]) * 100 + Number((m[2] || "").padEnd(2, "0")) : null;
  }
  function totals() {
    return { revenue: 0, cost: 0, profit: 0, fee: 0, other: 0, count: 0 };
  }
  function add(to, row) {
    for (const k of Object.keys(totals())) to[k] += row[k];
  }
  function calculate(sale) {
    const row = totals();
    const lines = sale.items.map((item, i) => {
      const { price, cost } = sale.actual[i];
      const line = {
        ...totals(),
        revenue: price * item.quantity,
        cost: cost * item.quantity,
        count: item.quantity,
      };
      add(row, line);
      return line;
    });
    row.count = 1;
    row.fee = sale.fee;
    row.profit = row.revenue - row.cost - row.fee;
    // Allocate whole kopecks by cumulative sales share. Zero revenue splits equally.
    let cumulative = 0,
      allocated = 0;
    const denominator = BigInt(row.revenue || lines.length);
    for (const line of lines) {
      cumulative += row.revenue ? line.revenue : 1;
      const through = Number(
        (BigInt(sale.fee) * BigInt(cumulative) + denominator / 2n) /
          denominator,
      );
      line.fee = through - allocated;
      allocated = through;
      line.profit = line.revenue - line.cost - line.fee;
    }
    return { row, lines };
  }
  function report(sales, expenses, from, to) {
    const summary = totals(),
      days = new Map(),
      products = new Map(),
      variants = new Map(),
      team = new Map();
    for (let d = from; d <= to; d = shift(d, 1)) days.set(d, totals());
    const accumulate = (map, key, name, row) => {
      if (!map.has(key)) map.set(key, { ...totals(), name });
      add(map.get(key), row);
    };
    for (const sale of sales) {
      const day = days.get(dateKey(sale.completed_at));
      if (!day || !sale.actual) continue;
      const { row, lines } = calculate(sale);
      add(summary, row);
      add(day, row);
      accumulate(team, sale.manager_id, sale.manager, row);
      lines.forEach((line, i) => {
        const { title, region, option } = sale.items[i];
        const parts = [title, region, option];
        accumulate(
          variants,
          JSON.stringify(parts),
          parts.filter(Boolean).join(" · "),
          line,
        );
        accumulate(products, title, title, line);
      });
    }
    for (const expense of expenses) {
      const day = days.get(expense.spent_on);
      if (!day || expense.voided) continue;
      for (const row of [summary, day]) {
        row.other += expense.amount;
        row.profit -= expense.amount;
      }
    }
    const ranked = (map) =>
      [...map.values()].sort((a, b) => b.profit - a.profit);
    return {
      summary,
      days,
      products: ranked(products),
      variants: ranked(variants),
      team: ranked(team),
    };
  }

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }
  function button(text, click, cls = "") {
    const b = el("button", cls, text);
    b.type = "button";
    b.onclick = click;
    return b;
  }
  function field(text, input) {
    const label = el("label", "", text);
    label.append(input);
    return label;
  }
  function segmented(entries, value, change) {
    const nav = el("div", "fin-switch");
    for (const [key, text] of entries) {
      const option = button(text, () => change(key));
      option.setAttribute("aria-pressed", String(key === value));
      nav.append(option);
    }
    return nav;
  }
  function chart(days, metric) {
    const entries = [...days];
    const values = entries.map(([, row]) => row[metric]);
    const max = Math.max(1, ...values),
      min = Math.min(0, ...values);
    const y = (n) => (100 * (max - n)) / (max - min);
    const box = el("div", "fin-chart");
    const detail = el("strong", "fin-point");
    const plot = el("div", "fin-plot");
    const zero = el("i", "fin-zero");
    zero.style.top = y(0) + "%";
    plot.append(zero);
    const ticks = el("div", "fin-ticks");
    const columns = [];
    function highlight(i) {
      columns.forEach((col, j) => col.classList.toggle("marked", j === i));
      detail.textContent = short(entries[i][0]) + " · " + money(values[i]);
    }
    entries.forEach(([date], i) => {
      const col = button("", () => highlight(i), "fin-bar");
      col.onfocus = col.onmouseenter = () => highlight(i);
      col.setAttribute("aria-label", short(date) + " · " + money(values[i]));
      const bar = el("i", values[i] < 0 ? "negative" : "");
      bar.style.top = Math.min(y(0), y(values[i])) + "%";
      bar.style.height = Math.abs(y(values[i]) - y(0)) + "%";
      if (values[i] === 0) bar.className = "empty";
      col.append(bar);
      plot.append(col);
      columns.push(col);
      const step = entries.length <= 7 ? 1 : Math.ceil(entries.length / 5);
      ticks.append(
        el(
          "small",
          "",
          i === entries.length - 1 ||
            (i % step === 0 && entries.length - 1 - i >= step / 2)
            ? short(date)
            : "",
        ),
      );
    });
    highlight(entries.length - 1);
    plot.onmouseleave = () => highlight(entries.length - 1);
    box.append(detail, plot, ticks);
    return box;
  }

  // Fetch only the requested period. No timers and no financial cache in localStorage.
  async function fetchRows(client, expenses, from, to) {
    const rows = [];
    const date = expenses ? "spent_on" : "completed_at";
    const id = expenses ? "id" : "order_id";
    const fields = expenses
      ? "id,spent_on,note,amount,revision"
      : "order_id,completed_at,manager_id,manager,items,actual,fee,revision";
    const size = 200;
    let total;
    for (;;) {
      let query = client
        .from(expenses ? "finance_expenses" : "finance_sales")
        .select(fields, { count: "exact" });
      if (expenses) query = query.eq("voided", false);
      const suffix = expenses ? "" : "T00:00:00+03:00";
      const { data, error, count } = await query
        .gte(date, from + suffix)
        .lt(date, shift(to, 1) + suffix)
        .order(date, { ascending: false })
        .order(id)
        .range(rows.length, rows.length + size - 1);
      if (error) throw error;
      // Avoid double counting when another manager adds a record between pages.
      if (total !== undefined && count !== total)
        throw new Error("Period changed");
      total = count;
      rows.push(...data);
      if (total == null ? data.length < size : rows.length === total) {
        if (new Set(rows.map((row) => row[id])).size !== rows.length)
          throw new Error("Period changed");
        return rows;
      }
      if (!data.length || (total != null && rows.length > total))
        throw new Error("Incomplete period");
    }
  }
  function mount(root, client) {
    const ui = el("section", "finance");
    root.replaceChildren(ui);
    let to = dateKey(Date.now()),
      period = 7,
      metric = "profit",
      ranking = "products",
      section = "pending",
      page = 0,
      term = "";
    let sales = [],
      expenses = [],
      generation = 0;
    const from = () => shift(to, 1 - period);
    const pending = () => sales.filter((s) => !s.actual);
    async function load() {
      const seq = ++generation;
      const loading = el("p", "", "Загружаем финансы…");
      loading.setAttribute("role", "status");
      ui.replaceChildren(loading);
      try {
        const result = await Promise.all(
          [false, true].map((e) => fetchRows(client, e, from(), to)),
        );
        if (!ui.isConnected || seq !== generation) return;
        [sales, expenses] = result;
        page = 0;
        term = "";
        render();
      } catch (error) {
        if (!ui.isConnected || seq !== generation) return;
        const setup = ["PGRST205", "42P01"].includes(error.code);
        loading.textContent = setup
          ? "Для подключения финансов выполните supabase/finance.sql в SQL Editor."
          : error.message === "Period changed"
            ? "Список изменился во время загрузки. Обновите отчёт."
            : "Не удалось загрузить отчёт. Проверьте соединение и права доступа.";
        ui.append(button("Повторить", load, "copy-action"));
      }
    }
    function render() {
      const data = report(sales, expenses, from(), to);
      const { summary: s, days } = data;
      const header = el("header", "fin-head");
      const heading = el("div");
      heading.append(
        el("h1", "", "Финансы"),
        el(
          "p",
          "",
          (period === 1
            ? ""
            : short(from()) +
              (from().slice(0, 4) !== to.slice(0, 4)
                ? "." + from().slice(0, 4)
                : "") +
              " — ") +
            short(to) +
            "." +
            to.slice(0, 4) +
            " · по Москве",
        ),
      );
      const tools = el("div", "fin-tools");
      const calendar = el("input");
      calendar.type = "date";
      calendar.value = to;
      calendar.max = dateKey(Date.now());
      calendar.min = "2020-01-01";
      calendar.setAttribute("aria-label", "Последний день периода");
      calendar.onchange = () => {
        if (calendar.value && calendar.validity.valid) {
          to = calendar.value;
          load();
        }
      };
      tools.append(
        segmented(
          [
            [1, "День"],
            [7, "7 дней"],
            [30, "30 дней"],
          ],
          period,
          (n) => {
            period = n;
            load();
          },
        ),
        calendar,
        button("Обновить", load, "copy-action"),
        button("+ Расход", () => edit(null, true), "admin-button"),
      );
      header.append(heading, tools);
      const kpis = el("div", "fin-kpis");
      const stats = [
        ["Прибыль", s.profit, "Маржа " + margin(s.profit, s.revenue)],
        ["Выручка", s.revenue, "Заказов в отчёте · " + s.count],
        ["Себестоимость", s.cost, "Закупка по всем позициям"],
        ["Прочие расходы", s.fee + s.other, "В т. ч. комиссии " + money(s.fee)],
      ];
      for (const [title, amount, help] of stats) {
        const tile = el("article", "fin-panel");
        tile.append(
          el("span", "", title),
          el("strong", "", money(amount)),
          el("small", "", help),
        );
        kpis.append(tile);
      }
      const panels = el("div", "fin-panels");
      const graph = el("article", "fin-panel");
      const graphHead = el("div", "fin-head");
      graphHead.append(
        el("h2", "", "Динамика"),
        segmented(
          [
            ["profit", "Прибыль"],
            ["revenue", "Выручка"],
          ],
          metric,
          (v) => {
            metric = v;
            render();
          },
        ),
      );
      graph.append(graphHead, chart(days, metric));
      const rank = el("article", "fin-panel");
      const rankHead = el("div", "fin-head");
      rankHead.append(
        el("h2", "", "По прибыли"),
        segmented(
          [
            ["products", "Товары"],
            ["variants", "Варианты"],
            ["team", "Менеджеры"],
          ],
          ranking,
          (v) => {
            ranking = v;
            render();
          },
        ),
      );
      const items = data[ranking];
      const leaders = el("div", "fin-ranks");
      for (const [i, item] of items.entries()) {
        const line = el("div", "fin-rank");
        const title = el("div");
        title.append(
          el("b", "", item.name),
          el(
            "small",
            "",
            (ranking === "team" ? "Заказов" : "Штук") +
              " · " +
              item.count +
              "   /   " +
              money(item.revenue),
          ),
        );
        line.append(
          el("span", "", i + 1),
          title,
          el("strong", item.profit < 0 ? "negative" : "", money(item.profit)),
        );
        leaders.append(line);
      }
      if (!items.length)
        leaders.append(
          el("p", "", "Подтвердите суммы выполненных заказов для сравнения."),
        );
      rank.append(
        rankHead,
        leaders,
        el("small", "", "После закупки и комиссий, без общих расходов"),
      );
      panels.append(graph, rank);
      const ledger = el("article", "fin-panel");
      const listHead = el("div", "fin-head");
      const search = el("input");
      search.type = "search";
      search.placeholder =
        section === "expenses"
          ? "Поиск по расходам"
          : "Номер, товар, менеджер…";
      search.value = term;
      search.setAttribute("aria-label", "Поиск по операциям");
      const counts = pending().length;
      listHead.append(
        segmented(
          [
            ["pending", "Проверить · " + counts],
            ["sales", "Продажи · " + s.count],
            ["expenses", "Расходы · " + expenses.length],
          ],
          section,
          (v) => {
            section = v;
            page = 0;
            term = "";
            render();
          },
        ),
        search,
      );
      const list = el("div", "fin-list");
      function show() {
        list.replaceChildren();
        const spending = section === "expenses";
        const matches = (
          spending
            ? expenses
            : sales.filter(
                (order) => Boolean(order.actual) === (section === "sales"),
              )
        ).filter((row) =>
          (spending
            ? row.note
            : [
                number(row.order_id),
                row.manager,
                ...row.items.flatMap((i) => [i.title, i.region, i.option]),
              ].join(" ")
          )
            .toLowerCase()
            .includes(term.trim().toLowerCase()),
        );
        for (const row of matches.slice(page * 10, page * 10 + 10)) {
          const entry = button("", () => edit(row, spending), "fin-entry");
          const info = el("div");
          const first = spending ? null : row.items[0];
          const title = spending
            ? row.note
            : [first.title, first.region, first.option]
                .filter(Boolean)
                .join(" · ") +
              (row.items.length > 1 ? " +" + (row.items.length - 1) : "");
          info.append(
            el("b", "", title),
            el(
              "small",
              "",
              spending
                ? short(row.spent_on)
                : [
                    number(row.order_id),
                    short(dateKey(row.completed_at)),
                    row.manager,
                  ].join(" · "),
            ),
          );
          const sum = el("div");
          if (spending) sum.append(el("strong", "", "−" + money(row.amount)));
          else if (row.actual) {
            const r = calculate(row).row;
            sum.append(
              el("strong", "", money(r.revenue)),
              el("small", "", "Прибыль " + money(r.profit)),
            );
          } else sum.append(el("span", "fin-chip", "Указать суммы"));
          entry.append(info, sum, el("span", "", "›"));
          list.append(entry);
        }
        if (!matches.length)
          list.append(
            el(
              "p",
              "",
              term
                ? "Ничего не найдено"
                : section === "pending"
                  ? "Нет заказов для проверки за этот период."
                  : "За этот период записей нет.",
            ),
          );
        if (matches.length > 10) {
          const pager = el("div", "fin-tools");
          const prev = button(
            "← Назад",
            () => {
              page--;
              show();
            },
            "copy-action",
          );
          const next = button(
            "Далее →",
            () => {
              page++;
              show();
            },
            "copy-action",
          );
          prev.disabled = page === 0;
          next.disabled = (page + 1) * 10 >= matches.length;
          pager.append(
            prev,
            el("span", "", page + 1 + " / " + Math.ceil(matches.length / 10)),
            next,
          );
          list.append(pager);
        }
      }
      search.oninput = () => {
        term = search.value;
        page = 0;
        show();
      };
      show();
      ledger.append(listHead, list);
      ui.replaceChildren(header, kpis);
      if (counts)
        ui.append(
          button(
            "Не учтены в отчёте · " + counts + "   —   Проверить суммы →",
            () => {
              section = "pending";
              term = "";
              page = 0;
              render();
              ui.querySelector(".fin-list").parentElement.scrollIntoView({
                block: "start",
              });
            },
            "fin-warning",
          ),
        );
      ui.append(panels, ledger);
    }
    function edit(row, spending) {
      const modal = el("dialog", "fin-modal");
      const form = el("form", "fin-form");
      const top = el("div", "fin-head");
      const heading = spending
        ? row
          ? "Изменить расход"
          : "Новый расход"
        : "Заказ " + number(row.order_id);
      modal.setAttribute("aria-label", heading);
      const close = button("×", () => modal.close(), "copy-action");
      close.setAttribute("aria-label", "Закрыть");
      top.append(el("h2", "", heading), close);
      form.append(top);
      function amount(value) {
        const input = el("input");
        input.required = true;
        input.inputMode = "decimal";
        input.placeholder = "0,00";
        input.value = units(value);

        return input;
      }
      const error = el("p", "negative");
      error.setAttribute("role", "alert");
      const actions = el("div", "fin-tools");
      const submit = el(
        "button",
        "admin-button",
        spending
          ? "Сохранить расход"
          : row.actual
            ? "Сохранить"
            : "Включить в отчёт",
      );
      submit.type = "submit";
      let getChanges;
      if (spending) {
        const date = el("input");
        date.type = "date";
        date.min = from();
        date.max = to;
        date.value = row?.spent_on || to;
        date.required = true;
        const note = el("input");
        note.placeholder = "Например, реклама в Telegram";
        note.maxLength = 120;
        note.required = true;
        note.value = row?.note || "";
        const sum = amount(row?.amount);
        form.append(
          field("На что потратили", note),
          field("Дата в выбранном периоде", date),
          field("Сумма, ₽", sum),
        );
        const id = row?.id || crypto.randomUUID();
        getChanges = () => {
          if (!note.value.trim() || !cents(sum.value)) return null;
          const values = {
            spent_on: date.value,
            note: note.value.trim(),
            amount: cents(sum.value),
          };
          if (!row) values.id = id;
          return values;
        };
        if (row)
          actions.append(
            button(
              "Исключить расход",
              () => {
                if (confirm("Исключить этот расход из отчёта?"))
                  save({ voided: true });
              },
              "copy-action",
            ),
          );
      } else {
        form.append(
          el(
            "p",
            "",
            row.manager +
              " · " +
              short(dateKey(row.completed_at)) +
              " · Сверьте оплату. В заказе цены предварительные. Укажите фактические суммы за одну штуку.",
          ),
        );
        const lines = row.items.map((item, i) => {
          const block = el("div", "fin-line");
          const price = amount(
            row.actual?.[i].price ?? (item.price ? item.price * 100 : null),
          );
          const cost = amount(row.actual?.[i].cost);
          block.append(
            el(
              "b",
              "",
              [item.title, item.region, item.option]
                .filter(Boolean)
                .join(" · ") +
                " × " +
                item.quantity,
            ),
            field("Продажа, ₽ / шт.", price),
            field("Закупка, ₽ / шт.", cost),
          );
          if (!row.actual) {
            for (const other of sales) {
              if (!other.actual) continue;
              const j = other.items.findIndex(
                (it) =>
                  it.title === item.title &&
                  it.region === item.region &&
                  it.option === item.option,
              );
              if (j < 0) continue;
              const suggestion = other.actual[j].cost;
              block.append(
                button(
                  "Взять закупку из " +
                    number(other.order_id) +
                    " · " +
                    money(suggestion),
                  () => {
                    cost.value = units(suggestion);
                    preview();
                  },
                  "copy-action",
                ),
              );
              break;
            }
          }
          form.append(block);
          return { price, cost };
        });
        const fee = amount(row.fee);
        const result = el("strong", "fin-result");
        form.append(field("Комиссии за весь заказ, ₽", fee), result);
        getChanges = () => {
          const actual = lines.map((pair) => ({
            price: cents(pair.price.value),
            cost: cents(pair.cost.value),
          }));
          const commission = cents(fee.value);
          if (
            commission === null ||
            actual.some((item) => item.cost === null || item.price === null)
          )
            return null;
          return { actual, fee: commission };
        };
        function preview() {
          const values = getChanges();
          if (!values) {
            result.textContent = "Заполните все суммы, включая нулевые.";
            return;
          }
          const sum = calculate({ ...row, ...values }).row;
          result.textContent =
            "Выручка " + money(sum.revenue) + " · Прибыль " + money(sum.profit);
        }
        form.oninput = preview;
        preview();
      }
      async function save(values) {
        if (form.inert) return;
        if (!values) {
          error.textContent =
            "Укажите суммы без минуса, до двух цифр после запятой." +
            (spending ? " Нужны название и расход больше нуля." : "");
          return;
        }
        form.inert = true;
        error.textContent = "";
        try {
          const id = spending ? "id" : "order_id";
          const source = client.from(
            spending ? "finance_expenses" : "finance_sales",
          );
          const query = row
            ? source
                .update({ ...values, revision: row.revision + 1 })
                .eq(id, row[id])
                .eq("revision", row.revision)
            : source.insert(values);
          const response = await query.select(id).maybeSingle();
          if (response.error) throw response.error;
          if (!response.data) {
            error.textContent =
              "Запись уже изменилась. Закройте окно и обновите отчёт.";
            return;
          }
          modal.close();
          if (spending) section = "expenses";
          else if (pending().length === 1 && !row.actual) section = "sales";
          await load();
        } catch (e) {
          error.textContent =
            e.code === "23505"
              ? "Такой расход уже сохранён. Обновите отчёт."
              : "Не удалось сохранить. Проверьте подключение и обновите отчёт.";
        } finally {
          form.inert = false;
        }
      }
      form.onsubmit = (e) => {
        e.preventDefault();
        save(getChanges());
      };
      modal.oncancel = (e) => {
        if (form.inert) e.preventDefault();
      };
      modal.onclose = () => modal.remove();
      actions.append(submit);
      form.append(error, actions);
      modal.append(form);
      ui.append(modal);
      modal.showModal();
    }
    load();
  }
  window.VSTORE_FINANCE = { mount, report, calculate, cents, dateKey, shift };
})();
