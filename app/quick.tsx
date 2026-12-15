"use client";
import { useEffect, useRef, useState } from "react";
import { shortcutPrefix, shortcutPrompt } from "./shortcut";
import Cropper, { type Area } from "react-easy-crop";
import {
  ImagePlus,
  ClipboardPaste,
  Link2,
  Film,
  ArrowUpRight,
} from "lucide-react";
import { instagram, type Recipe } from "./model";
import { localRecipe, sharedLink, mergeCaptions } from "./extract";
import { hasText, parseResult, preview, prompt } from "./analysis";
import { scanVideo } from "./frames";
import { readScreenshot, withOCR } from "./ocr";

function snapshot(source: HTMLVideoElement | HTMLImageElement, area?: Area) {
  const video = source instanceof HTMLVideoElement;
  const { x, y, width, height } = area ?? {
    x: 0,
    y: 0,
    width: video ? source.videoWidth : source.naturalWidth,
    height: video ? source.videoHeight : source.naturalHeight,
  };
  if (!width || !height) throw Error();
  const scale = Math.min(1, (area ? 1000 : 2400) / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas
    .getContext("2d")!
    .drawImage(source, x, y, width, height, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", area ? 0.78 : 0.94);
}
async function loadImage(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}
export default function Quick({
  initial,
  open,
  bookmark,
}: {
  initial: { url: string; text: string; error: string };
  open: (r: Recipe) => void;
  bookmark: (url: string) => Promise<void>;
}) {
  const [text, setText] = useState(initial.text),
    [url, setUrl] = useState(initial.url),
    [showLink, link] = useState(!!initial.url);
  const [picture, image] = useState(""),
    [clip, video] = useState(""),
    [include, setInclude] = useState(false);
  const [crop, move] = useState({ x: 0, y: 0 }),
    [zoom, scale] = useState(1),
    [area, select] = useState<Area>();
  const [busy, progress] = useState(""),
    [error, warn] = useState(initial.error),
    [message, tell] = useState("");
  const [manual, showManual] = useState(false),
    [raw, response] = useState("");
  const player = useRef<HTMLVideoElement>(null),
    caption = useRef<HTMLTextAreaElement>(null),
    controller = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      controller.current?.abort();
    },
    [],
  );
  useEffect(
    () => () => {
      if (clip) URL.revokeObjectURL(clip);
    },
    [clip],
  );
  const source = url.trim() ? sharedLink(url) : "";
  const task = prompt(source, text);
  const selectedVideo = useRef<File | null>(null);
  async function automatic(files: File[]) {
    const clips = files.filter(
      (f) => f.type.startsWith("video/") || /\.(mp4|mov)$/i.test(f.name),
    );
    const photos = files.filter((f) => !clips.includes(f));
    if (!files.length) return;
    if (
      clips.length > 1 ||
      photos.length > 4 ||
      photos.some((f) => f.size > 20000000)
    )
      return warn(
        "Bitte ein Video und bis zu vier Screenshots mit je höchstens 20 MB auswählen.",
      );
    if (url.trim() && !source)
      return warn("Bitte zuerst den Instagram-Link prüfen.");
    const abort = new AbortController();
    controller.current = abort;
    const { signal } = abort;
    warn("");
    tell("");
    progress("Texterkennung starten …");
    const screenshots = [text],
      frames: string[] = [],
      problems: string[] = [];
    let label = "",
      cover = "",
      bestScore = Infinity;
    const clipFile = clips[0];
    if (clipFile && selectedVideo.current !== clipFile) {
      selectedVideo.current = clipFile;
      video(URL.createObjectURL(clipFile));
    }
    player.current?.pause();
    try {
      const combined = await withOCR(
        async (read) => {
          for (const [i, file] of photos.entries()) {
            label = "Screenshot " + (i + 1) + " von " + photos.length;
            const src = URL.createObjectURL(file);
            try {
              const data = snapshot(await loadImage(src));
              image(data);
              setInclude(false);
              select(undefined);
              move({ x: 0, y: 0 });
              scale(1);
              screenshots.push(await read(data));
            } catch {
              signal.throwIfAborted();
              problems.push("Screenshot " + (i + 1) + " nicht lesbar.");
            } finally {
              URL.revokeObjectURL(src);
            }
          }
          if (clipFile) {
            try {
              await scanVideo(clipFile, signal, async (data, index, count) => {
                label = "Videobild " + index + " von " + count;
                progress(label);
                const caption = await read(data);
                frames.push(caption);
                const score =
                  caption.length + Math.abs(index / count - 0.8) * 10;
                if (score < bestScore) {
                  cover = data;
                  bestScore = score;
                }
              });
            } catch {
              signal.throwIfAborted();
              problems.push("Video nur teilweise oder gar nicht lesbar.");
            }
          }
          return mergeCaptions(screenshots.join("\n"), frames);
        },
        (v) => {
          if (!signal.aborted) progress(label + " · " + v);
        },
        signal,
      );
      if (signal.aborted) return;
      setText(combined);
      const r = localRecipe(combined, source || sharedLink(combined));
      if (!r.ingredients.length && !r.steps.length)
        return warn(
          [
            ...problems,
            "Keine Mengen oder Schritte erkannt. Bitte einen Screenshot der Rezeptbeschreibung ergänzen.",
          ].join(" "),
        );
      r.notes = [...problems, r.notes].join("\n").slice(0, 3000);
      if (include && picture && area)
        r.image = snapshot(await loadImage(picture), area);
      else if (cover) {
        const img = await loadImage(cover);
        r.image = snapshot(img, {
          x: 0,
          y: 0,
          width: img.width,
          height: img.height,
        });
      }
      if (!signal.aborted) open(r);
    } catch {
      if (!signal.aborted)
        warn(
          "Erkennung nicht abgeschlossen. Bitte mit einem einzelnen Screenshot versuchen.",
        );
    } finally {
      if (!signal.aborted) progress("");
    }
  }
  async function recognize(src: string) {
    image(src);
    setInclude(false);
    select(undefined);
    move({ x: 0, y: 0 });
    scale(1);
    warn("");
    tell("");
    progress("Deutsche Texterkennung wird geladen …");
    const abort = new AbortController();
    controller.current = abort;
    try {
      const result = await readScreenshot(
        src,
        (v) => {
          if (!abort.signal.aborted) progress(v);
        },
        abort.signal,
      );
      if (abort.signal.aborted) return;
      if (!hasText(result)) throw Error();
      setText((old) => [old, result].filter(Boolean).join("\n"));
      tell("Text erkannt. Bitte unten prüfen.");
    } catch {
      if (!abort.signal.aborted)
        warn(
          "Kein Text erkannt. Hellen, scharfen Ausschnitt wählen oder Text einfügen.",
        );
    } finally {
      if (!abort.signal.aborted) progress("");
    }
  }
  async function screenshot(file: File) {
    warn("");
    const src = URL.createObjectURL(file);
    try {
      if (file.size > 20000000) throw Error();
      const img = await loadImage(src);
      await recognize(snapshot(img));
    } catch {
      warn("Bild nicht lesbar. Bitte JPEG, PNG oder WebP bis 20 MB auswählen.");
    } finally {
      URL.revokeObjectURL(src);
    }
  }
  async function prepare(answer?: string) {
    warn("");
    if (url.trim() && !source)
      return warn("Bitte den vollständigen Instagram-Beitragslink prüfen.");
    try {
      const recipe = answer
        ? preview(parseResult(answer, source))
        : localRecipe(text, source || sharedLink(text));
      if (!answer && !recipe.ingredients.length && !recipe.steps.length)
        return warn(
          "Keine Zutaten oder Schritte gefunden. Ergänze z. B. „200 g Mehl“ oder nutze ChatGPT.",
        );
      if (include && picture) {
        if (!area)
          return warn("Bitte warten, bis der Bildausschnitt geladen ist.");
        recipe.image = snapshot(await loadImage(picture), area);
      }
      open(recipe);
    } catch (e) {
      warn(
        e instanceof Error && e.message.startsWith("Ungültiges")
          ? e.message
          : "Übernahme fehlgeschlagen. Bitte Bild und Eingabe prüfen.",
      );
    }
  }
  async function paste(answer = false) {
    warn("");
    tell("");
    try {
      const value = (await navigator.clipboard.readText()).trim();
      if (!value) throw Error();
      if (answer || value.includes('"ingredients"')) {
        response(value);
        showManual(true);
        await prepare(value);
        return;
      }
      const found = sharedLink(value);
      if (found) {
        setUrl(found);
        link(true);
        if (!hasText(value)) return;
      }
      if (hasText(value)) {
        setText(value);
        caption.current?.focus();
      } else if (!found) warn("Kein Rezepttext oder Beitragslink gefunden.");
    } catch {
      warn(
        "Zwischenablage nicht lesbar. Bitte das Textfeld gedrückt halten und „Einfügen“ wählen.",
      );
      if (!answer) caption.current?.focus();
    }
  }
  return (
    <div className="quick">
      <h2>Rezept importieren</h2>
      <p>
        Text und Bilder werden auf diesem Gerät ausgewertet. Ein Link ist
        optional.
      </p>
      <fieldset disabled={!!busy}>
        <label className="auto-import">
          <Film /> Video &amp; Screenshots erkennen
          <input
            type="file"
            className="sr-only"
            multiple
            accept="image/*,video/mp4,video/quicktime,.mov"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = "";
              void automatic(files);
            }}
          />
        </label>
        <p>
          Wähle ein Reel und bis zu vier Screenshots zusammen aus. ReelChef
          prüft eingeblendeten Text und schlägt ein Bild aus dem Video vor. Ton
          wird nicht ausgewertet.
        </p>
        <div className="quick-actions">
          <label>
            <ImagePlus />
            Screenshot
            <input
              className="sr-only"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void screenshot(f);
              }}
            />
          </label>
          <button onClick={() => paste()}>
            <ClipboardPaste />
            Zwischenablage
          </button>
          <button onClick={() => link(!showLink)} aria-expanded={showLink}>
            <Link2 />
            Instagram-Link
          </button>
          <label>
            <Film />
            Video
            <input
              className="sr-only"
              type="file"
              accept="video/mp4,video/quicktime,.mov"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) {
                  selectedVideo.current = f;
                  video(URL.createObjectURL(f));
                  warn("");
                }
              }}
            />
          </label>
        </div>
        {showLink && (
          <>
            <label>
              Link zum Beitrag
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://www.instagram.com/reel/…"
              />
            </label>
            <button
              disabled={!source}
              onClick={async () => {
                try {
                  await bookmark(instagram(source));
                } catch {
                  warn("Link konnte nicht gespeichert werden.");
                }
              }}
            >
              Für später vormerken
            </button>
            <p>
              Der Link öffnet das Original. Zum Erkennen bitte Text oder Medien
              ergänzen.
            </p>
          </>
        )}
        {clip && (
          <>
            <button
              className="primary"
              onClick={() => {
                if (selectedVideo.current)
                  void automatic([selectedVideo.current]);
              }}
            >
              Video automatisch auslesen
            </button>
            <video
              ref={player}
              src={clip}
              playsInline
              controls
              preload="metadata"
              onError={() =>
                warn(
                  "Dieses Videoformat lässt sich hier nicht abspielen. Bitte Screenshot nutzen.",
                )
              }
            />
            <p>
              Bei einer lesbaren Texttafel pausieren. Jedes übernommene Bild
              ergänzt den Text unten.
            </p>
            <button
              onClick={() => {
                try {
                  const v = player.current!;
                  v.pause();
                  if (v.readyState < 2) throw Error();
                  void recognize(snapshot(v));
                } catch {
                  warn("Bitte Video kurz abspielen und pausieren.");
                }
              }}
            >
              Standbild auslesen
            </button>
          </>
        )}
        {picture && (
          <>
            <label className="row">
              <input
                type="checkbox"
                checked={include}
                onChange={(e) => setInclude(e.target.checked)}
              />
              Als Rezeptbild übernehmen
            </label>
            {include && (
              <>
                <p>
                  Bild verschieben und zoomen. Nur der sichtbare Ausschnitt wird
                  mit dem Rezept gespeichert.
                </p>
                <div className="crop-box">
                  <Cropper
                    image={picture}
                    crop={crop}
                    zoom={zoom}
                    aspect={4 / 3}
                    onCropChange={move}
                    onZoomChange={scale}
                    onCropComplete={(_, pixels) => select(pixels)}
                  />
                </div>
                <label>
                  Zoom
                  <input
                    type="range"
                    min="1"
                    max="3"
                    step="0.05"
                    value={zoom}
                    onChange={(e) => scale(+e.target.value)}
                  />
                </label>
              </>
            )}
          </>
        )}
        <label>
          Rezepttext
          <textarea
            ref={caption}
            rows={5}
            value={text}
            placeholder={"Titel, Zutaten und Zubereitung einfügen …"}
            onChange={(e) => {
              setText(e.target.value);
              warn("");
              tell("");
            }}
          />
        </label>
        <button
          className="primary w-full justify-center"
          disabled={!hasText(text)}
          onClick={() =>
            prepare(text.includes('"ingredients"') ? text : undefined)
          }
        >
          Rezept prüfen
        </button>
        <details
          open={manual}
          onToggle={(e) => showManual(e.currentTarget.open)}
        >
          <summary>Mit ChatGPT ergänzen</summary>
          <p>
            Nur freigegebene Inhalte teilen. ChatGPT erhält Text und Link erst
            beim Einfügen. Dateien bei Bedarf dort selbst anhängen. Es gelten
            die Datenschutzregeln und Limits deines Kontos.
          </p>
          <button
            disabled={!hasText(text) && !picture && !clip}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(task);
                tell(
                  "Auftrag kopiert. In ChatGPT einfügen und die Antwort kopieren.",
                );
              } catch {
                warn("Bitte den Auftrag von Hand kopieren.");
              }
            }}
          >
            Auftrag kopieren
          </button>
          <a
            href="https://chatgpt.com/"
            target="_blank"
            rel="noopener noreferrer"
          >
            ChatGPT öffnen <ArrowUpRight />
          </a>
          <details>
            <summary>Auftrag anzeigen</summary>
            <textarea readOnly value={task} />
          </details>
          <button className="primary" onClick={() => paste(true)}>
            Antwort aus Zwischenablage übernehmen
          </button>
          <label>
            Oder Antwort einfügen
            <textarea
              rows={3}
              value={raw}
              onChange={(e) => response(e.target.value)}
            />
          </label>
          <button disabled={!raw.trim()} onClick={() => prepare(raw)}>
            Antwort prüfen
          </button>
        </details>
        <details>
          <summary>iPhone-Aktionstaste einrichten</summary>
          <p>
            Erstelle in „Kurzbefehle“ den Kurzbefehl „ReelChef Rezept“. Füge
            diese Aktionen der Reihe nach hinzu.
          </p>
          <ol className="list-decimal pl-5 space-y-3">
            <li>„Bildschirmfoto aufnehmen“</li>
            <li>„Text aus Bild extrahieren“ mit dem Bildschirmfoto</li>
            <li>„URL codieren“ mit dem erkannten Text</li>
            <li>
              „URL“ mit dem folgenden Anfang. Setze direkt hinter das
              Gleichheitszeichen die Variable mit dem codierten Text.
            </li>
          </ol>
          <input
            aria-label="Adresse für die Aktionstaste"
            readOnly
            value={location.origin + "/" + shortcutPrefix}
            onFocus={(e) => e.target.select()}
          />
          <p>5. „URLs öffnen“ mit der URL aus Schritt 4.</p>
          <p>
            Unter Einstellungen → Aktionstaste → Kurzbefehl „ReelChef Rezept“
            auswählen. Öffne den Rezeptkommentar und halte die Aktionstaste
            gedrückt.
          </p>
          <p>
            Nur sichtbarer Text wird übergeben. Blende private Nachrichten aus.
            Die Adresse kann kurz im Browserverlauf erscheinen. Prüfe vor dem
            Speichern das Konto und alle Angaben.
          </p>
          <details>
            <summary>Optional mit Apple Intelligence</summary>
            <p>
              Füge nach Schritt 2 „Modell verwenden“ ein. Wähle das Modell auf
              dem Gerät. Füge den folgenden Auftrag ein und hänge die Variable
              mit dem erkannten Text an. Codiere in Schritt 3 die Modellantwort.
            </p>
            <textarea
              aria-label="Auftrag für Apple Intelligence"
              readOnly
              rows={5}
              value={shortcutPrompt}
              onFocus={(e) => e.target.select()}
            />
          </details>
        </details>
        <details>
          <summary>Vom iPhone teilen</summary>
          <p>
            In Apple „Kurzbefehle“ einen Kurzbefehl „ReelChef“ erstellen. In den
            Details „Im Share-Sheet anzeigen“ einschalten und URLs als Eingabe
            zulassen.
          </p>
          <p>
            Aktion „URL codieren“ mit der Kurzbefehleingabe hinzufügen. Dann
            Aktion „URL“ mit dem folgenden Anfang erstellen und direkt dahinter
            die Variable der codierten URL einsetzen.
          </p>
          <input
            aria-label="Kurzbefehl-Adresse"
            readOnly
            value={location.origin + "/#import="}
            onFocus={(e) => e.target.select()}
          />
          <p>
            Als letzte Aktion „URLs öffnen“ wählen. In Instagram über Teilen →
            Mehr → ReelChef den Link übergeben und hier bestätigen. Für Bilder
            den Screenshot oben auswählen.
          </p>
        </details>
      </fieldset>
      {busy && (
        <div className="ocr-busy">
          {busy}
          <button
            onClick={() => {
              controller.current?.abort();
              progress("");
            }}
          >
            Abbrechen
          </button>
        </div>
      )}
      <div aria-live="polite">{message}</div>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
