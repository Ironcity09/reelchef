import { test } from "node:test";
import assert from "node:assert/strict";
import { localRecipe, sharedLink } from "../app/extract.ts";
import { parseResult } from "../app/analysis.ts";
test("Deutsche Caption mit unbekannter Gewürzmenge", () => {
  const draft = localRecipe(
    `Spinatlasagne
Zutaten für 2 Portionen
• 300g Rahmspinat
• 2x Eier
• Salz
• 0,5 TL Pfeffer
Bei 200 Grad 30min backen
Nährwerte pro Portion
437kcal - 27g Carbs - 42g Protein - 16g Fett`,
    "",
  );
  assert.equal(draft.title, "Spinatlasagne");
  assert.equal(draft.serves, 2);
  assert.equal(draft.minutes, 30);
  assert.deepEqual(
    draft.ingredients.map((i) => i.amount),
    [300, 2, 0, 0.5],
  );
  assert.equal(draft.steps.length, 1);
  assert.match(draft.nutrition, /42g Protein/);
});
test("Nur direkte Instagram-Beiträge aus geteilten Links übernehmen", () => {
  assert.equal(
    sharedLink("Schau mal https://instagram.com/p/ABC/?igsh=xyz"),
    "https://www.instagram.com/p/ABC/",
  );
  assert.equal(sharedLink("https://instagram.com.example/p/ABC/"), "");
  assert.throws(() => parseResult("kein Rezept", ""));
});
test("Name aus Caption und Zutaten statt Social-Media-Einstieg", () => {
  const draft = localRecipe(
    "Wenn du wenig Zeit hast, probiere diese Mealprep Lasagne!\nRezept:\n300g Rahmspinat\n4x Lasagneblätter\n30min bei 200 Grad backen\nNährwerte pro Portion (hier zwei)\n437kcal",
    "",
  );
  assert.equal(draft.title, "Lasagne mit Rahmspinat");
  assert.equal(draft.serves, 2);
  assert.match(draft.notes, /vorgeschlagen/);
});
test("Eine Portion ist keine Zutat", () => {
  const draft = localRecipe(
    "Toast\n1 Portion\n5 Minuten\n2 Scheiben Brot\nBrot rösten.",
    "",
  );
  assert.equal(draft.serves, 1);
  assert.deepEqual(draft.ingredients, [
    { name: "Brot", amount: 2, unit: "Scheiben" },
  ]);
});
