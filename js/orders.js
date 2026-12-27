(function () {
  "use strict";

  const labels = {
    new: "Новый", waiting: "Ожидает оплаты", paid: "Оплачен",
    working: "В работе", done: "Выполнен", cancelled: "Отменён"
  };
  const transitions = { new: ["waiting","cancelled"], waiting: ["paid","cancelled"], paid: ["working"], working: ["done"] };
  const number = id => "№" + id.slice(0,8).toUpperCase() + id.slice(9,13).toUpperCase();
  const money = value => value.toLocaleString("ru-RU") + " ₽";
  const total = items => items.every(item => item.price > 0)
    ? money(items.reduce((sum,item) => sum + item.price * item.quantity,0)) : "Цена по запросу";
  const date = value => new Date(value).toLocaleString("ru-RU", {dateStyle:"medium", timeStyle:"short"});

  function node(tag, value, className) {
    const element = document.createElement(tag);
    if (value) element.textContent = value;
    if (className) element.className = className;
    return element;
  }
  function telegram(link, id) {
    const url = new URL(link);
    url.searchParams.set("text", "Заказ Vstore " + number(id) + "\n" + (url.searchParams.get("text") || ""));
    return url.href;
  }
  async function addRepeatLink(container, item) {
    await window.VSTORE_PRODUCTS_READY;
    // Orders intentionally have no recipient or internal cart IDs. Only link an unambiguous live option.
    const matches = (window.VSTORE_PRODUCTS || []).filter(product => {
      if (product.title !== item.title || product.slug === "steam") return false;
      const groups = product.regions?.length
        ? product.regions.find(region => region.name === item.region)?.prices : product.prices;
      return groups?.flatMap(group => group.rows.filter(row => (group.edition ? group.title + " · " + row[0] : row[0]) === item.option)).length === 1;
    });
    if (matches.length !== 1) return;
    const link = node("a","Повторить покупку →","order-repeat");
    const params = new URLSearchParams({
      item: matches[0].slug, repeat: item.option, region: item.region, qty: item.quantity
    });
    link.href = "product.html?" + params;
    container.append(link);
  }

  function lines(items, { selection, repeat } = {}) {
    const list = node("ul");
    items.forEach((item,index) => {
      const row = node("li");
      const description = node("span",[item.title,item.option,item.region].filter(Boolean).join(" · "));
      if (selection?.[index]?.tabOnly) description.append(node("small",selection[index].note));
      if (repeat) addRepeatLink(description, item);
      row.append(description, node("b",item.quantity + " × " + (item.price ? money(item.price) : "по запросу")));
      list.append(row);
    });
    return list;
  }
  function checkout(event, selection, link) {
    const customer = window.VSTORE_CUSTOMER;
    if (!customer?.owner || !selection.length) return false;
    event.preventDefault();
    // Never send notes, local IDs (which include notes) or top-up usernames to the database.
    const items = selection.map(item => ({
      title: item.title.slice(0,120), option: item.optionName.slice(0,180),
      region: (item.regionName || "").slice(0,80), quantity: item.quantity || 1,
      price: item.priceValue || 0
    }));
    const popup = node("dialog", "", "checkout-sheet");
    const title = node("h2","Проверить заказ");
    title.id = "checkout-heading";
    popup.setAttribute("aria-labelledby",title.id);
    const info = node("p","Сохраним заказ в профиле. Затем отправьте сообщение менеджеру в Telegram для уточнения суммы и оплаты.");
    info.setAttribute("role","status");
    const submit = node("button","Создать заказ","order-primary");
    const send = node("a","Продолжить в Telegram","order-primary");
    send.target = "_blank";
    send.rel = "noopener noreferrer";
    send.hidden = true;
    const dismiss = node("button","Вернуться","order-secondary");
    dismiss.onclick = () => popup.close();
    popup.onclose = () => popup.remove();
    popup.oncancel = e => { if (dismiss.disabled) e.preventDefault(); };
    popup.append(title, lines(items, {selection}), node("strong","Предварительно · " + total(items)), info, submit, send, dismiss);
    document.body.append(popup);
    popup.showModal();
    const request = crypto.randomUUID();
    submit.onclick = async () => {
      submit.disabled = dismiss.disabled = true;
      send.hidden = true;
      info.textContent = "Сохраняем заказ…";
      try {
        const api = await customer.client();
        const result = await api.rpc("request_order", {
          p_owner: customer.owner, p_request: request, p_items: items
        }).abortSignal(AbortSignal.timeout(15000));
        if (result.error || !result.data) throw result.error;
        title.textContent = "Заказ создан";
        const receipt = node("div",number(result.data),"order-receipt");
        title.after(receipt, progress("new", true));
        const track = node("a","Отследить в профиле");
        track.href = "profile.html?view=orders#order-" + result.data;
        send.after(track);
        popup.scrollTop = 0;
        submit.hidden = true;
        dismiss.textContent = "Закрыть";
        info.textContent = "Заказ в профиле. Отправьте готовое сообщение менеджеру, чтобы согласовать оплату.";
        send.textContent = "Продолжить в Telegram";
        send.href = telegram(link, result.data);
        send.hidden = false;
        send.focus({preventScroll:true});
        window.dispatchEvent(new CustomEvent("vstore:order-created"));
      } catch (error) {
        info.textContent = error?.message === "Order limit" ? "Слишком много заказов. Подождите 10 минут."
          : "Не удалось подтвердить создание. Проверьте историю или повторите попытку.";
        submit.textContent = "Повторить";
        send.href = link;
        send.textContent = "Написать без номера заказа";
        send.hidden = false;
      } finally {
        dismiss.disabled = submit.disabled = false;
      }
    };
    return true;
  }

  function progress(state, compact = false) {
    if (state === "cancelled") return node("p","Заказ отменён. Если остались вопросы, напишите менеджеру.");
    const steps = ["new","waiting","paid","working","done"];
    const brief = ["Создан", "К оплате", "Оплачен", "Выдача", "Готово"];
    const list = node("ol","","order-progress");
    list.setAttribute("aria-label","Этапы заказа");
    steps.forEach((step,index) => {
      const item = node("li", compact ? brief[index] : labels[step]);
      if (index < steps.indexOf(state)) item.className = "passed";
      if (step === state) item.setAttribute("aria-current","step");
      list.append(item);
    });
    return list;
  }

  // The number shown in Telegram is the first 12 hex digits of the UUID.
  function orderRange(value) {
    const prefix = value.trim().replace(/^(?:заказ\s+vstore\s+)?[№#]?\s*/i, "").toLowerCase();
    if (!/^[a-f0-9]{1,12}$/.test(prefix)) return null;
    function bound(digit) {
      const hex = prefix.padEnd(32,digit);
      return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join("-");
    }
    return [bound("0"),bound("f")];
  }

  // The one-time code comes from a private chat. Telegram login alone is not consent.
  async function setupBot(api, admin, hint) {
    if (!api.rpc) return null;
    const settings = (action, code = null) => api.rpc("tg_settings", {
      p_manager:admin, p_action:action, p_code:code
    }).abortSignal(AbortSignal.timeout(6000));
    const {data,error} = await settings("read");
    if (error || !data?.me) return null;
    const panel = node("details", "", "telegram-orders");
    const title = node("summary");
    const note = node("p", admin
      ? "Подключайте только свой Telegram. Бот получит доступ к заказам от вашего имени."
      : "Бот сообщит о новых заказах и смене статуса. Включите уведомления в личном чате.");
    const link = node("a","1. Открыть бота и нажать «Запустить» ↗");
    link.href = "https://t.me/VstoreXBot?start=" + (admin ? "team" : "buyer");
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    const command = admin ? "/start team" : "/start buyer";
    const fallback = node("p","Если приложение не открылось, найдите @VstoreXBot в Telegram и отправьте в личный чат ");
    const copy = node("button","Скопировать команду");
    copy.type = "button";
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(command);
        copy.textContent = "Команда скопирована";
      } catch {
        copy.textContent = "Скопируйте команду вручную";
      }
    };
    fallback.append(node("code",command),copy);
    const code = node("input");
    code.placeholder = "2. Вставьте код из чата";
    code.setAttribute("aria-label","Код из Telegram");
    code.autocomplete = "off";
    code.spellcheck = false;
    const action = node("button");
    action.type = "button";
    const message = node("p");
    message.setAttribute("role","status");
    let linked = data.linked;
    function draw() {
      title.textContent = linked ? "Telegram · подключён" : "Telegram · подключить " + (admin ? "управление" : "уведомления");
      link.hidden = fallback.hidden = code.hidden = note.hidden = linked;
      action.textContent = linked ? "Отключить Telegram" : "Подключить";
    }
    action.onclick = async () => {
      if (!linked && !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(code.value.trim())) {
        message.textContent = "Скопируйте код целиком из сообщения бота.";
        return;
      }
      if (!linked && admin && !confirm("Код получен в вашем личном чате с @VstoreXBot? Чат сможет управлять заказами.")) return;
      action.disabled = true;
      try {
        const result = await settings(linked ? "stop" : "link",linked ? null : code.value.trim());
        if (result.error) throw result.error;
        linked = result.data.linked;
        code.value = "";
        draw();
        message.textContent = linked ? (admin ? "Готово. Откройте /orders в чате с ботом." : "Уведомления включены.") : "Telegram отключён.";
      } catch (error) {
        message.textContent = error?.code === "23505" ? "Связь уже существует. Проверьте аккаунт и команду /stop в боте."
          : linked ? "Не удалось отключить. Попробуйте ещё раз." : "Проверьте код. Через 5 минут нужен новый код из бота.";
      } finally { action.disabled = false; }
    };
    draw();
    panel.append(title,note,link,fallback,code,action,message);
    hint.after(panel);
    return data.me;
  }

  function historyPanel(root, api, owner, requested) {
    const admin = !owner;
    const head = node("div","","orders-head");
    const title = node("h2",admin ? "Заказы" : "Мои заказы");
    const refresh = node("button","Обновить");
    const hint = node("p", admin ? "Цены и состав указаны покупателем. Проверьте их и фактическую оплату перед выдачей."
      : "Суммы предварительные. Для оформления отправьте номер заказа менеджеру в Telegram.");
    const status = node("p");
    status.setAttribute("role","status");
    const list = node("div","","orders-list");
    const more = node("button","Показать ещё");
    more.hidden = true;
    let limit = 10, busy = false, previous = "", reloadPending = false;
    head.append(title,refresh);
    root.replaceChildren(head,hint,status,list,more);
    const search = node("input");
    const filter = node("select");
    let generation = 0;
    let lastVersions = null;
    if (admin) {
      const tools = node("div","","order-filters");
      search.type = "search";
      search.placeholder = "Номер заказа из Telegram";
      search.setAttribute("aria-label",search.placeholder);
      filter.setAttribute("aria-label","Статус заказа");
      filter.add(new Option("Все статусы",""));
      for (const [value,text] of Object.entries(labels)) filter.add(new Option(text,value));
      const reset = node("button","Сбросить");
      let timer;
      function changed(delay) {
        clearTimeout(timer);
        generation++;
        limit = 10;
        previous = "";
        lastVersions = null;
        list.replaceChildren();
        more.hidden = true;
        status.textContent = "Ищем заказы…";
        timer = setTimeout(() => {
          if (busy) reloadPending = true;
          else load();
        },delay);
      }
      search.oninput = () => changed(250);
      filter.onchange = () => changed(0);
      reset.onclick = () => {
        search.value = filter.value = "";
        changed(0);
        search.focus();
      };
      tools.append(search,filter,reset);
      hint.after(tools);
    }
    let managerId;
    const botReady = setupBot(api,admin,hint).catch(() => null);
    function card(order) {
      const row = node("details");
      const summary = node("summary");
      const tag = node("span", labels[order.status],"order-tag");
      tag.dataset.state = order.status;
      const name = node("div");
      name.append(node("b",number(order.id)), node("small",date(order.created_at)));
      summary.append(name,tag,node("strong",total(order.items)));
      row.dataset.id = order.id;
      row.append(summary);
      if (!admin) row.append(progress(order.status));
      row.append(lines(order.items, {repeat: !admin}),node("p","Статус обновлён " + date(order.updated_at)));
      if (admin) {
        const handler = order.order_handlers?.user_id;
        const mine = handler && handler === managerId;
        let options = transitions[order.status] || [];
        if (managerId && options.length) {
          row.append(node("p",mine ? "Вы отвечаете за заказ" : handler ? "Заказ уже взял другой менеджер" : "Свободный заказ"));
          options = mine ? [...options,"release"] : handler ? [] : ["claim"];
        }
        for (const next of options) {
          const caption = ({claim:"Взять заказ", release:"Освободить заказ"})[next] || labels[next];
          const button = node("button",caption);
          button.onclick = async () => {
            if (busy || !confirm("Заказ " + number(order.id) + " → " + caption + "?")) return;
            busy = true;
            button.disabled = true;
            try {
              const {error} = await api.rpc("change_order_status",{ p_id:order.id, p_from:order.status, p_to:next });
              if (error) throw error;
            } catch {
              status.textContent = "Не удалось подтвердить смену статуса. Обновите список.";
              return;
            } finally {
              busy = false;
              button.disabled = false;
              if (reloadPending) { reloadPending = false; load(); }
            }
            load();
          };
          row.append(button);
        }
      } else {
        const contact = node("a","Связаться с менеджером ↗");
        contact.href = telegram(window.VSTORE_CONFIG.telegram, order.id);
        contact.target = "_blank";
        contact.rel = "noopener noreferrer";
        row.append(contact);
      }
      return row;
    }
    function versions(rows) {
      return JSON.stringify(rows.map(row => [row.id, row.status, row.updated_at]));
    }
    async function load(background = false) {
      if (busy || root.hidden) return;
      const current = generation;
      busy = refresh.disabled = more.disabled = true;
      try {
        // Poll lightweight versions. Manual refresh and changed results always fetch full orders.
        const check = background === true && lastVersions !== null;
        if (admin) managerId = await botReady;
        const fields = check ? "id,status,updated_at" : "id,status,items,created_at,updated_at" +
          (managerId ? ",order_handlers(user_id)" : "");
        let query = api.from("customer_orders").select(fields);
        if (owner) query = query.eq("user_id",owner);
        if (admin && filter.value) query = query.eq("status", filter.value);
        if (admin && search.value.trim()) {
          const range = orderRange(search.value);
          if (!range) {
            status.textContent = "Введите до 12 символов номера — цифры и буквы A–F.";
            return;
          }
          query = query.gte("id",range[0]).lte("id",range[1]);
        }
        const {data,error} = await query.order("created_at",{ascending:false}).limit(limit+1)
          .abortSignal(AbortSignal.timeout(15000));
        if (current !== generation) return;
        if (error) throw error;
        const signatureVersions = versions(data);
        if (check && signatureVersions !== lastVersions) {
          reloadPending = true;
          return;
        }
        status.textContent = data.length ? "" : admin && (search.value || filter.value) ? "Заказы не найдены" : "Пока нет заказов";
        if (check) return;
        more.hidden = data.length <= limit;
        const shown = data.slice(0,limit);
        const signature = JSON.stringify(shown);
        if (signature !== previous) {
          const opened = new Set([...list.querySelectorAll("details[open]")].map(el => el.dataset.id));
          const cards = shown.map(card);
          cards.forEach(el => { el.open = opened.has(el.dataset.id); });
          list.replaceChildren(...cards);
          const target = cards.find(el => el.dataset.id === requested);
          if (target) {
            requested = "";
            target.open = true;
            target.scrollIntoView({block:"start"});
          }
          previous = signature;
        }
        lastVersions = signatureVersions;
      } catch {
        if (current !== generation) return;
        status.textContent = "Не удалось обновить заказы. Попробуйте позже.";
      } finally {
        busy = refresh.disabled = more.disabled = false;
        if (reloadPending) { reloadPending = false; load(); }
      }
    }
    refresh.onclick = load;
    more.onclick = () => { limit += 10; load(); };
    window.addEventListener("vstore:order-created", () => {
      if (busy) reloadPending = true;
      else load();
    });
    function poll() {
      if (!document.hidden && root.offsetWidth) load(true);
    }
    window.addEventListener("focus", poll);
    setInterval(poll, 30000);
    return load;
  }
  window.VSTORE_ORDERS = { checkout, historyPanel };
})();
