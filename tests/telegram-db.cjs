const { PGlite } = require("@electric-sql/pglite");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const db = new PGlite();
const [buyer, a, b] = Array.from({ length: 3 }, () => crypto.randomUUID());
const asUser = (id) =>
  db.exec(
    "reset role; set role authenticated; set request.jwt.claim.sub='" +
      id +
      "';",
  );
const rpc = async (q, ...v) =>
  (await db.query("select (select " + q + ") as data", v)).rows[0].data;
const service = () => db.exec("reset role; set role service_role;");
const inbox = (...args) =>
  rpc(
    "tg_inbox($1,$2,$3,$4)",
    args[0],
    args[1],
    args[2] || null,
    args[3] || null,
  );
const settings = (manager, code) =>
  rpc("tg_settings($1,'link',$2)", manager, code);
const sql = (file) => fs.readFileSync("supabase/" + file + ".sql", "utf8");
(async () => {
  await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;
create table auth.users(id uuid primary key);insert into auth.users values ('${buyer}'),('${a}'),('${b}');
create function auth.uid() returns uuid language sql stable as $$ select current_setting('request.jwt.claim.sub',true)::uuid $$;
grant usage on schema auth to authenticated;
create schema net; create table requests(payload jsonb);
create function net.http_post(url text,body jsonb,timeout_milliseconds integer) returns void language sql as $$insert into public.requests values(body)$$;`);
  await db.exec(sql("schema"));
  await db.exec(sql("customer-orders"));
  await db.exec(
    `insert into public.admin_users(user_id) values ('${a}'),('${b}')`,
  );
  const bot = sql("telegram-orders").replace(
    "create extension if not exists pg_net;",
    "",
  );
  await db.exec(bot);
  await db.exec(bot);
  for (const [user, chat, manager] of [
    [buyer, 101, false],
    [a, 102, true],
    [b, 103, true],
  ]) {
    await service();
    const { code } = await inbox(chat, manager ? "team" : "buyer");
    await asUser(buyer);
    if (manager) await assert.rejects(settings(true, code));
    await assert.rejects(settings(!manager, code));
    await asUser(user);
    assert.equal((await settings(manager, code)).linked, true);
    await assert.rejects(settings(manager, code));
    await assert.rejects(inbox(chat, "orders"));
  }
  await asUser(buyer);
  const id = await rpc(
    "request_order($1,$2,$3)",
    buyer,
    crypto.randomUUID(),
    JSON.stringify([
      { title: "Game", option: "UC", quantity: 1, price: 90, region: "" },
    ]),
  );
  await db.exec("reset role");
  const { ticket } = await rpc("payload from requests limit 1");
  await asUser(buyer);
  await assert.rejects(rpc("tg_event($1)", ticket));
  await service();
  const event = await rpc("tg_event($1)", ticket);
  assert.equal(event.team.length, 2);
  assert.equal(event.buyer, 101);
  assert.equal(await rpc("tg_event($1)", ticket), null);
  assert.equal(await inbox(101, "orders"), null);
  assert.equal(await inbox(101, "claim", id, "new"), null);
  assert.equal((await inbox(102, "claim", id, "new")).ok, true);
  await assert.rejects(inbox(103, "claim", id, "new"));
  assert.equal(await inbox(103, "waiting", id, "new"), null);
  await assert.rejects(inbox(102, "paid", id, "new"));
  assert.equal((await inbox(102, "orders"))[0].assignment, "mine");
  await asUser(b);
  await assert.rejects(rpc("change_order_status($1,'new','waiting')", id));
  await asUser(a);
  await rpc("change_order_status($1,'new','release')", id);
  await service();
  await inbox(103, "claim", id, "new");
  await inbox(103, "waiting", id, "new");
  await assert.rejects(inbox(103, "waiting", id, "new"));
  await inbox(103, "paid", id, "waiting");
  await inbox(103, "working", id, "paid");
  await asUser(b);
  await rpc("change_order_status($1,'working','done')", id);
  await asUser(buyer);
  assert.equal(await rpc("status from customer_orders"), "done");
  assert.equal(await rpc("count(*)::int from order_handlers"), 0);
  await db.exec(`reset role; delete from admin_users where user_id='${a}'`);
  await service();
  assert.equal(await inbox(102, "orders"), null);
  await inbox(103, "stop");
  assert.equal(await inbox(103, "orders"), null);
  console.log(
    "PASS Telegram SQL, isolation, claims, releases, transitions, notifications, revocation",
  );
})().finally(() => db.close());
