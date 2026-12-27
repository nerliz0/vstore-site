import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
const ref = "eiyloljrxobeeotjzgqe";
const address = "https://" + ref + ".supabase.co/functions/v1/vstore-orders";
const api = "https://api.supabase.com/v1/projects/" + ref;
let input = "";
for await (const chunk of process.stdin) input += chunk;
const [token, pat] = input.split(/\r?\n/).map((x) => x.trim());
const secret = randomBytes(32).toString("hex");
let step = "Проверка токенов";
let failure = "";
async function post(url, body, headers = {}) {
  const multipart = body instanceof FormData;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      ...headers,
      ...(multipart ? {} : { "Content-Type": "application/json" }),
    },
    body: multipart ? body : JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) {
    failure = "HTTP " + res.status;
    throw Error();
  }
  return res.json().catch(() => null);
}
const supabase = (route, body) =>
  post(api + route, body, { Authorization: "Bearer " + pat });
async function telegram(method, body = {}) {
  const result = await post(
    "https://api.telegram.org/bot" + token + "/" + method,
    body,
  );
  if (!result?.ok) throw Error();
  return result.result;
}
try {
  if (!/^\d+:[\w-]+$/.test(token) || !pat?.startsWith("sbp_")) {
    failure = "Нужны токен бота и персональный токен Supabase.";
    throw Error();
  }
  step = "Проверка бота";
  const bot = await telegram("getMe");
  if (bot.username.toLowerCase() !== "vstorexbot") {
    failure = "Токен от другого бота.";
    throw Error();
  }
  const webhook = await telegram("getWebhookInfo");
  if (webhook.url && webhook.url !== address) {
    failure =
      "У бота уже есть другой webhook. Установка остановлена до внесения изменений.";
    throw Error();
  }
  const fn = await readFile(
    "supabase/functions/vstore-orders/index.ts",
    "utf8",
  );
  const query = await readFile("supabase/telegram-orders.sql", "utf8");
  step = "Проверка базы Vstore";
  await supabase("/database/query", {
    query: "select id,status,items from public.customer_orders limit 0",
    read_only: true,
  });
  console.log("Бот и проект проверены. Устанавливаю обработчик заказов…");
  step = "Установка секретов функции";
  await supabase("/secrets", [
    { name: "VSTORE_BOT_TOKEN", value: token },
    { name: "VSTORE_WEBHOOK_SECRET", value: secret },
  ]);
  step = "Публикация Edge Function";
  const form = new FormData();
  form.set(
    "metadata",
    JSON.stringify({
      name: "vstore-orders",
      entrypoint_path: "index.ts",
      verify_jwt: false,
    }),
  );
  form.append(
    "file",
    new Blob([fn], { type: "application/typescript" }),
    "index.ts",
  );
  await supabase("/functions/deploy?slug=vstore-orders", form);
  step = "Настройка базы заказов";
  await supabase("/database/query", { query });
  step = "Проверка функции и доступа к базе";
  let ready = false;
  for (let i = 0; i < 8; i++) {
    await wait(2000);
    try {
      const r = await fetch(address, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Telegram-Bot-Api-Secret-Token": secret,
        },
        body: JSON.stringify({ check: true }),
        signal: AbortSignal.timeout(10000),
        redirect: "error",
      });
      if (r.status === 204) {
        ready = true;
        break;
      }
    } catch {}
  }
  if (!ready) throw Error();
  step = "Подключение webhook";
  await telegram("setWebhook", {
    url: address,
    secret_token: secret,
    allowed_updates: ["message", "callback_query"],
  });
  if ((await telegram("getWebhookInfo")).url !== address) throw Error();
  console.log(
    "Подключён @VstoreXBot. Отзовите временный Supabase Access Token. Откройте «Заказы» → «Telegram» в админке.",
  );
} catch {
  console.error(
    "Не завершён этап «" + step + "».",
    failure,
    "Отзовите временный Supabase Access Token. Не пересылайте токены.",
  );
  process.exitCode = 1;
}
