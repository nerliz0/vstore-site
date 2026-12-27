const test = require("node:test");
const assert = require("node:assert/strict");
const id = crypto.randomUUID();
const message = {
  chat: { type: "private", id: 12 },
  from: { id: 12 },
  message_id: 4,
};
async function simulate(body, reply, secret = "test") {
  const { handle } = await import(
    "../supabase/functions/vstore-orders/index.ts"
  );
  const queries = [],
    calls = [];
  const request = new Request("https://example.test/", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "X-Telegram-Bot-Api-Secret-Token": secret },
  });
  const response = await handle(request, {
    secret: "test",
    rpc: async (name, args) => {
      queries.push({ name, args });
      return reply;
    },
    telegram: async (method, args) => {
      calls.push({ method, args });
    },
  });
  return { queries, calls, status: response.status };
}
test("Telegram rejects unverified updates, groups and mismatched chat IDs", async () => {
  assert.equal((await simulate({ message }, null, "bad")).status, 403);
  for (const chat of [
    { id: 12, type: "group" },
    { id: 42, type: "private" },
  ]) {
    const result = await simulate({
      message: { ...message, chat, text: "/orders" },
    });
    assert.equal(result.queries.length + result.calls.length, 0);
  }
  const link = await simulate(
    { message: { ...message, text: "/start team" } },
    { code: id },
  );
  assert.equal(link.queries[0].args.p_action, "team");
  assert(link.calls[0].args.text.includes(id));
});
test("Order notifications separate manager permissions and buyer details", async () => {
  const { calls, queries } = await simulate(
    { ticket: id },
    {
      id,
      status: "new",
      buyer: 13,
      items: [
        { title: "Game", option: "UC", quantity: 2, region: "", price: 50 },
      ],
      team: [
        { chat: 11, assignment: "free" },
        { chat: 12, assignment: "other" },
      ],
    },
    "",
  );
  assert.equal(queries[0].name, "tg_event");
  assert.equal(calls.length, 3);
  assert.match(calls[0].args.text, /100 ₽/);
  assert.equal(
    calls[0].args.reply_markup.inline_keyboard[0][0].callback_data,
    id + ":new:claim",
  );
  assert.equal(calls[1].args.reply_markup.inline_keyboard.length, 0);
  assert(!calls[2].args.text.includes("Game"));
  assert.equal(calls[2].args.reply_markup, undefined);
  assert.equal((await simulate({ ticket: id }, null, "")).status, 403);
});
test("Telegram payment confirmation and stale buttons", async () => {
  const cb = (data) => ({
    callback_query: { id: "q", from: { id: 12 }, message, data },
  });
  const first = await simulate(cb(id + ":waiting:paid"));
  assert.equal(first.queries.length, 0);
  const confirm =
    first.calls[1].args.reply_markup.inline_keyboard[0][0].callback_data;
  assert(Buffer.byteLength(confirm) <= 64);
  const paid = await simulate(cb(confirm), { ok: true });
  assert.deepEqual(paid.queries[0].args, {
    p_chat: 12,
    p_order: id,
    p_from: "waiting",
    p_action: "paid",
  });
  const stale = await simulate(cb(confirm), null);
  assert.match(stale.calls[0].args.text, /не подтверждено/);
  assert.equal((await simulate(cb(id + ":new:done:yes"))).queries.length, 0);
});
