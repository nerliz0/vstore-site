// Telegram webhook and one-use pg_net notifications. No browser clients.
type Item = {
  title: string;
  option: string;
  region: string;
  quantity: number;
  price: number;
};
type Assignment = "mine" | "free" | "other";
type Order = {
  id: string;
  status: string;
  items: Item[];
  assignment: Assignment;
};
type Dispatch = Order & {
  buyer: number | null;
  team: { chat: number; assignment: Assignment }[];
};
type ChatMessage = {
  message_id: number;
  text?: string;
  from?: { id: number };
  chat: { id: number; type: string };
};
type Update = {
  message?: ChatMessage;
  callback_query?: {
    id: string;
    from: { id: number };
    message: ChatMessage;
    data: string;
  };
};
type Args = Record<string, unknown>;
type IO = {
  secret: string;
  rpc: (name: string, args: Args) => Promise<unknown>;
  telegram: (method: string, args: Args) => Promise<unknown>;
};
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const states: Record<string, string> = {
  new: "Новый",
  waiting: "Ожидает оплаты",
  paid: "Оплачен",
  working: "В работе",
  done: "Выполнен",
  cancelled: "Отменён",
};
const actions: Record<string, string> = {
  claim: "Взять заказ",
  release: "Освободить",
  waiting: "К оплате",
  paid: "Оплата получена",
  working: "Начать выдачу",
  done: "Завершить",
  cancelled: "Отменить заказ",
};
const next: Record<string, string[]> = {
  new: ["waiting", "cancelled"],
  waiting: ["paid", "cancelled"],
  paid: ["working"],
  working: ["done"],
};
const number = (o: Order) =>
  "№" + o.id.replaceAll("-", "").slice(0, 12).toUpperCase();
const money = (n: number) => n.toLocaleString("ru-RU") + " ₽";
const heading = (o: Order) => "Vstore · " + number(o) + "\n" + states[o.status];
const safe = (v: string) =>
  v.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, " ").slice(0, 90);
