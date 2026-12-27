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
const sql = (file) => fs.readFileSync("supabase/" + file + ".sql", "utf8");
(async () => {
  await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;
create table auth.users(id uuid primary key,email text);insert into auth.users(id) values ('${buyer}'),('${a}'),('${b}');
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
  const create = async () => {
    await asUser(buyer);
    const id = await rpc(
      "request_order($1,$2,$3)",
      buyer,
      crypto.randomUUID(),
      JSON.stringify([
        { title: "Game", option: "UC", quantity: 2, price: 200, region: "" },
      ]),
    );
    await asUser(a);
    for (const [from, to] of [
      ["new", "waiting"],
      ["waiting", "paid"],
      ["paid", "working"],
      ["working", "done"],
    ])
      await rpc("change_order_status($1,$2,$3)", id, from, to);
    return id;
  };
  await create();
  await db.exec("reset role");
  const install = await db.exec(sql("finance"));
  assert.deepEqual(install.at(-1).rows[0], {
    pending_review: 1,
    missing_orders: 0,
    rls_enabled: true,
    trigger_enabled: true,
  });
  const id = await create();
  await db.exec("reset role");
  await db.exec(sql("finance"));
  await asUser(a);
  assert.equal(await rpc("count(*)::int from finance_sales"), 2);
  assert.equal(
    await rpc("manager_id from finance_sales where order_id=$1", id),
    a,
  );
  const edit = (rev, actual) =>
    db.query(
      "update finance_sales set actual=$1,fee=50,revision=$2 where order_id=$3 returning *",
      [JSON.stringify(actual), rev, id],
    );
  const values = [{ price: 21000, cost: 12000 }];
  await assert.rejects(edit(1, []));
  await assert.rejects(edit(1, [{ price: 50, cost: -1 }]));
  await assert.rejects(db.exec("update finance_sales set manager='other'"));
  await assert.rejects(db.exec("update finance_sales set items='[]'"));
  assert.equal((await edit(1, values)).rows[0].edited_by, a);
  const expense = crypto.randomUUID();
  await db.query(
    "insert into finance_expenses(id,spent_on,note,amount) values ($1,current_date,'fee',400) returning *",
    [expense],
  );
  await asUser(b);
  await assert.rejects(edit(1, values));
  assert.equal((await edit(2, values)).rows[0].edited_by, b);
  await db.exec("update finance_expenses set revision=1,voided=true");
  await asUser(buyer);
  assert.equal(await rpc("count(*)::int from finance_sales"), 0);
  assert.equal(await rpc("count(*)::int from finance_expenses"), 0);
  assert.equal((await edit(3, values)).rows.length, 0);
  await assert.rejects(
    db.exec(
      "insert into finance_expenses(note,spent_on,amount) values ('oops',current_date,1)",
    ),
  );
  await db.exec("reset role; set role anon");
  await assert.rejects(db.exec("select * from finance_sales"));
  console.log("PASS finance RLS, order capture, versioning and backfill");
})().finally(() => db.close());
