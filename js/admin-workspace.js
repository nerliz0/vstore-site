(function () {
  "use strict";
  function el(tag, text, cls) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  function button(text, fn, cls = "copy-action") {
    const node = el("button", text, cls);
    node.type = "button";
    node.onclick = fn;
    return node;
  }
  const date = (value) =>
    new Date(value).toLocaleString("ru-RU", {
      dateStyle: "short",
      timeStyle: "short",
    });
  const setup = "Для подключения выполните supabase/admin-v2.sql в SQL Editor.";
  const fields = {
    name: "Название",
    note: "Примечание",
    code: "Код",
    currency: "Валюта",
    recipient: "Получатель",
    priceLabel: "На витрине",
    priceValue: "В корзине",
    summary: "Описание",
    need: "Что нужно",
    label: "Подпись",
    icon: "Значок",
    bullets: "Преимущества",
    title: "Название",
    slug: "Адрес",
    category: "Категория",
    image: "Картинка",
    active: "Видимость",
    created_at: "Создано",
    price_from: "Цена от",
    prices: "Цены",
    regions: "Регионы",
    sort_order: "Порядок",
    editions: "Издания",
    description: "Описание",
    cover: "Обложка",
    price_label: "Цена",
    price_value: "Цена в корзине",
    filters: "Фильтры",
    aliases: "Псевдонимы",
    items: "Позиции",
    featured_title: "Короткое название",
    featured_image: "Баннер",
    featured_mobile_image: "Мобильный баннер",
    watermark: "Подпись",
    benefits: "Преимущества",
    details: "Детали",
    guarantee: "Гарантия",
    platform: "Платформа",
    region: "Регион",
    tags: "Теги",
    accent: "Цвет",
    accent_rgb: "RGB",
  };
  const names = { INSERT: "Создано", UPDATE: "Изменено", DELETE: "Удалено" };
  function format(value) {
    if (typeof value === "boolean") return value ? "На витрине" : "Скрыто";
    if (Array.isArray(value)) {
      if (!value.length) return "—";
      return value
        .map((item) =>
          Array.isArray(item)
            ? item
                .filter((part) => part != null && part !== "")
                .map(format)
                .join(" · ")
            : format(item),
        )
        .join("\n");
    }
    if (typeof value === "object" && value) {
      return Object.entries(value)
        .map(([field, part]) => {
          if (field === "rows" || field === "prices") return format(part);
          if (field === "recipient")
            part = window.VSTORE_OPTIONS.presets[part] || part;
          return (fields[field] || field) + " — " + format(part);
        })
        .join("\n");
    }
    return String(value ?? "") || "—";
  }
  function adjust(value, amount, unit) {
    const m = value.match(
      /^(\s*(?:от\s*)?)(\d+(?:[ \u00a0\u202f]\d{3})*)(\s*(?:₽|руб\.?|RUB)?\s*)$/i,
    );
    if (!m) return null;
    const price = Number(m[2].replace(/\s/g, ""));
    const next = Math.round(
      unit === "%" ? (price * (100 + amount)) / 100 : price + amount,
    );
    if (!price || !Number.isSafeInteger(next) || next < 1 || next === price)
      return null;
    return m[1] + next + m[3];
  }

  window.VSTORE_WORKSPACE = function ({
    client,
    user,
    form,
    steamForm,
    switchAdminTab,
    products,
    current,
    refresh,
    newProduct,
  }) {
    const root = document.querySelector("#workspace");
    const dialog = document.querySelector("#admin-dialog");
    const body = dialog.querySelector("#dialog-content");
    const close = dialog.querySelector("header button");
    close.onclick = () => dialog.close();
    function modal(title) {
      dialog.querySelector("h2").textContent = title;
      const content = el("div", null, "ws-content");
      body.replaceChildren(content);
      if (!dialog.open) dialog.showModal();
      dialog.scrollTop = 0;
      return content;
    }
    function heading(text, ...actions) {
      const row = el("div", null, "ws-head");
      row.append(el("h1", text), ...actions);
      return row;
    }
    const missingSetup = (error) =>
      ["42P01", "PGRST205", "PGRST202", "42883"].includes(error?.code);
    function fail(node, error) {
      node.textContent = missingSetup(error)
        ? setup
        : "Не удалось получить данные. Проверьте подключение и доступ.";
    }

    let tab,
      peers = [],
      timer,
      busy = false,
      previousTarget,
      present = false,
      missingHeartbeat = false;
    function peerLabels() {
      const team = root.querySelector(".team");
      if (team) {
        team.textContent = present
          ? peers.length + " в сети"
          : "Нет данных о команде";
        team.title = peers.map((p) => p.label).join(", ");
      }
      for (const editor of [form, steamForm]) {
        const id = current(editor)?.id;
        const others = peers.filter(
          (p) => p.user_id !== user.id && id && p.editing === id,
        );
        const label = editor.querySelector(".peer");
        label.hidden = !others.length;
        label.textContent = others.length
          ? "Эту карточку также редактирует " +
            others.map((p) => p.label).join(", ")
          : "";
      }
    }
    function target() {
      const editor =
        tab === "products" ? form : tab === "steam" ? steamForm : null;
      return editor?.classList.contains("is-dirty")
        ? current(editor)?.id || null
        : null;
    }
    async function heartbeat() {
      if (document.hidden || busy || missingHeartbeat) return;
      busy = true;
      previousTarget = target();
      try {
        const { data, error } = await client.rpc("admin_heartbeat", {
          target: previousTarget,
        });
        missingHeartbeat = missingSetup(error);
        present = !error && Array.isArray(data);
        peers = present ? data : [];
      } finally {
        busy = false;
        peerLabels();
        if (target() !== previousTarget) presence();
      }
    }
    function presence() {
      peerLabels();
      if (target() === previousTarget) return;
      clearTimeout(timer);
      timer = setTimeout(heartbeat, 350);
    }
    for (const editor of [form, steamForm]) {
      editor.addEventListener("input", presence);
      editor.addEventListener("click", presence);
    }
    setInterval(heartbeat, 30000);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) heartbeat();
    });

    async function overview() {
      const team = el("span", "Проверяем…", "team");
      const hero = el("div", null, "ws-hero");
      const copy = el("div");
      copy.append(
        el("small", "VSTORE   /   ПАНЕЛЬ 2.0"),
        el("h1", "Обзор магазина"),
        team,
      );
      hero.append(
        copy,
        button(
          "＋ Новый товар",
          () => {
            switchAdminTab("products");
            newProduct();
          },
          "admin-button",
        ),
      );
      const stats = el("div", null, "ws-stats");
      const recent = el("div", null, "ws-feed");
      root.replaceChildren(
        hero,
        stats,
        heading(
          "Последние изменения",
          button("Вся история →", () => switchAdminTab("history")),
        ),
        recent,
      );
      peerLabels();
      historyList(recent, false, 5);
      const metrics = [
        ["На витрине", "products", "active", true],
        ["Скрыто", "products", "active", false],
        ["Новые заказы", "customer_orders", "status", "new"],
        ["В работе", "customer_orders", "status", "working"],
      ];
      for (const [label, table, key, value] of metrics) {
        const count = el("strong", "…");
        const tile = button(
          "",
          () => switchAdminTab(table === "products" ? "products" : "orders"),
          "ws-tile",
        );
        tile.append(el("span", label), count);
        stats.append(tile);
        client
          .from(table)
          .select("id", { count: "exact", head: true })
          .eq(key, value)
          .then((result) => {
            count.textContent = result.count ?? "—";
          });
      }
    }

    function historyPage(trash = false) {
      const feed = el("div", null, "ws-feed");
      root.replaceChildren(
        heading(
          trash ? "Корзина" : "История изменений",
          button(trash ? "Все изменения" : "Корзина", () =>
            historyPage(!trash),
          ),
          button("Обновить", () => historyPage(trash)),
        ),
        el(
          "p",
          "Товары и ключи за последние 30 дней. Нажмите на запись, чтобы посмотреть изменения.",
        ),
        feed,
      );
      historyList(feed, trash, 20);
    }
    async function historyList(feed, trash, size, offset = 0) {
      const pending = el("p", "Загружаем…");
      feed.append(pending);
      let query = client
        .from("catalog_history")
        .select("id,entity,title,author,action,happened_at,changed,restored");
      if (trash) query = query.eq("action", "DELETE").eq("restored", false);
      const { data, error } = await query
        .order("id", { ascending: false })
        .range(offset, offset + size);
      if (error) return fail(pending, error);
      if (!data.length) {
        pending.textContent = trash ? "Корзина пуста" : "Изменений пока нет";
        return;
      }
      pending.remove();
      for (const event of data.slice(0, size)) {
        const row = button("", () => detail(event, trash), "ws-event");
        const desc = el("div");
        const what =
          event.action === "UPDATE"
            ? event.changed.map((k) => fields[k] || k).join(", ")
            : event.entity === "products"
              ? "Товар"
              : "Игровой ключ";
        desc.append(el("strong", event.title), el("p", what));
        const who = el("div");
        who.append(el("span", event.author), el("p", date(event.happened_at)));
        row.append(
          el(
            "small",
            event.restored ? "Возвращено" : names[event.action],
            "flag " + event.action,
          ),
          desc,
          who,
          el("span", "›"),
        );
        feed.append(row);
      }
      if (size > 5 && data.length > size)
        feed.append(
          button("Показать ещё", (e) => {
            e.currentTarget.remove();
            historyList(feed, trash, size, offset + size);
          }),
        );
    }
    async function detail(event, trash) {
      const box = modal(event.title);
      const note = el("p", event.author + " · " + date(event.happened_at));
      box.append(note);
      const { data: entry, error } = await client
        .from("catalog_history")
        .select("*")
        .eq("id", event.id)
        .single();
      if (error) return fail(note, error);
      const deleted = entry.action === "DELETE";
      const keys = entry.entity === "steam_keys";
      const editor = keys ? steamForm : form;
      const { data: live, error: err } = await client
        .from(entry.entity)
        .select("updated_at")
        .eq("id", entry.record_id)
        .maybeSingle();
      if (err) return fail(note, err);
      const feedback = el("p");
      if (entry.previous && (deleted ? !entry.restored && !live : !!live)) {
        const action = button(
          deleted ? "Вернуть скрытым" : "Откатить к версии до изменения",
          async () => {
            if (
              editor.classList.contains("is-dirty") ||
              editor.closest(".admin-layout").inert
            ) {
              feedback.textContent =
                "Сначала завершите редактирование в разделе " +
                (keys ? "ключей." : "товаров.");
              return;
            }
            if (
              !confirm(
                deleted
                  ? "Вернуть запись без публикации?"
                  : "Заменить текущую карточку версией до этого изменения, включая цены и видимость?",
              )
            )
              return;
            action.disabled = true;
            const { id, created_at, updated_at, ...values } = entry.previous;
            const table = client.from(entry.entity);
            const query = deleted
              ? table.insert({ ...values, id, created_at, active: false })
              : table
                  .update(values)
                  .eq("id", id)
                  .eq("updated_at", live.updated_at);
            const result = await query.select("id").maybeSingle();
            if (result.error || !result.data) {
              feedback.textContent =
                result.error?.code === "23505"
                  ? "Такая запись уже существует."
                  : "Не сохранено. Обновите историю и проверьте актуальную версию.";
              return;
            }
            if (box.isConnected) dialog.close();
            if (tab === "history") historyPage(trash);
            else if (tab === "overview") overview();
            refresh();
          },
          "admin-button",
        );
        if (!deleted)
          box.append(
            el(
              "p",
              "Откат заменит всю карточку, включая более поздние изменения цен, фото и видимости.",
            ),
          );
        box.append(action, feedback);
      }
      box.append(
        el(
          "h3",
          deleted
            ? "Удалённая версия"
            : entry.previous
              ? "Было → стало"
              : "Созданная версия",
        ),
      );
      for (const key of entry.changed) {
        const pair = el("div", null, "ws-diff");
        if (entry.previous) pair.append(el("pre", format(entry.previous[key])));
        if (entry.changes) pair.append(el("pre", format(entry.changes[key])));
        box.append(el("strong", fields[key] || key), pair);
      }
    }

    function pick(input) {
      media(modal("Выберите фото"), input);
    }
    for (const input of document.querySelectorAll(
      "[name=image],[name=featuredImage],[name=featuredMobileImage],[name=keyCover]",
    )) {
      const row = el("div", null, "ws-image-field");
      input.after(row);
      row.append(
        input,
        button("Медиатека", () => pick(input)),
      );
    }
    async function media(box, input) {
      const search = el("input");
      search.placeholder = "Название товара или файла";
      search.type = "search";
      const field = el("label", "Поиск по медиатеке");
      field.append(search);
      const note = el("p", "Загружаем файлы…");
      const grid = el("div", null, "ws-gallery");
      box.append(field, note, grid);
      const bucket = client.storage.from("variant-photos");
      const lookup = new Map();
      for (const product of await products()) {
        const groups = [
          ...product.prices,
          ...product.regions.flatMap((r) => r.prices || []),
        ];
        for (const group of groups)
          for (const row of group.rows || []) {
            if (row[3]) lookup.set(row[3], product.title + " · " + row[0]);
          }
        for (const url of [
          product.image,
          product.featuredImage,
          product.featuredMobileImage,
        ]) {
          if (url) lookup.set(url, product.title);
        }
      }
      const files = [];
      function render() {
        const filter = search.value.toLowerCase().trim();
        const matches = files.filter((f) =>
          (f.name + " " + f.label).toLowerCase().includes(filter),
        );
        note.textContent = files.length
          ? "Найдено: " +
            matches.length +
            " · " +
            (input
              ? "Выберите фото для вставки"
              : "Нажмите на фото, чтобы скопировать ссылку")
          : "Нет доступных фото. Проверьте хранилище variant-photos и права доступа.";
        grid.replaceChildren();
        for (const file of matches) {
          const tile = button(
            "",
            async () => {
              if (input) {
                input.value = file.url;
                input.dispatchEvent(new Event("input", { bubbles: true }));
                dialog.close();
                return;
              }
              try {
                await navigator.clipboard.writeText(file.url);
                note.textContent = "Ссылка скопирована";
              } catch {
                prompt("Скопируйте ссылку", file.url);
              }
            },
            "ws-photo",
          );
          const image = el("img");
          image.alt = "";
          image.loading = "lazy";
          image.src = file.url;
          tile.title = file.name;
          tile.append(image, el("span", file.label));
          grid.append(tile);
        }
      }
      search.oninput = render;
      for (let offset = 0; box.isConnected; offset += 100) {
        const { data, error } = await bucket.list("", {
          limit: 100,
          offset,
          sortBy: { column: "created_at", order: "desc" },
        });
        if (error) return fail(note, error);
        for (const file of data) {
          if (!/\.(webp|png|jpe?g)$/i.test(file.name)) continue;
          const url = bucket.getPublicUrl(file.name).data.publicUrl;
          files.push({
            name: file.name,
            url,
            label: lookup.get(url) || file.name,
          });
        }
        render();
        if (data.length < 100) break;
      }
    }

    // Only the handle starts a drag. Arrows also work with touch and keyboard.
    let moving;
    const watchedLists = new WeakSet();
    function refreshMoves(list) {
      for (const child of list.children) {
        if (!child.moveArrows) continue;
        child.moveArrows[0].disabled = !child.previousElementSibling;
        child.moveArrows[1].disabled = !child.nextElementSibling;
      }
    }
    function moveControls(
      item,
      host,
      onMove = () => {
        item
          .querySelector("input")
          .dispatchEvent(new Event("input", { bubbles: true }));
      },
    ) {
      const tools = el("div", null, "ws-move");
      const grip = el("span", "⠿");
      grip.title = "Перетащить";
      grip.draggable = true;
      grip.ondragstart = (e) => {
        moving = item;
        e.dataTransfer.setData("application/x-vstore-move", "move");
        e.dataTransfer.effectAllowed = "move";
        e.stopPropagation();
        item.classList.add("moving");
      };
      grip.ondragend = () => {
        item.classList.remove("moving");
        moving = null;
      };
      item.addEventListener("dragover", (e) => {
        if (!moving || moving === item || moving.parentNode !== item.parentNode)
          return;
        e.preventDefault();
        e.stopPropagation();
      });
      item.addEventListener("drop", (e) => {
        if (!moving || moving.parentNode !== item.parentNode) return;
        e.preventDefault();
        e.stopPropagation();
        if (moving === item) return;
        const before =
          moving.compareDocumentPosition(item) &
          Node.DOCUMENT_POSITION_FOLLOWING;
        if (before) item.after(moving);
        else item.before(moving);
        moving.classList.remove("moving");
        moving = null;
        onMove();
      });
      tools.append(grip);
      for (const up of [true, false]) {
        const arrow = button(
          up ? "↑" : "↓",
          () => {
            const other = up
              ? item.previousElementSibling
              : item.nextElementSibling;
            if (!other) return;
            if (up) other.before(item);
            else other.after(item);
            onMove();
            tools.scrollIntoView({block:"nearest"});
          arrow.focus({preventScroll:true});
          },
          "",
        );
        arrow.setAttribute("aria-label", up ? "Выше" : "Ниже");
        tools.append(arrow);
      }
      host.append(tools);
      item.moveArrows = tools.querySelectorAll("button");
      queueMicrotask(() => {
        const list = item.parentElement;
        if (!list || watchedLists.has(list)) return;
        watchedLists.add(list);
        new MutationObserver(() => refreshMoves(list)).observe(list,{childList:true});
        refreshMoves(list);
      });
    }

    document.querySelector("[data-adjust]").onclick = () => {
      const box = modal("Изменить цены");
      const value = el("input");
      value.type = "number";
      value.step = "any";
      value.value = "5";
      const unit = el("select");
      unit.add(new Option("Проценты", "%"));
      unit.add(new Option("Рубли", "₽"));
      const controls = el("div", null, "ws-controls");
      const amountLabel = el("label", "Изменение");
      const unitLabel = el("label", "Единицы");
      amountLabel.append(value);
      unitLabel.append(unit);
      controls.append(amountLabel, unitLabel);
      const preview = el("div", null, "ws-feed");
      const note = el("p");
      const scope = el("select");
      scope.add(new Option("Все группы и начальная цена", "all"));
      const groups = Array.from(form.querySelectorAll("[data-price-group]"));
      groups.forEach((g, i) => {
        const region = g
          .closest("[data-region]")
          ?.querySelector("[data-region-name]").value;
        scope.add(
          new Option(
            [
              region,
              g.querySelector("[data-group-title]").value ||
                "Группа " + (i + 1),
            ]
              .filter(Boolean)
              .join(" · "),
            String(i),
          ),
        );
      });
      const scopeLabel = el("label", "Группа цен");
      scopeLabel.append(scope);
      let edits = [];
      const apply = button(
        "Применить к черновику",
        () => {
          for (const [field, next] of edits) field.value = next;
          edits[0][0].dispatchEvent(new Event("input", { bubbles: true }));
          dialog.close();
        },
        "admin-button",
      );
      function calculate() {
        preview.replaceChildren();
        edits = [];
        const all = scope.value === "all";
        const inputs = Array.from(
          (all ? form : groups[Number(scope.value)]).querySelectorAll(
            "[data-price-value]",
          ),
        );
        if (all) inputs.unshift(form.elements.priceFrom);
        for (const field of inputs) {
          const price = adjust(field.value, value.valueAsNumber, unit.value);
          if (!price) continue;
          const name =
            field === form.elements.priceFrom
              ? "В каталоге"
              : field
                  .closest("[data-price-row]")
                  .querySelector("[data-price-name]").value;
          const line = el("div", null, "ws-line");
          line.append(el("span", name), el("b", field.value + " → " + price));
          preview.append(line);
          edits.push([field, price]);
        }
        apply.disabled = !edits.length;
        note.textContent =
          "Изменится: " +
          edits.length +
          " из " +
          inputs.length +
          ". Округление до рубля. Диапазоны, цены по запросу и суммы ниже 1 ₽ пропускаются.";
      }
      for (const control of [scope, value, unit]) control.oninput = calculate;
      box.append(
        el(
          "p",
          "Для скидки введите отрицательное число. Проверьте суммы перед сохранением товара.",
        ),
        scopeLabel,
        controls,
        note,
        apply,
        preview,
      );
      calculate();
    };

    document.querySelector("[data-batch]").onclick = async () => {
      const box = modal("Порядок и видимость");
      const note = el("p", "Загружаем…");
      box.append(note);
      if (form.classList.contains("is-dirty")) {
        note.textContent =
          "Сначала сохраните или отмените правки открытого товара.";
        return;
      }
      const result = await client
        .from("products")
        .select("id,title,active,updated_at,sort_order")
        .order("sort_order")
        .order("title");
      if (result.error) return fail(note, result.error);
      const list = el("div", null, "ws-feed");
      const originals = new Map(result.data.map((p) => [p.id, p]));
      const controls = el("div", null, "row-copies");
      let reordered = false;
      for (const p of result.data) {
        const row = el("div", null, "ws-line");
        row.dataset.id = p.id;
        const check = el("input");
        check.type = "checkbox";
        check.setAttribute("aria-label", "Выбрать " + p.title);
        const toggle = button(
          "",
          () => {
            row.active = !row.active;
            update();
          },
          "ws-state",
        );
        row.active = p.active;
        row.append(check, el("strong", p.title), toggle);
        moveControls(row, row, () => {
          reordered = true;
          update();
        });
        list.append(row);
      }
      const rows = () => Array.from(list.children);
      const selected = () => rows().filter((r) => r.firstChild.checked);
      const apply = button(
        "Сохранить",
        async () => {
          const batch = changes();
          if (
            !batch.length ||
            !confirm("Изменить товаров: " + batch.length + "?")
          )
            return;
          box.inert = true;
          const { error } = await client.rpc("admin_product_batch", { batch });
          box.inert = false;
          if (error) {
            if (error.message.includes("catalog_conflict"))
              note.textContent =
                "Есть более свежие правки. Ничего не изменено. Откройте список заново.";
            else fail(note, error);
            return;
          }
          if (box.isConnected) dialog.close();
          refresh();
        },
        "admin-button",
      );
      function changes() {
        return rows().flatMap((row, i) => {
          const old = originals.get(row.dataset.id);
          const position = reordered ? (i + 1) * 10 : old.sort_order;
          if (position === old.sort_order && row.active === old.active)
            return [];
          return [
            {
              id: old.id,
              version: old.updated_at,
              position,
              active: row.active,
            },
          ];
        });
      }
      function update() {
        for (const row of rows()) {
          const state = row.querySelector(".ws-state");
          state.textContent = row.active ? "Виден" : "Скрыт";
          state.setAttribute("aria-pressed", String(row.active));
        }
        note.textContent =
          "Выбрано: " + selected().length + " · Изменится: " + changes().length;
        apply.disabled = !changes().length;
      }
      controls.append(
        button("Выбрать все", () => {
          const all = selected().length === rows().length;
          for (const row of rows()) row.firstChild.checked = !all;
          update();
        }),
      );
      for (const show of [true, false])
        controls.append(
          button(show ? "Показать выбранные" : "Скрыть выбранные", () => {
            for (const row of selected()) row.active = show;
            update();
          }),
        );
      list.onchange = update;
      box.prepend(
        el(
          "p",
          "Отметьте товары для массового действия. Меняйте порядок стрелками или перетащите за ⠿.",
        ),
        controls,
      );
      box.append(list, apply);
      update();
    };
    function show(section) {
      tab = section;
      root.hidden = !["overview", "history", "media", "finance"].includes(tab);
      root.replaceChildren();
      if (tab === "overview") overview();
      if (tab === "finance") window.VSTORE_FINANCE.mount(root, client);
      if (tab === "history") historyPage();
      if (tab === "media") {
        const box = el("div", null, "ws-content");
        root.append(
          heading(
            "Медиатека",
            button("Обновить", () => show("media")),
          ),
          box,
        );
        media(box);
      }
      presence();
    }
    return { show, moveControls, pick, presence };
  };
})();
