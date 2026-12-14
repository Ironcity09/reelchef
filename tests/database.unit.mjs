import { PGlite } from "@electric-sql/pglite";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { empty } from "../app/model.ts";
test("SQL-Schema, Kontentrennung, Storage und Versionskonflikt", async () => {
  const db = new PGlite(),
    a = crypto.randomUUID(),
    b = crypto.randomUUID(),
    id = crypto.randomUUID();
  try {
    await db.exec(`create role anon; create role authenticated;
create schema auth;create schema storage;
create table auth.users(id uuid primary key);
insert into auth.users values ('${a}'),('${b}');
create function auth.uid() returns uuid language sql as $$select current_setting('app.uid')::uuid$$;
create table storage.buckets(id text,name text, public boolean,file_size_limit int, allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text);
alter table storage.objects enable row level security;
create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
grant usage on schema auth,storage to authenticated;
grant select,insert,delete,update on storage.objects to authenticated;`);
    await db.exec(readFileSync("supabase/schema.sql", "utf8"));
    await db.exec(
      `set role authenticated;set app.uid='${a}';insert into storage.objects values ('recipe-images','${a}/a.jpg')`,
    );
    const state = {
      ...empty,
      recipes: [{ id }],
      favorites: [id],
      shopping: { [id]: 2 },
      plan: { "2026-01-05": id },
      checked: ["Ei"],
      inbox: ["https://www.instagram.com/p/abc/"],
    };
    const save = (owner, version) =>
      db.query("select save_kitchen($1::jsonb)", [
        JSON.stringify({ ...state, version, owner }),
      ]);
    const load = async () =>
      (await db.query("select load_kitchen() as data")).rows[0].data;
    await save(a, 0);
    await save(a, 1);
    assert.deepEqual(await load(), { ...state, version: 2 });
    await assert.rejects(save(a, 0), /conflict/);
    await db.exec(`set app.uid='${b}'`);
    assert.deepEqual(await load(), empty);
    assert.equal(
      (await db.query("select * from storage.objects")).rows.length,
      0,
    );
    await assert.rejects(
      db.exec(
        `insert into storage.objects values ('recipe-images','${a}/b.jpg')`,
      ),
      /row-level/,
    );
    await assert.rejects(
      db.exec(`insert into favorites values ('${a}','${id}')`),
      /row-level/,
    );
    await assert.rejects(save(a, 2), /account mismatch/);
    await save(b, 0);
    assert.deepEqual(await load(), { ...state, version: 1 });
  } finally {
    await db.close();
  }
});
