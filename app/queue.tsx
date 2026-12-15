"use client";
import { useEffect, useState, useRef } from "react";
import { ArrowUpRight, NotebookPen, Trash2 } from "lucide-react";
import { db } from "./storage";
import {
  hasText,
  maxBytes,
  parseResult,
  preview,
  prompt,
  types,
  type Analysis,
} from "./analysis";
import type { Recipe } from "./model";

type Job = {
  text?: string;
  files?: File[];
  raw?: string;
  error?: string;
  answer?: Analysis;
  selected?: boolean;
  opened?: boolean;
};
const ready = (j: Job) => !!j.files?.length || hasText(j.text || "");
async function authorization(uid: string) {
  const session = (await db?.auth.getSession())?.data.session;
  if (!session || session.user.id !== uid)
    throw Error("Bitte erneut anmelden.");
  return { Authorization: "Bearer " + session.access_token };
}
async function analyze(uid: string, url: string, j: Job, limit: number) {
  const headers = await authorization(uid);
  const bucket = db!.storage.from("reelchef-temp");
  const files = (j.files || []).map((f) => ({
    id: crypto.randomUUID(),
    mimeType: f.type,
    size: f.size,
  }));
  if (
    files.length > 6 ||
    files.reduce((s, f) => s + f.size, 0) > maxBytes ||
    files.some((f) => !types.some((t) => t === f.mimeType) || !f.size)
  )
    throw Error(
      "Bis zu sechs Dateien, insgesamt 12 MB. MP4, MOV, PNG, JPEG oder WebP wählen.",
    );
  const paths: string[] = [];
  try {
    for (const [i, file] of (j.files || []).entries()) {
      const path = uid + "/" + files[i].id;
      paths.push(path);
      const { error } = await bucket.upload(path, file, {
        contentType: file.type,
        cacheControl: "0",
      });
      if (error)
        throw Error(
          "Privater Upload fehlgeschlagen. Verbindung und Speicher prüfen.",
        );
    }
    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({
        url,
        text: j.text || "",
        files,
        limit,
        consent: true,
      }),
    });
    if (!response.ok)
      throw Error((await response.json()).message || "Analyse fehlgeschlagen.");
    return parseResult(await response.text(), url);
  } finally {
    if (paths.length) await bucket.remove(paths);
  }
}
export default function Queue({
  visiblePage,
  uid,
  inbox,
  edit,
  remove,
}: {
  visiblePage: boolean;
  uid: string;
  inbox: string[];
  edit: (url: string, draft?: Recipe) => void;
  remove: (url: string) => void;
}) {
  const [jobs, set] = useState<Record<string, Job>>({}),
    [api, choose] = useState(false),
    [cap, configure] = useState(0),
    [limit, adjust] = useState(5),
    [consent, agree] = useState(false),
    [running, run] = useState(""),
    [progress, report] = useState(""),
    [visible, more] = useState(25);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    const active = new Set(inbox);
    queueMicrotask(() =>
      set((old) =>
        Object.keys(old).some((url) => !active.has(url))
          ? Object.fromEntries(
              Object.entries(old).filter(([url]) => active.has(url)),
            )
          : old,
      ),
    );
  }, [inbox]);
  function update(url: string, change: Job) {
    set((old) => ({ ...old, [url]: { ...old[url], ...change } }));
  }
  async function check() {
    try {
      const response = await fetch("/api/analyze", {
        headers: await authorization(uid),
      });
      if (!response.ok) throw Error();
      const { cap } = await response.json();
      const bucket = db!.storage.from("reelchef-temp");
      const { data: objects } = await bucket.list(uid, {
        limit: 100,
        sortBy: { column: "created_at", order: "asc" },
      });
      const stale = objects
        ?.filter((o) => Date.parse(o.created_at ?? "") < Date.now() - 3600000)
        .map((o) => uid + "/" + o.name);
      if (stale?.length) await bucket.remove(stale);
      configure(cap);
      adjust(cap);
      choose(true);
      report("");
    } catch {
      report(
        "Gemini ist nicht verfügbar. Anmeldung und serverseitige Freigabe prüfen.",
      );
    }
  }
  if (!visiblePage) return null;
  function status(url: string) {
    const j = jobs[url] || {};
    return running === url
      ? "In Analyse"
      : j.answer
        ? "Erfolgreich"
        : j.error
          ? "Fehler"
          : ready(j)
            ? "Bereit"
            : j.opened
              ? "Inhalt erforderlich"
              : "Offen";
  }
  const stats = new Map<string, number>();
  for (const url of inbox) {
    const name = status(url);
    stats.set(name, (stats.get(name) || 0) + 1);
  }
  const selected = inbox.filter(
    (u) => jobs[u]?.selected && ready(jobs[u]) && !jobs[u].answer,
  );
  async function processJobs(urls: string[]) {
    if (
      running ||
      !api ||
      !consent ||
      limit < 1 ||
      limit > cap ||
      !Number.isInteger(limit)
    )
      return;
    for (const [i, url] of urls.entries()) {
      if (!alive.current) return;
      run(url);
      report(`Analyse ${i + 1} von ${urls.length}`);
      try {
        const answer = await analyze(uid, url, jobs[url], limit);
        update(url, { answer, selected: false, error: "", files: [] });
      } catch (e) {
        update(url, {
          error: e instanceof Error ? e.message : "Analyse fehlgeschlagen.",
        });
        report(
          "Verarbeitung gestoppt. " +
            (e instanceof Error ? e.message : "Verbindung prüfen."),
        );
        run("");
        return;
      }
    }
    run("");
    report(urls.length + " analysiert. Bitte Vorschau prüfen.");
  }
  const allowed =
    api && consent && limit >= 1 && limit <= cap && Number.isInteger(limit);
  return (
    <section className="queue">
      <h2 className="my-6">Offene Beiträge ({inbox.length})</h2>
      <div className="panel mb-4">
        <div className="flex flex-wrap gap-2">
          {[
            "Offen",
            "Inhalt erforderlich",
            "Bereit",
            "In Analyse",
            "Erfolgreich",
            "Fehler",
          ].map((s) => (
            <span className="stat" key={s}>
              {s} · {stats.get(s) || 0}
            </span>
          ))}
        </div>
        <fieldset disabled={!!running}>
          <label>
            KI-Anbieter
            <select
              value={api ? "api" : "manual"}
              onChange={(e) => {
                agree(false);
                if (e.target.value === "api") void check();
                else choose(false);
              }}
            >
              <option value="manual">Manuell · ohne API-Kosten</option>
              <option disabled={!uid} value="api">
                Gemini · Freigabe prüfen
              </option>
            </select>
          </label>
          <p>
            Entwürfe und Dateien bleiben bis zum Neuladen oder Abmelden auf
            diesem Gerät. Nur eigene oder freigegebene Inhalte ohne sensible
            Daten verwenden.
          </p>
          {api ? (
            <>
              <label>
                Analysen pro UTC-Tag (Servermaximum {cap})
                <input
                  type="number"
                  min={1}
                  max={cap}
                  value={limit || ""}
                  onChange={(e) => adjust(+e.target.value)}
                />
              </label>
              <label className="row">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => agree(e.target.checked)}
                />
                Ich bin volljährig und stimme zu, dass Dateien vorübergehend
                privat bei Supabase liegen und mit Text und Link an Google
                Gemini gehen. Ergebnisse werden in Supabase gespeichert. Kosten
                sind möglich.
              </label>
              <button
                className="primary"
                disabled={!allowed || !selected.length}
                onClick={() => processJobs(selected)}
              >
                Auswahl analysieren ({selected.length})
              </button>
            </>
          ) : (
            <p>
              Den Auftrag selbst bei ChatGPT einfügen und Medien dort separat
              anhängen. Erst dadurch erhält ChatGPT diese Daten. Es gelten
              dessen Datenschutzregeln und Limits.
            </p>
          )}
        </fieldset>
        <p aria-live="polite">{progress}</p>
      </div>
      {inbox.slice(0, visible).map((url) => {
        const j = jobs[url] || {},
          task = prompt(url, j.text || "");
        function acceptAnswer(raw: string) {
          try {
            const answer = parseResult(raw, url);
            update(url, { answer, raw, error: "", selected: false });
            edit(url, preview(answer));
          } catch (e) {
            update(url, { error: (e as Error).message });
          }
        }
        const change = (v: Job) =>
          update(url, { ...v, answer: undefined, error: "", raw: "" });
        return (
          <div className="panel mb-3" key={url}>
            <div className="flex flex-wrap items-center gap-4">
              {api && (
                <input
                  type="checkbox"
                  aria-label={"Auswählen " + url}
                  disabled={!!running || !ready(j) || !!j.answer}
                  checked={!!j.selected}
                  onChange={(e) => update(url, { selected: e.target.checked })}
                />
              )}
              <a href={url} target="_blank" rel="noreferrer">
                {url.split("/")[4]}
                <ArrowUpRight />
              </a>
              <span className="stat">{status(url)}</span>
              <button disabled={!!running} onClick={() => edit(url)}>
                <NotebookPen /> Rezept ergänzen
              </button>
              <button
                disabled={!!running}
                aria-label="Beitrag entfernen"
                onClick={() => remove(url)}
              >
                <Trash2 />
              </button>
            </div>
            <details
              onToggle={(e) => {
                if (e.currentTarget.open) update(url, { opened: true });
              }}
            >
              <summary>Mit KI analysieren</summary>
              <fieldset disabled={!!running}>
                <label>
                  Beschreibung, Caption oder Transkript
                  <textarea
                    rows={4}
                    maxLength={15000}
                    value={j.text || ""}
                    onChange={(e) => change({ text: e.target.value })}
                  />
                </label>
                <label>
                  Videos und Screenshots · MP4, MOV, JPEG, PNG, WebP
                  <input
                    key={String(!!j.answer) + String(!!j.files?.length)}
                    type="file"
                    multiple
                    accept={types.join(",")}
                    onChange={(e) =>
                      change({ files: Array.from(e.target.files || []) })
                    }
                  />
                </label>
                {!!j.files?.length && (
                  <p>
                    {j.files.map((f) => f.name).join(", ")}{" "}
                    <button onClick={() => change({ files: [] })}>
                      Dateien entfernen
                    </button>
                  </p>
                )}
                {!ready(j) && !j.answer && (
                  <p>
                    Bitte Text oder Medien ergänzen. Ein Link allein genügt
                    nicht.
                  </p>
                )}
                {api ? (
                  <button
                    className="primary"
                    disabled={!allowed || !ready(j) || !!j.answer}
                    onClick={() => processJobs([url])}
                  >
                    {j.error ? "Erneut analysieren" : "Mit KI analysieren"}
                  </button>
                ) : (
                  <>
                    <button
                      className="primary"
                      disabled={!ready(j)}
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(task);
                          report("Auftrag kopiert.");
                        } catch {
                          update(url, {
                            error: "Bitte den Auftrag unten von Hand kopieren.",
                          });
                        }
                      }}
                    >
                      Analyseauftrag kopieren
                    </button>
                    {ready(j) && (
                      <details>
                        <summary>Auftrag anzeigen</summary>
                        <textarea readOnly value={task} />
                      </details>
                    )}
                    <a
                      href="https://chatgpt.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="my-3"
                    >
                      ChatGPT öffnen <ArrowUpRight />
                    </a>
                    <button
                      onClick={async () => {
                        try {
                          acceptAnswer(await navigator.clipboard.readText());
                        } catch {
                          update(url, {
                            error: "Bitte die Antwort von Hand einfügen.",
                          });
                        }
                      }}
                    >
                      Antwort aus Zwischenablage übernehmen
                    </button>
                    <label>
                      JSON-Ergebnis von ChatGPT
                      <textarea
                        rows={4}
                        value={j.raw || ""}
                        maxLength={100000}
                        onChange={(e) =>
                          update(url, { raw: e.target.value, error: "" })
                        }
                      />
                    </label>
                    <button
                      disabled={!j.raw?.trim()}
                      onClick={() => acceptAnswer(j.raw || "")}
                    >
                      JSON prüfen und übernehmen
                    </button>
                  </>
                )}
                {j.error && <p role="alert">{j.error}</p>}
              </fieldset>
            </details>
            {j.answer && (
              <button
                className="primary"
                disabled={!!running}
                onClick={() => edit(url, preview(j.answer!))}
              >
                Rezeptvorschau · {j.answer.title}
              </button>
            )}
          </div>
        );
      })}
      {visible < inbox.length && (
        <button onClick={() => more(visible + 25)}>
          Weitere Beiträge anzeigen
        </button>
      )}
    </section>
  );
}
