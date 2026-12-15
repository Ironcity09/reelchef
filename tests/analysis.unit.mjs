import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { POST } from "../app/api/analyze/route.ts";
import { hasText, parseResult, preview } from "../app/analysis.ts";
import { links, schema } from "../app/model.ts";
const url = "https://www.instagram.com/reel/AbC/";
const answer = {
  title: "Toast",
  description: "Knusprig",
  category: "Snack",
  diet: "Vegetarisch",
  serves: 1,
  prep: 2,
  cook: 3,
  kcal: 200,
  protein: 3,
  carbs: 20,
  fat: 2,
  notes: "Schätzung",
  ingredients: [{ name: "Toast", amount: 2, unit: "Scheiben" }],
  steps: ["Rösten"],
};
test("Manuelle Vorschau, Linkvarianten, Lücken und ungültige Antworten", () => {
  assert.equal(
    links([url, url.replace("reel", "p"), url.replace("reel", "REELS")]).length,
    1,
  );
  assert.ok(!hasText(url + " https://instagram.com/p/ABC"));
  assert.throws(() => parseResult("{}", url));
  const r = preview(
    parseResult(JSON.stringify({ ...answer, url: "https://example.org" }), url),
  );
  assert.equal(schema.parse(r).url, url);
  assert.match(r.nutrition, /Geschätzt/);
  assert.throws(() => schema.parse(preview({ ...answer, serves: null })));
});
test("Migration zweimal, RLS, Zugriff, parallele Reservierung und Limit", async () => {
  const db = new PGlite(),
    id = crypto.randomUUID();
  try {
    await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
create schema auth;create schema storage;create table auth.users(id uuid primary key);
insert into auth.users values ('${id}');
create function auth.uid() returns uuid language sql as $$select '${id}'::uuid$$;
create table storage.buckets(id text primary key,name text, public boolean,file_size_limit int, allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text);
alter table storage.objects enable row level security;
create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
grant usage on schema auth,storage to authenticated;
grant select,insert,delete,update on storage.objects to authenticated;`);
    const sql = readFileSync("supabase/analysis.sql", "utf8");
    await db.exec(sql);
    await db.exec(sql);
    const claim = async (k) =>
      (await db.query("select reelchef_claim($1,$2,2) as c", [id, k])).rows[0]
        .c;
    await db.exec("set role authenticated");
    await assert.rejects(claim("a"));
    await assert.rejects(db.exec("select * from reelchef_results"));
    await assert.rejects(
      db.exec(
        "insert into storage.objects values ('reelchef-temp','foreign/file')",
      ),
    );
    await db.exec(
      `insert into storage.objects values ('reelchef-temp','${id}/file');reset role;set role service_role`,
    );
    assert.deepEqual(await Promise.all([claim("a"), claim("a")]), [
      { ok: true },
      { busy: true },
    ]);
    await db.exec("update reelchef_results set answer='{}'");
    assert.deepEqual(await claim("b"), { ok: true });
    assert.deepEqual(await claim("c"), { limited: true });
    assert.deepEqual(await claim("a"), { cached: {} });
  } finally {
    await db.close();
  }
});
test("API mit simuliertem Supabase und Gemini", async (t) => {
  const id = crypto.randomUUID();
  Object.assign(process.env, {
    NEXT_PUBLIC_SUPABASE_URL: "https://test.supabase.co",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "test",
    GEMINI_MODEL: "gemini-test",
    GEMINI_API_KEY: "fake",
    SUPABASE_SERVICE_ROLE_KEY: "test",
    GEMINI_TERMS_CONFIRMED: "true",
  });
  let count = 0,
    mode = "ok",
    removed = false;
  t.mock.method(globalThis, "fetch", async (address, init) => {
    const path = String(address);
    if (path.includes("/auth/v1/user")) return Response.json({ id });
    if (path.includes("/storage/v1/object/")) {
      if (init.method === "DELETE") {
        removed = true;
        return Response.json([]);
      }
      return new Response("0000ftyp", {
        headers: { "Content-Type": "video/quicktime" },
      });
    }
    if (path.includes("/rpc/")) {
      assert.equal(JSON.parse(init.body).cap, 5);
      return Response.json({ [mode === "limited" ? "limited" : "ok"]: true });
    }
    if (path.includes("/reelchef_results")) return Response.json([]);
    assert.match(path, /gemini-test:generateContent/);
    count++;
    if (mode === "quota") return Response.json({}, { status: 429 });
    return Response.json({
      candidates: [
        {
          content: {
            parts: [{ text: mode === "bad" ? "{}" : JSON.stringify(answer) }],
          },
        },
      ],
    });
  });
  const send = (text = "Toast", files = []) =>
    POST(
      new Request("https://example.org/api/analyze", {
        method: "POST",
        headers: { authorization: "Bearer test" },
        body: JSON.stringify({ url, text, files, limit: 10, consent: true }),
      }),
    );
  assert.equal((await POST(new Request("https://example.org"))).status, 401);
  assert.equal((await send()).status, 403);
  process.env.AI_ALLOWED_USERS = id;
  assert.equal((await send(url)).status, 400);
  const res = await send("Toast", [
    { id: crypto.randomUUID(), mimeType: "video/quicktime", size: 8 },
  ]);
  assert.equal((await res.json()).title, "Toast");
  assert.ok(removed);
  mode = "limited";
  assert.equal((await send()).status, 429);
  mode = "quota";
  assert.equal((await send()).status, 429);
  mode = "bad";
  assert.equal((await send()).status, 502);
  assert.equal(count, 3);
});
