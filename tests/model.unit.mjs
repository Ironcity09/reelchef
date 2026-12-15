import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ingredients,
  groceries,
  empty,
  links,
  instagram,
  imported,
} from "../app/model.ts";
test("Instagram-Export normalisieren, deduplizieren und Fremdlinks ausschließen", () => {
  assert.deepEqual(
    links({
      saved_saved_media: [
        {
          string_map_data: {
            Link: { href: "https://instagram.com/reel/ABC?igsh=abc" },
          },
        },
        "https://www.instagram.com/reel/ABC/",
        "https://example.com/p/456",
      ],
    }),
    ["https://www.instagram.com/reel/ABC/"],
  );
  assert.throws(() => instagram("https://instagram.com.evil.test/p/abc/"));
  assert.throws(() => links(["javascript:alert(1)"]));
});
test("Einkauf nach Portionen und Einheit", () => {
  const recipes = [
    { id: "a", serves: 2, ingredients: ingredients("0,5 kg Mehl") },
    { id: "b", serves: 4, ingredients: ingredients("1 kg Mehl\n10 g Mehl") },
  ];
  assert.deepEqual(
    groceries({ ...empty, recipes, shopping: { a: 4, b: 2 } }).map(
      ([, i]) => i.amount,
    ),
    [1.5, 5],
  );
  assert.throws(() => ingredients("Salz"));
});
test("Unvollständige Rezepte ablehnen", () =>
  assert.equal(imported.safeParse([{ title: "Reis" }]).success, false));
test("Rezeptimport erlaubt eigene Kategorien und prüft ihre Länge", () => {
  const recipe = {
    id: crypto.randomUUID(),
    title: "Reis",
    category: "  Meal   Prep  ",
    diet: "Vegan",
    serves: 1,
    minutes: 15,
    ingredients: ingredients("100 g Reis"),
    steps: ["Kochen"],
    url: "",
    image: "",
    nutrition: "",
  };
  assert.equal(imported.parse([recipe])[0].category, "Meal Prep");
  for (const category of [" ", "a".repeat(41)]) {
    assert.equal(imported.safeParse([{ ...recipe, category }]).success, false);
  }
});
