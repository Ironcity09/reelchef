import { z } from "zod";
export const categories = [
  "Frühstück",
  "Hauptgericht",
  "Salat",
  "Suppe",
  "Snack",
  "Dessert",
  "Beilage",
  "Sonstiges",
];
export const categoryName = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .transform((name) => name.normalize("NFC").replace(/\s+/gu, " "));
export const savedCategories = z.array(categoryName);
export function matchCategory(names: string[], name: string) {
  return names.find(
    (item) => item.localeCompare(name, "de", { sensitivity: "accent" }) === 0,
  );
}
export const diets = [
  "Mischkost",
  "Vegetarisch",
  "Vegan",
  "Mit Fisch",
  "Mit Fleisch",
];
export function instagram(input: string) {
  const m = input
    .trim()
    .match(
      /^https:\/\/(?:(?:www|m)\.)?instagram\.com\/(?:[\w.]+\/)?(reel|reels|p|tv)\/([\w-]{1,80})\/?(?:[?#][^\s]*)?$/i,
    );
  if (!m)
    throw Error(
      "Bitte gib einen gültigen Instagram-Link zu einem Reel oder Beitrag ein.",
    );
  return (
    "https://www.instagram.com/" +
    m[1].toLowerCase().replace(/^reels$/, "reel") +
    "/" +
    m[2] +
    "/"
  );
}
export function postId(url: string) {
  return url.split("/")[4];
}
export interface RecipeRecognizer<T = Partial<Recipe>> {
  recognize(input: {
    url: string;
    text: string;
    media: { mimeType: string; data: string }[];
  }): Promise<T>;
}
export function links(data: unknown) {
  const found = new Map<string, string>(),
    stack = [data];
  while (stack.length) {
    const v = stack.pop();
    if (typeof v === "string") {
      try {
        const url = instagram(v);
        found.set(postId(url), url);
      } catch {}
    } else if (v && typeof v === "object")
      for (const x of Object.values(v)) stack.push(x);
    if (found.size > 5000) throw Error("Maximal 5000 Beiträge pro Import.");
  }
  if (!found.size) throw Error("Keine Instagram-Beiträge gefunden.");
  return [...found.values()];
}
const label = z.string().trim().min(1).max(120);
const number = z.number().positive().max(100000);
const source = z
  .string()
  .max(512)
  .refine((v) => {
    try {
      return !v || instagram(v) === v;
    } catch {
      return false;
    }
  });
export const schema = z.object({
  id: z.uuid(),
  title: label,
  description: z.string().max(800).optional(),
  notes: z.string().max(3000).optional(),
  minutes: number.int(),
  serves: number.int().max(100),
  category: categoryName,
  diet: z.enum(diets),
  url: source,
  image: z
    .string()
    .max(1500000)
    .regex(
      /^(?:|\/(?:[1-5]|[7-9]|10|11|13|14)\.webp|data:image\/jpeg;base64,[a-zA-Z0-9+/]+={0,2})$/,
    ),
  nutrition: z.string().max(250),
  ingredients: z
    .array(
      z.object({
        name: label,
        unit: z.string().trim().max(30),
        amount: number,
      }),
    )
    .min(1)
    .max(100),
  steps: z.array(z.string().trim().min(1).max(2000)).min(1).max(100),
});
export type Recipe = z.infer<typeof schema>;
export const imported = z.array(schema).min(1).max(500);
export type State = {
  recipes: Recipe[];
  favorites: string[];
  plan: Record<string, string>;
  shopping: Record<string, number>;
  checked: string[];
  inbox: string[];
  version: number;
};
export const empty: State = {
  recipes: [],
  favorites: [],
  plan: {},
  shopping: {},
  checked: [],
  inbox: [],
  version: 0,
};
export function groceries(s: State) {
  const list = new Map<string, Recipe["ingredients"][number]>();
  for (const r of s.recipes)
    if (s.shopping[r.id])
      for (const i of r.ingredients) {
        const k = JSON.stringify([i.name.toLowerCase(), i.unit.toLowerCase()]);
        list.set(k, {
          ...i,
          amount:
            (list.get(k)?.amount || 0) +
            (i.amount * s.shopping[r.id]) / r.serves,
        });
      }
  return [...list];
}
export const fmt = (n: number) =>
  n.toLocaleString("de-DE", { maximumFractionDigits: 3 });
export function ingredients(raw: string) {
  return raw
    .trim()
    .split("\n")
    .map((line) => {
      const [n, u, ...name] = line.trim().split(/\s+/);
      if (!u || !name.length || !(Number(n.replace(",", ".")) > 0))
        throw Error(
          "Jede Zutat braucht Menge, Einheit und Name, z. B. 2 Stück Eier.",
        );
      return {
        amount: Number(n.replace(",", ".")),
        unit: u === "-" ? "" : u,
        name: name.join(" "),
      };
    });
}
