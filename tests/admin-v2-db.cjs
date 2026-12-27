// Isolated local PostgreSQL test. No network or live credentials.
const { PGlite } = require("@electric-sql/pglite"),
  assert = require("node:assert/strict"),
  fs = require("fs");
const db = new PGlite(),
  a = crypto.randomUUID(),
  b = crypto.randomUUID(),
  admin = crypto.randomUUID();

const schema = fs.readFileSync("supabase/schema.sql", "utf8");
const user = (id) =>
  db.exec(
    "reset role; set role authenticated; set request.jwt.claim.sub='" +
      id +
      "';",
  );
const query = async (q, v) => (await db.query(q, v)).rows;
(async () => {
  await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values ('${a}'),('${b}'),('${admin}');
create function auth.uid() returns uuid language sql stable as $$ select current_setting('request.jwt.claim.sub',true)::uuid $$;
grant usage on schema auth to authenticated;
create table public.admin_users(user_id uuid primary key);insert into public.admin_users values ('${admin}'),('${b}');`);
  await db.exec(
    "create function auth.jwt() returns jsonb language sql as $$select '{}'::jsonb$$; create schema storage; create table storage.objects(bucket_id text);",
  );
  await db.exec(schema);
  const patch = fs.readFileSync("supabase/admin-v2.sql", "utf8");
  await db.exec(patch);
  await db.exec(patch);
  await user(admin);
  await query("select * from admin_heartbeat(null)");
  await query("select * from admin_heartbeat(null)");
  await query("insert into products(slug,title) values ('a','A'),('b','B')");
  const rows = await query(
    "select id,updated_at::text as version,false as active from products order by id",
  );
  await query("select * from admin_heartbeat($1)", [rows[0].id]);
  await user(b);
  const online = await query("select * from admin_heartbeat(null)");
  assert.equal(online.length, 2);
  assert.equal(online.find((row) => row.user_id === admin).editing, rows[0].id);
  await user(admin);
  const batch = "select admin_product_batch($1::jsonb)";
  await assert.rejects(
    query(batch, [JSON.stringify([rows[0], { ...rows[1], version: null }])]),
  );
  assert.equal((await query("select * from products where active")).length, 2);
  await query(batch, [JSON.stringify(rows)]);
  await query("delete from products where slug='a'");
  await query(
    "insert into products(id,slug,title) select record_id,'a','A' from catalog_history where action='DELETE'",
  );
  assert.equal(
    (await query("select * from catalog_history where restored")).length,
    1,
  );
  await query("insert into steam_keys(title) values ('Test')");
  assert.equal((await query("select * from catalog_history")).length, 7);
  await assert.rejects(query("delete from catalog_history"));
  await user(a);
  assert.equal((await query("select * from catalog_history")).length, 0);
  assert.equal((await query("select * from catalog_presence")).length, 0);
  await assert.rejects(query("select * from admin_heartbeat(null)"));
  await assert.rejects(query(batch, ["[]"]));
  await db.exec(
    "reset role; update catalog_history set happened_at=now()-interval '31 days'",
  );
  await user(admin);
  assert.equal((await query("select * from catalog_history")).length, 0);
  await query("update products set title='C' where slug='b'");
  await db.exec("reset role");
  const [event] = await query(
    "select *,count(*) over() as total from catalog_history",
  );
  assert.equal(Number(event.total), 1);
  assert.equal(event.previous.title, "B");
  assert.deepEqual(event.changes, { title: "C" });
  assert.equal(event.author, admin);
  await db.close();
  console.log("PASS SQL");
})().catch((e) => {
  console.error(e.message, e.where, e.position);
  process.exit(1);
});
