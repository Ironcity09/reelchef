import { instagram, type Recipe } from "./model.ts";

export function sharedLink(input: string) {
  for (const candidate of input.match(/https?:\/\/[^\s<>"']+/gi) ?? []) {
    try {
      return instagram(candidate.replace(/[).,;]+$/, ""));
    } catch {}
  }
  return "";
}
export function localRecipe(text: string, url: string): Recipe {
  const lines = text
    .split(/\r?\n/)
    .map((x) => x.replace(/^[\s•·●*–-]+/, "").trim())
    .filter(Boolean);
  const ingredients: Recipe["ingredients"] = [],
    steps: string[] = [],
    rest: string[] = [];
  let title = "",
    section = "start";
  for (const line of lines) {
    if (/^https?:\/\//i.test(line)) continue;
    if (/^(zutaten|rezept)(\s+für.*)?\s*:?$/i.test(line)) {
      section = "ingredients";
      continue;
    }
    if (/^(zubereitung|anleitung|schritte|so geht.s)\s*:?$/i.test(line)) {
      section = "steps";
      continue;
    }
    if (/^(nährwerte|kalorien|#)|\b\d+\s*kcal/i.test(line)) {
      section = "end";
      continue;
    }
    if (section === "end") continue;
    if (
      /^(?:schritt\s*)?\d+[.)]\s+|\b(backen|kochen|vermischen|verrühren|braten|garen|rösten|vorheizen)\b/i.test(
        line,
      )
    )
      section = "steps";
    if (section === "steps") {
      steps.push(line.replace(/^(?:schritt\s*)?\d+[.)]\s+/i, ""));
      continue;
    }
    if (/\d+\s*(min\b|minuten|portionen|personen|°)/i.test(line)) {
      rest.push(line);
      continue;
    }
    const m = line.match(
      /^(\d+(?:[.,]\d+)?|½|¼|¾)\s*(kg|mg|g|ml|cl|dl|l|el|tl|stück|stk\.?|x|scheiben?|dosen?|prise[n]?|zehen?|bund|päckchen|becher)?\s+(.+)$/i,
    );
    if (m) {
      const amount =
        ({ "½": 0.5, "¼": 0.25, "¾": 0.75 } as Record<string, number>)[m[1]] ??
        Number(m[1].replace(",", "."));
      ingredients.push({
        amount,
        unit: /^x$/i.test(m[2]) ? "Stück" : m[2] || "",
        name: m[3],
      });
      section = "ingredients";
    } else if (section === "ingredients")
      ingredients.push({ amount: 0, unit: "", name: line });
    else if (
      !title &&
      line.length <= 100 &&
      !/^\d|instagram|gespeichert|https?:/i.test(line)
    )
      title = line;
    else rest.push(line);
  }
  const serves = Number(
    text.match(/(\d{1,2})\s*(?:portionen?|personen?)\b/i)?.[1] ?? 0,
  );
  const times = [...text.matchAll(/(\d+)\s*min(?:uten?)?\b/gi)].map((m) =>
    Number(m[1]),
  );
  const prep = text.match(
    /(?:vorbereitung|arbeitszeit)(?:szeit)?\s*:?\s*(\d+)\s*min/i,
  );
  const cook = text.match(/(?:koch|back|gar)zeit\s*:?\s*(\d+)\s*min/i);
  const minutes = Number(
    text.match(/gesamt(?:zeit)?\s*:?\s*(\d+)\s*min/i)?.[1] ??
      (prep && cook
        ? Number(prep[1]) + Number(cook[1])
        : times.length === 1
          ? times[0]
          : 0),
  );
  const nutrition = lines
    .filter((x) =>
      /\d\s*(kcal|g\s*(eiweiß|protein|fett|kohlenhydrate|carbs))/i.test(x),
    )
    .join(" · ");
  const category = /suppe|eintopf/i.test(text)
    ? "Suppe"
    : /salat\b/i.test(title)
      ? "Salat"
      : /kuchen|dessert|pudding|tiramisu/i.test(title)
        ? "Dessert"
        : /frühstück|porridge|overnight oats/i.test(title)
          ? "Frühstück"
          : /snack/i.test(title)
            ? "Snack"
            : "Hauptgericht";
  return {
    id: crypto.randomUUID(),
    title,
    description: "",
    category,
    diet: /\bvegan\b/i.test(text)
      ? "Vegan"
      : /\bvegetarisch\b/i.test(text)
        ? "Vegetarisch"
        : "Mischkost",
    serves,
    minutes,
    nutrition: nutrition.slice(0, 250),
    url,
    image: "",
    ingredients,
    steps,
    notes: [
      "Automatisch erkannt. Bitte Mengen, Gesamtzeit, Ernährungsform und Nährwertbezug prüfen.",
      ...rest,
    ]
      .join("\n")
      .slice(0, 3000),
  };
}
