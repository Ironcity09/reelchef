import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { instagram, type RecipeRecognizer } from "../../model.ts";
import {
  type Analysis,
  hasText,
  maxBytes,
  parseResult,
  prompt,
  types,
} from "../../analysis.ts";

export const maxDuration = 60;
const body = z.object({
  url: z
    .string()
    .max(512)
    .transform((v) => instagram(v)),
  text: z.string().trim().max(15000),
  files: z
    .array(
      z.object({
        id: z.uuid(),
        mimeType: z.enum(types),
        size: z.number().int().positive().max(maxBytes),
      }),
    )
    .max(6),
  consent: z.literal(true),
  limit: z.number().int().positive().max(100),
});
function error(message: string, status = 400) {
  return Response.json({ message }, { status });
}

class ProviderError extends Error {}
function gemini(model: string, key: string): RecipeRecognizer<Analysis> {
  return {
    async recognize({ url, text, media }) {
      const response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/" +
          model +
          ":generateContent",
        {
          method: "POST",
          redirect: "error",
          headers: {
            "x-goog-api-key": key,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  ...media.map((inlineData) => ({ inlineData })),
                  { text: prompt(url, text) },
                ],
              },
            ],
            generationConfig: { responseMimeType: "application/json" },
          }),
          signal: AbortSignal.timeout(38000),
        },
      );
      if (response.status === 429)
        throw new ProviderError(
          "Gemini-Kontingent erschöpft. Bitte später prüfen.",
        );
      if (!response.ok) throw Error();
      const parts = (await response.json()).candidates?.[0]?.content?.parts;
      return parseResult(
        parts?.map((p: { text: string }) => p.text).join("") ?? "",
        url,
      );
    },
  };
}
const options = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
};
async function handle(request: Request) {
  const env = process.env,
    endpoint = env.NEXT_PUBLIC_SUPABASE_URL,
    publishable = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer (\S+)$/)?.[1];
  if (!token || !endpoint || !publishable) return error("Bitte anmelden.", 401);
  const {
    data: { user },
    error: authError,
  } = await createClient(endpoint, publishable, options).auth.getUser(token);
  if (authError || !user || user.is_anonymous)
    return error("Sitzung abgelaufen. Bitte erneut anmelden.", 401);
  const cap = Number(env.AI_DAILY_LIMIT ?? 5),
    model = env.GEMINI_MODEL,
    key = env.GEMINI_API_KEY,
    secret = env.SUPABASE_SERVICE_ROLE_KEY;
  if (
    !env.AI_ALLOWED_USERS?.split(",")
      .map((x) => x.trim())
      .includes(user.id) ||
    env.GEMINI_TERMS_CONFIRMED !== "true" ||
    !model ||
    !/^gemini-[a-zA-Z0-9._-]+$/.test(model) ||
    !key ||
    !secret ||
    !Number.isInteger(cap) ||
    cap < 1 ||
    cap > 100
  )
    return error("Gemini ist für dieses Konto deaktiviert.", 403);
  if (request.method === "GET")
    return Response.json(
      { cap },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  let input;
  try {
    input = body.parse(await request.json());
  } catch {
    return error("Bitte Eingaben und Einwilligung prüfen.");
  }
  const { url, text, files, limit } = input;
  if (!files.length && !hasText(text))
    return error("Ein Link allein reicht nicht.");
  if (files.reduce((n, f) => n + f.size, 0) > maxBytes)
    return error("Maximal 12 MB insgesamt.");
  const admin = createClient(endpoint, secret, options),
    bucket = admin.storage.from("reelchef-temp");
  const paths = files.map((f) => user.id + "/" + f.id);
  const media: { mimeType: string; data: string }[] = [];
  try {
    for (const [i, path] of paths.entries()) {
      const { data } = await bucket.download(path);
      if (
        !data ||
        data.size !== files[i].size ||
        data.type !== files[i].mimeType
      )
        return error("Datei fehlt oder Dateityp stimmt nicht.");
      const bytes = Buffer.from(await data.arrayBuffer());
      const mimeType =
        data.type === "video/quicktime" ? "video/mov" : data.type;
      const signature = mimeType.startsWith("video/")
        ? bytes.toString("ascii", 4, 8) === "ftyp"
        : mimeType === "image/png"
          ? bytes.readUInt32BE() === 0x89504e47
          : mimeType === "image/jpeg"
            ? bytes.readUInt16BE() === 0xffd8
            : bytes.toString("ascii", 8, 12) === "WEBP";
      if (!signature) return error("Ungültiges Bild- oder Videoformat.");
      media.push({ mimeType, data: bytes.toString("base64") });
    }
  } finally {
    if (paths.length && (await bucket.remove(paths)).error) throw Error();
  }
  const fingerprint = createHash("sha256")
    .update(JSON.stringify([text, media]))
    .digest("hex");
  const { data: claim } = await admin.rpc("reelchef_claim", {
    who: user.id,
    digest_key: fingerprint,
    cap: Math.min(cap, limit),
  });
  if (claim?.cached) return Response.json({ ...claim.cached, url });
  if (claim?.limited)
    return error("Tageslimit erreicht. Ab 00:00 UTC wieder verfügbar.", 429);
  if (claim?.busy)
    return error("Analyse läuft bereits. Bitte kurz warten.", 409);
  if (!claim?.ok)
    return error("Kontingent nicht prüfbar. SQL-Einrichtung prüfen.", 503);
  const row = admin.from("reelchef_results");
  try {
    const answer = await gemini(model, key).recognize({ url, text, media });
    const { error: failed } = await row
      .update({ answer })
      .match({ owner: user.id, fingerprint });
    if (failed) throw Error();
    return Response.json(answer);
  } catch (e) {
    await admin
      .from("reelchef_results")
      .delete()
      .match({ owner: user.id, fingerprint })
      .is("answer", null);
    return e instanceof ProviderError
      ? error(e.message, 429)
      : error(
          "Keine gültige Analyse erhalten. Inhalt, Modell und API-Einstellungen prüfen.",
          502,
        );
  }
}
export async function POST(request: Request) {
  try {
    return await handle(request);
  } catch {
    return error(
      "Verbindung fehlgeschlagen. Bitte später erneut versuchen.",
      503,
    );
  }
}
export const GET = POST;
