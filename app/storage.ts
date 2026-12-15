import { createClient } from "@supabase/supabase-js";
import type { State } from "./model";
import { demo } from "./demo";
import { configurationError, diagnose } from "./auth";
const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "")
    .trim()
    .replace(/\/+$/, ""),
  key = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "").trim();
export const configError = configurationError(url, key);
export const checkConnection = () => diagnose(url, key);
export const db = !configError ? createClient(url, key) : null;
const bucket = db?.storage.from("recipe-images");
const local = "reelchef-v1";
export function dataURL(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(Error("Bild nicht lesbar."));
    reader.readAsDataURL(blob);
  });
}
export async function compress(file: File) {
  if (file.size > 15000000)
    throw Error("Das Bild darf maximal 15 MB groß sein.");
  const img = await createImageBitmap(file);
  const canvas = document.createElement("canvas"),
    scale = Math.min(1, 1000 / Math.max(img.height, img.width));
  canvas.width = img.width * scale;
  canvas.height = img.height * scale;
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  return canvas.toDataURL("image/jpeg", 0.78);
}
const paths = new Map<string, string>();
export function forget() {
  paths.clear();
}
export async function read(uid: string): Promise<State> {
  if (!uid) return JSON.parse(localStorage.getItem(local) || "null") ?? demo;
  const { data, error } = await db!.rpc("load_kitchen");
  if (error) throw error;
  const state = data as State;
  for (const r of state.recipes)
    if (r.image.startsWith(uid + "/")) {
      const result = await bucket!.download(r.image);
      if (result.error) throw result.error;
      const path = r.image;
      r.image = await dataURL(result.data);
      paths.set(r.image, path);
    }
  return state;
}
export async function write(state: State, uid: string) {
  if (!uid) {
    localStorage.setItem(local, JSON.stringify(state));
    return state.version;
  }
  const recipes = [];
  for (const r of state.recipes) {
    let image = r.image;
    if (image.startsWith("data:")) {
      if (!paths.get(image)?.startsWith(uid + "/")) {
        const path = uid + "/" + crypto.randomUUID() + ".jpg";
        const { error } = await bucket!.upload(
          path,
          await (await fetch(image)).blob(),
          { contentType: "image/jpeg" },
        );
        if (error) throw error;
        paths.set(image, path);
      }
      image = paths.get(image)!;
    }
    recipes.push({ ...r, image });
  }
  const { data, error } = await db!.rpc("save_kitchen", {
    payload: { ...state, recipes, owner: uid },
  });
  if (error)
    throw Error(
      error.message === "conflict"
        ? "Auf einem anderen Gerät geändert. Bitte Konto öffnen und synchronisieren."
        : "Speichern fehlgeschlagen. Verbindung und Supabase prüfen.",
    );
  for (const [img, path] of paths)
    if (path.startsWith(uid + "/") && !recipes.some((r) => r.image === path)) {
      await bucket!.remove([path]);
      paths.delete(img);
    }
  return Number(data);
}