function card(o: Order, assignment: Assignment) {
  const available = next[o.status];
  const options = !available || assignment === "other"
    ? []
    : assignment === "free"
    ? ["claim"]
    : [...available, "release"];
  const lines = o.items.slice(0, 5).map((i) =>
    "• " + [i.title, i.option, i.region].filter(Boolean).map(safe).join(" · ") +
    " — " + i.quantity + " × " + (i.price ? money(i.price) : "по запросу")
  );
  if (o.items.length > 5) {
    lines.push("Ещё позиций в админке — " + (o.items.length - 5));
  }
  const sum = o.items.every((i) => i.price > 0)
    ? money(o.items.reduce((s, i) => s + i.price * i.quantity, 0))
    : "по запросу";
  const label = {
    mine: "Вы отвечаете за заказ",
    free: "Пока без менеджера",
    other: "Заказ у коллеги",
  }[assignment];
  return {
    text: [
      heading(o),
      label,
      "",
      ...lines,
      "",
      "Предварительно · " + sum,
      "Состав и цены от покупателя. Сверьте заказ и поступление денег до выдачи.",
    ].join("\n"),
    link_preview_options: { is_disabled: true },
    reply_markup: {
      inline_keyboard: options.map((a) => [{
        text: actions[a],
        callback_data: [o.id, o.status, a].join(":"),
      }]),
    },
  };
}
export async function handle(req: Request, io: IO) {
  const response = (status = 200) => new Response(null, { status });
  if (req.method !== "POST") return response(405);
  const telegram = io.secret &&
    req.headers.get("x-telegram-bot-api-secret-token") === io.secret;
  const body = await req.json().catch(() => null);
  if (!body) return response(400);
  const send = (chat_id: number, text: string) =>
    io.telegram("sendMessage", { chat_id, text });
  try {
    if (!telegram) {
      if (typeof body.ticket !== "string" || !uuid.test(body.ticket)) {
        return response(403);
      }
      const order = await io.rpc("tg_event", { p_ticket: body.ticket }) as
        | Dispatch
        | null;
      if (!order) return response(403);
      const jobs = order.team.map((t) =>
        io.telegram("sendMessage", {
          chat_id: t.chat,
          ...card(order, t.assignment),
        })
      );
      if (order.buyer) {
        jobs.push(
          send(
            order.buyer,
            heading(order) +
              "\n\nПодробности в профиле Vstore. Отключить уведомления — /stop",
          ),
        );
      }
      const results = await Promise.allSettled(jobs);
      if (results.some((r) => r.status === "rejected")) {
        console.error("Order notification delivery incomplete");
        return response(502);
      }
      return response();
    }
    if (body.check === true) {
      await io.rpc("tg_event", { p_ticket: crypto.randomUUID() });
      return response(204);
    }
    const update = body as Update;
    const cb = update.callback_query;
    const msg = cb ? cb.message : update.message;
    const chat = msg?.chat?.id;
    if (
      !msg || !chat || msg.chat.type !== "private" ||
      chat !== (cb ? cb.from?.id : msg.from?.id)
    ) return response();
    const inbox = (p_action: string, args: Args = {}) =>
      io.rpc("tg_inbox", { p_chat: chat, p_action, ...args });
    if (cb) {
      const answer = (text: string) =>
        io.telegram("answerCallbackQuery", { callback_query_id: cb.id, text })
          .catch(() => {});
      const [id, from, action, confirm] = String(cb.data).split(":");
      if (
        !uuid.test(id) || !Object.hasOwn(next, from) ||
        !["claim", "release", ...next[from]].includes(action)
      ) return response();
      if (["paid", "cancelled", "done"].includes(action) && confirm !== "yes") {
        const prompt = action === "paid"
          ? "Деньги действительно поступили?"
          : action === "done"
          ? "Товар уже выдан?"
          : "Отменить этот заказ?";
        await answer("Подтвердите действие");
        await io.telegram("sendMessage", {
          chat_id: chat,
          text: "Vstore · №" +
            id.replaceAll("-", "").slice(0, 12).toUpperCase() + "\n" + prompt,
          reply_markup: {
            inline_keyboard: [[{
              text: "Да · " + actions[action],
              callback_data: cb.data + ":yes",
            }]],
          },
        });
        return response();
      }
      const result = await inbox(action, { p_order: id, p_from: from }).catch(
        () => null,
      );
      await answer(
        result ? "Готово" : "Действие не подтверждено. Проверьте /orders",
      );
      if (result) {
        await io.telegram("editMessageReplyMarkup", {
          chat_id: chat,
          message_id: msg.message_id,
          reply_markup: { inline_keyboard: [] },
        }).catch(() => {});
      }
      return response();
    }
    const command = msg.text?.trim();
    if (
      command === "/start team" || command === "/start buyer" ||
      command === "/link"
    ) {
      const team = command === "/start team";
      const { code } = await inbox(team ? "team" : "buyer") as { code: string };
      await io.telegram("sendMessage", {
        chat_id: chat,
        parse_mode: "HTML",
        text: (team
          ? "Для управления заказами в админке"
          : "Для уведомлений в профиле") +
          " откройте «Заказы» → «Telegram» и вставьте код. Он действует 5 минут. Никому его не отправляйте.\n\n<code>" +
          code + "</code>",
      });
    } else if (command === "/orders") {
      const list = await inbox("orders") as Order[] | null;
      if (!list?.length) {
        await send(
          chat,
          list
            ? "Нет свободных или ваших активных заказов."
            : "Команда для менеджеров. Подключите бота в админке.",
        );
      } else {
        for (const order of list) {
          await io.telegram("sendMessage", {
            chat_id: chat,
            ...card(order, order.assignment),
          });
        }
      }
    } else if (command === "/stop") {
      await inbox("stop");
      await send(
        chat,
        "Уведомления и управление заказами в этом чате отключены.",
      );
    } else if (command === "/start" || command === "/help") {
      await send(
        chat,
        "Vstore · Заказы\n/link — подключить уведомления покупателя\n/orders — пять последних доступных заказов менеджера\n/stop — отключить бота\n\nДля управления заказами подключитесь из админки. Не отправляйте сюда пароли и данные оплаты.",
      );
    }
    return response();
  } catch {
    console.error("Order bot request failed");
    return response(503);
  }
}
function runtime(): IO {
  const env = (name: string) => Deno.env.get(name);
  const key = JSON.parse(env("SUPABASE_SECRET_KEYS") || "{}").default ||
    env("SUPABASE_SERVICE_ROLE_KEY");
  const token = env("VSTORE_BOT_TOKEN");
  const secret = env("VSTORE_WEBHOOK_SECRET");
  if (!key || !token || !secret) throw Error("Missing bot configuration");
  async function post(
    url: string,
    args: Args,
    headers: Record<string, string> = {},
  ) {
    const res = await fetch(url, {
      method: "POST",
      redirect: "error",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw Error("Upstream request failed");
    return res.json();
  }
  return {
    secret,
    rpc: (name, args) =>
      post(env("SUPABASE_URL") + "/rest/v1/rpc/" + name, args, {
        apikey: key,
        ...(key.startsWith("sb_secret_")
          ? {}
          : { Authorization: "Bearer " + key }),
      }),
    telegram: (method, args) =>
      post("https://api.telegram.org/bot" + token + "/" + method, args),
  };
}
if (typeof Deno !== "undefined") Deno.serve((req) => handle(req, runtime()));
