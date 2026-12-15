"use client";
import dynamic from "next/dynamic";
import { shortcutImport, shortcutPrefix } from "./shortcut";
import { sharedLink } from "./extract";
import Queue from "./queue";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  ChefHat,
  House,
  BookOpen,
  Heart,
  CalendarDays,
  ShoppingBasket,
  Download,
  Sun,
  Moon,
  Plus,
  Search,
  Clock3,
  UsersRound,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  X,
  Trash2,
  Pencil,
  Link2,
  Leaf,
  ArrowUpRight,
  Check,
  Minus,
  Cloud,
} from "lucide-react";
import {
  empty,
  groceries,
  ingredients,
  instagram,
  postId,
  links,
  imported,
  schema,
  categories,
  categoryName,
  savedCategories,
  matchCategory,
  diets,
  fmt,
  type State,
  type Recipe,
} from "./model";
import { authMessage } from "./auth";
import {
  configError,
  checkConnection,
  db,
  read,
  write,
  compress,
  forget,
} from "./storage";
const Quick = dynamic(() => import("./quick"), { ssr: false });
const pages = [
  "Übersicht",
  "Rezepte",
  "Favoriten",
  "Wochenplan",
  "Einkaufsliste",
  "Importe",
];
const icons = [House, BookOpen, Heart, CalendarDays, ShoppingBasket, Download];
const color = "reelchef-theme";
function Modal({
  children,
  close,
}: {
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <section>
        <button className="circle close" aria-label="Schließen" onClick={close}>
          <X />
        </button>
        {children}
      </section>
    </dialog>
  );
}
function choices(items: string[]) {
  return items.map((x) => <option key={x}>{x}</option>);
}
function categoryKey(uid: string) {
  return "reelchef-categories-" + (uid || "demo");
}
function loadCategories(uid: string): string[] {
  try {
    return savedCategories.parse(
      JSON.parse(localStorage.getItem(categoryKey(uid)) || "[]"),
    );
  } catch {
    return [];
  }
}
type CategoryProps = {
  names: string[];
  createCategory: (name: string) => void;
};
function CategoryCreator({ names, createCategory }: CategoryProps) {
  const [expanded, expand] = useState(false);
  const [value, input] = useState("");
  const [error, warn] = useState("");
  function add() {
    const parsed = categoryName.safeParse(value);
    if (!parsed.success)
      return warn("Bitte einen Namen mit 1 bis 40 Zeichen eingeben.");
    const duplicate = matchCategory(names, parsed.data);
    if (duplicate)
      return warn("Die Kategorie „" + duplicate + "“ gibt es bereits.");
    try {
      createCategory(parsed.data);
      input("");
      expand(false);
      warn("");
    } catch {
      warn(
        "Kategorie konnte nicht gespeichert werden. Bitte Browserspeicher prüfen.",
      );
    }
  }
  return (
    <div className="my-3 min-w-0">
      {!expanded ? (
        <button type="button" className="min-h-11" onClick={() => expand(true)}>
          <Plus />
          Neue Kategorie
        </button>
      ) : (
        <div className="panel">
          <label>
            Kategoriename
            <input
              autoFocus
              maxLength={40}
              placeholder="z. B. Meal Prep"
              value={value}
              onChange={(e) => {
                input(e.target.value);
                warn("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  add();
                }
              }}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <div className="mt-3 flex flex-wrap gap-4">
            <button type="button" className="primary" onClick={add}>
              Kategorie erstellen
            </button>
            <button
              type="button"
              onClick={() => {
                expand(false);
                input("");
                warn("");
              }}
            >
              Abbrechen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
function Editor({
  names,
  createCategory,
  draft,
  recipe,
  url,
  save,
}: {
  draft?: boolean;
  recipe?: Recipe;
  url: string;
  save: (r: Recipe) => Promise<void>;
} & CategoryProps) {
  const [chosen, selectCategory] = useState(recipe?.category ?? categories[1]);
  const [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      const f = new FormData(e.currentTarget),
        v = (k: string) => String(f.get(k) || "").trim(),
        file = f.get("file") as File;
      const r = schema.parse({
        id: recipe?.id ?? crypto.randomUUID(),
        title: v("title"),
        description: v("description"),
        notes: v("notes"),
        minutes: +v("minutes"),
        serves: +v("serves"),
        category: v("category"),
        diet: v("diet"),
        url: v("url") ? instagram(v("url")) : "",
        nutrition: v("nutrition"),
        image: file.size
          ? await compress(file)
          : f.get("remove")
            ? ""
            : recipe?.image || "",
        ingredients: ingredients(v("ingredients")),
        steps: v("steps").split(/\n+/),
      });
      await save(r);
    } catch (e) {
      setError(
        e instanceof Error && e.name === "Error"
          ? e.message
          : "Bitte Eingaben und Bildformat prüfen.",
      );
    }
  }
  return (
    <form onSubmit={submit}>
      <h2>
        {draft
          ? "Rezeptvorschau"
          : recipe
            ? "Rezept bearbeiten"
            : "Neues Rezept"}
      </h2>
      <label>
        Gericht
        <input
          required
          name="title"
          maxLength={120}
          defaultValue={recipe?.title}
        />
      </label>
      <label>
        Kurzbeschreibung
        <textarea
          name="description"
          maxLength={800}
          defaultValue={recipe?.description}
        />
      </label>
      <label>
        Zeiten und Hinweise
        <textarea
          name="notes"
          rows={3}
          maxLength={3000}
          defaultValue={recipe?.notes}
        />
      </label>
      {draft && (
        <p>
          Bitte Schätzungen prüfen, fehlende Zeiten, Portionen und Mengen (?)
          vor dem Speichern ergänzen. Ein Strich steht für keine Einheit.
        </p>
      )}
      <label>
        Rezeptbild
        <input
          type="file"
          accept="image/jpeg,image/webp,image/png"
          name="file"
        />
      </label>
      {draft && recipe?.image && (
        <img
          className="rounded-xl max-h-52"
          src={recipe.image}
          alt="Rezeptbild-Vorschau"
        />
      )}
      {recipe?.image && (
        <label>
          <input type="checkbox" name="remove" /> Bild entfernen
        </label>
      )}
      <div className="grid grid-cols-2 gap-3">
        <label>
          Minuten
          <input
            name="minutes"
            type="number"
            min="1"
            required
            defaultValue={recipe?.minutes || ""}
          />
        </label>
        <label>
          Portionen
          <input
            name="serves"
            type="number"
            min="1"
            max="100"
            required
            defaultValue={recipe ? recipe.serves || "" : 2}
          />
        </label>
        <label>
          Kategorie
          <select
            name="category"
            value={chosen}
            onChange={(e) => selectCategory(e.target.value)}
          >
            {choices(names)}
          </select>
        </label>
        <label>
          Ernährungsform
          <select name="diet" defaultValue={recipe?.diet}>
            {choices(diets)}
          </select>
        </label>
      </div>
      <CategoryCreator
        names={names}
        createCategory={(name) => {
          createCategory(name);
          selectCategory(name);
        }}
      />
      <label>
        Zutaten · eine pro Zeile
        <textarea
          name="ingredients"
          required
          rows={5}
          defaultValue={recipe?.ingredients
            .map((i) => [i.amount || "?", i.unit || "-", i.name].join(" "))
            .join("\n")}
          placeholder={"200 g Mehl\n2 Stück Eier\n0,5 TL Salz"}
        />
      </label>
      <label>
        Zubereitung · ein Schritt pro Zeile
        <textarea
          required
          rows={4}
          name="steps"
          defaultValue={recipe?.steps.join("\n")}
        />
      </label>
      <label>
        Nährwerte pro Portion
        <input
          name="nutrition"
          maxLength={250}
          defaultValue={recipe?.nutrition}
          placeholder="z. B. 420 kcal, 22 g Eiweiß"
        />
      </label>
      <label>
        Instagram-Link
        <input type="url" name="url" defaultValue={recipe?.url || url} />
      </label>
      <p role="alert">{error}</p>
      <button className="primary">
        <Check />
        Rezept speichern
      </button>
    </form>
  );
}
function dates(offset: number) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + offset * 7);
  return Array.from({ length: 7 }, () => {
    const key = [
        d.getFullYear(),
        String(d.getMonth() + 1).padStart(2, "0"),
        String(d.getDate()).padStart(2, "0"),
      ].join("-"),
      label = d.toLocaleDateString("de-DE", {
        weekday: "long",
        day: "2-digit",
        month: "2-digit",
      });
    d.setDate(d.getDate() + 1);
    return { key, label };
  });
}
export default function Home() {
  const [s, set] = useState<State>(empty),
    [uid, user] = useState(""),
    [email, mail] = useState(""),
    [loginInfo, setLoginInfo] = useState(""),
    [busy, lock] = useState(true),
    [msg, note] = useState(""),
    [dark, theme] = useState(false);
  const [page, go] = useState(0),
    [modal, show] = useState(""),
    [active, id] = useState(""),
    [url, source] = useState(""),
    [count, portions] = useState(2);
  const [q, query] = useState(""),
    [sortOrder, setSortOrder] = useState("default"),
    [cat, category] = useState(""),
    [diet, dietary] = useState(""),
    [time, duration] = useState(""),
    [filters, toggle] = useState(false),
    [slide, move] = useState(0),
    [week, shift] = useState(0);
  const [custom, setCustom] = useState<string[]>([]);
  const [quickInput, setQuickInput] = useState({
    url: "",
    text: "",
    error: "",
  });
  function previewQuick(r: Recipe) {
    setDraft(r);
    id("");
    source(r.url);
    show("quickPreview");
  }
  const [draft, setDraft] = useState<Recipe>();
  const currentAccount = useRef("");
  const [marked, mark] = useState<number[]>([]);
  useEffect(() => {
    queueMicrotask(() =>
      theme(
        (localStorage.getItem(color) ??
          (matchMedia("(prefers-color-scheme: dark)").matches
            ? "dark"
            : "light")) === "dark",
      ),
    );
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      navigator.serviceWorker
        .register("/sw.js")
        .catch(() => note("Offline-Hinweis nicht verfügbar."));
    let seq = 0,
      last: string | undefined;
    async function start(u = "", address = "") {
      if (u === last) return;
      last = u;
      currentAccount.current = u;
      const n = ++seq;
      lock(true);
      setDraft(undefined);
      setQuickInput({ url: "", text: "", error: "" });
      setCustom(loadCategories(u));
      category("");
      forget();
      set(empty);
      show("");
      user(u);
      mail(address);
      go(0);
      query("");
      note("");
      try {
        const data = await read(u);
        if (seq === n) set(data);
      } catch {
        note("Laden fehlgeschlagen. Verbindung prüfen und neu laden.");
      } finally {
        if (seq === n) lock(false);
      }
    }
    if (!db) void start();
    const sub = db?.auth.onAuthStateChange((event, session) => {
      if (["INITIAL_SESSION", "SIGNED_OUT", "SIGNED_IN"].includes(event))
        setTimeout(() => {
          if (seq >= 0) void start(session?.user.id, session?.user.email);
        }, 0);
    });
    return () => {
      seq = -1;
      sub?.data.subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    if (busy || modal) return;
    function receive() {
      const hash = location.hash;
      if (hash.startsWith(shortcutPrefix)) {
        history.replaceState(
          history.state,
          "",
          location.pathname + location.search,
        );
        const result = shortcutImport(hash);
        setQuickInput({
          url: result.url,
          text: result.text,
          error: result.error,
        });
        if ("draft" in result && result.draft) previewQuick(result.draft);
        else show("quick");
        return;
      }
      const query = new URLSearchParams(location.search);
      if (
        !hash.startsWith("#import=") &&
        !query.has("shared") &&
        !query.has("text")
      )
        return;
      const value = hash.startsWith("#import=")
        ? new URLSearchParams(hash.slice(1)).get("import") || ""
        : query.get("shared") || query.get("text") || "";
      history.replaceState(history.state, "", location.pathname);
      setQuickInput({ url: sharedLink(value), text: "", error: "" });
      show("quick");
    }
    queueMicrotask(receive);
    window.addEventListener("hashchange", receive);
    return () => window.removeEventListener("hashchange", receive);
  }, [busy, modal]);
  useEffect(() => {
    if (msg) {
      const t = setTimeout(() => note(""), 5500);
      return () => clearTimeout(t);
    }
  }, [msg]);
  useEffect(() => {
    if (!uid || busy || modal) return;
    let cancelled = false;
    async function refresh() {
      if (document.visibilityState !== "visible") return;
      try {
        const data = await read(uid);
        if (!cancelled && data.version > s.version) set(data);
      } catch {
        if (!cancelled) note("Synchronisieren fehlgeschlagen.");
      }
    }
    document.addEventListener("visibilitychange", refresh);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [uid, busy, modal, s.version]);
  async function save(patch: Partial<State>, success = "") {
    if (busy || currentAccount.current !== uid) return false;
    lock(true);
    try {
      const next = { ...s, ...patch };
      next.version = await write(next, uid);
      if (currentAccount.current !== uid) return false;
      set(next);
      note(success);
      return true;
    } catch (e) {
      note(
        uid && e instanceof Error
          ? e.message
          : "Lokaler Speicher voll oder blockiert. Bitte Bilder verkleinern.",
      );
      return false;
    } finally {
      lock(false);
    }
  }
  const { recipes, favorites, shopping, checked, plan, inbox } = s;
  const names = [
    ...new Set([...categories, ...custom, ...recipes.map((r) => r.category)]),
  ];
  function createCategory(name: string) {
    const next = [...new Set([...loadCategories(uid), ...custom, name])];
    localStorage.setItem(categoryKey(uid), JSON.stringify(next));
    setCustom(next);
    note("Kategorie „" + name + "“ erstellt");
  }
  const selected = recipes.find((r) => r.id === active);
  function navigate(i: number) {
    go(i);
    query("");
    category("");
    dietary("");
    duration("");
    toggle(false);
    show("");
    window.scrollTo(0, 0);
  }
  function open(r: Recipe) {
    id(r.id);
    portions(r.serves);
    mark([]);
    show("detail");
  }

  function edit(link = "", proposal?: Recipe) {
    setDraft(proposal);
    id("");
    source(link);
    show("edit");
  }
  function heart(r: Recipe) {
    const on = favorites.includes(r.id);
    return (
      <button
        className={"circle heart " + (on ? "liked" : "")}
        aria-label={on ? "Aus Favoriten entfernen" : "Als Favorit speichern"}
        aria-pressed={on}
        onClick={() =>
          save({
            favorites: on
              ? favorites.filter((x) => x !== r.id)
              : [...favorites, r.id],
          })
        }
      >
        <Heart fill={on ? "currentColor" : "none"} />
      </button>
    );
  }
  function meta(r: Recipe) {
    return (
      <div className="meta">
        <Clock3 />
        {r.minutes} Min.<span>·</span>
        <UsersRound />
        {r.serves} Portion{r.serves === 1 ? "" : "en"}
      </div>
    );
  }
  function picture(r: Recipe) {
    return r.image ? (
      <img src={r.image} alt={r.title} />
    ) : (
      <div className="placeholder">
        <ChefHat />
        Kein Bild
      </div>
    );
  }
  function cards(rows: Recipe[]) {
    return rows.length ? (
      <div className="cards">
        {rows.map((r) => (
          <article key={r.id}>
            <button className="card" onClick={() => open(r)}>
              {picture(r)}
              <div className="caption">
                <small>{r.category}</small>
                <h3>{r.title}</h3>
                {meta(r)}
              </div>
            </button>
            {heart(r)}
          </article>
        ))}
      </div>
    ) : (
      <p className="panel">
        Keine passenden Rezepte.{" "}
        {page === 2 ? "Tippe auf ein Herz, um ein Rezept zu speichern." : ""}
      </p>
    );
  }
  function recipeList(rows: Recipe[]) {
    if (sortOrder === "default" || !rows.length) return cards(rows);
    const groups = new Map<string, Recipe[]>();
    for (const recipe of rows) {
      const group = groups.get(recipe.category) ?? [];
      group.push(recipe);
      groups.set(recipe.category, group);
    }
    const names = [...groups.keys()].sort((a, b) => a.localeCompare(b, "de"));
    if (sortOrder === "desc") names.reverse();
    return names.map((name) => (
      <section key={name} className="mb-8">
        <h2 className="mb-4">{name}</h2>
        {cards(
          groups
            .get(name)!
            .sort((a, b) => a.title.localeCompare(b.title, "de")),
        )}
      </section>
    ));
  }
  const results = recipes.filter(
    (r) =>
      (page !== 2 || favorites.includes(r.id)) &&
      (!cat || cat === r.category) &&
      (!diet || diet === r.diet) &&
      (!time || r.minutes <= +time) &&
      [r.title, ...r.ingredients.map((i) => i.name)]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const heroes =
    recipes.length >= 4 ? [recipes[3], recipes[0], recipes[1]] : recipes;
  const hero = heroes[slide % heroes.length];
  const days = dates(week);
  function shop(key: string, n: number) {
    const next = { ...shopping };
    if (n) next[key] = n;
    else delete next[key];
    return save(
      { shopping: next, checked: [] },
      n ? "Einkaufsliste aktualisiert" : "Rezept entfernt",
    );
  }
  async function remove(r: Recipe) {
    if (!confirm("Rezept auch aus Wochenplan und Einkaufsliste löschen?"))
      return;
    const next = { ...shopping };
    delete next[r.id];
    if (
      await save({
        recipes: recipes.filter((x) => x.id !== r.id),
        favorites: favorites.filter((x) => x !== r.id),
        shopping: next,
        checked: [],
        plan: Object.fromEntries(
          Object.entries(plan).filter(([, v]) => v !== r.id),
        ),
      })
    )
      show("");
  }
  async function addLinks(items: string[]) {
    const known = new Set([...inbox, ...recipes.map((r) => r.url)].map(postId));
    const next = [
      ...items.filter((x) => {
        if (known.has(postId(x))) return false;
        known.add(postId(x));
        return true;
      }),
      ...inbox,
    ];
    if (next.length > 5000) throw Error("Maximal 5000 offene Beiträge.");
    return save(
      { inbox: next },
      Math.max(0, next.length - inbox.length) + " neue Beiträge",
    );
  }
  async function upload(file: File, posts: boolean) {
    try {
      if (file.size > 25000000) throw Error("Maximal 25 MB je Datei.");
      const data = JSON.parse(await file.text());
      if (posts) return await addLinks(links(data));
      const rows = imported.parse(data);
      const knownCategories = [...names];
      for (const r of rows) {
        const known = matchCategory(knownCategories, r.category);
        if (known) r.category = known;
        else knownCategories.push(r.category);
        r.id = crypto.randomUUID();
        if (r.image.startsWith("data:")) {
          const blob = await (await fetch(r.image)).blob();
          if (!r.image.startsWith("data:image/jpeg;base64,/9j/"))
            throw Error("Ungültiges Foto.");
          (await createImageBitmap(blob)).close();
        }
      }
      await save(
        { recipes: [...rows, ...recipes] },
        rows.length + " Rezepte importiert",
      );
    } catch (e) {
      note(
        e instanceof Error && e.name === "Error"
          ? e.message
          : "Ungültige JSON-Datei oder unvollständiges Rezept.",
      );
    }
  }
  function download() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(recipes, null, 2)], {
        type: "application/json",
      }),
    );
    a.download = "ReelChef.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function account() {
    return (
      <button
        className="account"
        aria-label="Konto"
        onClick={() => show("account")}
      >
        <b>{email ? email[0].toUpperCase() : "D"}</b>
        <span>
          {email || "Demo-Modus"}
          <small>{uid ? "Supabase" : "Lokal gespeichert"}</small>
        </span>
      </button>
    );
  }
  function themeButton() {
    return (
      <button
        className="theme"
        aria-label="Farbschema wechseln"
        onClick={() => {
          theme(!dark);
          localStorage.setItem(color, dark ? "light" : "dark");
        }}
      >
        {dark ? <Sun /> : <Moon />}
        <span>{dark ? "Heller Modus" : "Dunkler Modus"}</span>
      </button>
    );
  }
  function nav(i: number) {
    const Icon = icons[i];
    return (
      <button
        key={i}
        className={page === i ? "active" : ""}
        onClick={() => navigate(i)}
      >
        <Icon />
        {pages[i]}
        {i === 5 && !!inbox.length && <b>{inbox.length}</b>}
      </button>
    );
  }
  const brand = (
    <div className="brand">
      <ChefHat />
      ReelChef
    </div>
  );
  const alert = msg && (
    <div role="status" className="toast">
      {msg}
    </div>
  );
  return (
    <div className={"shell " + (dark ? "dark" : "")} aria-busy={busy}>
      <aside>
        {brand}
        <nav>{pages.map((_, i) => nav(i))}</nav>
        <footer>
          {themeButton()}
          {account()}
        </footer>
      </aside>
      <div className="mobile">
        {brand}
        <button aria-label="Importe" onClick={() => navigate(5)}>
          <Download />
        </button>
        {themeButton()}
        {account()}
      </div>
      <main>
        <header>
          <label className="search">
            <Search />
            <input
              aria-label="Rezepte oder Zutaten suchen"
              placeholder="Rezepte oder Zutaten …"
              type="search"
              value={q}
              onChange={(e) => {
                if (page !== 1 && page !== 2) navigate(1);
                query(e.target.value);
              }}
            />
          </label>
          <button
            className="primary"
            aria-label="Rezept hinzufügen"
            onClick={() => edit()}
          >
            <Plus />
            <span>Rezept hinzufügen</span>
          </button>
        </header>
        {page === 0 ? (
          <>
            <button
              className="primary quick-start"
              onClick={() => {
                setQuickInput({ url: "", text: "", error: "" });
                show("quick");
              }}
            >
              <Download />
              Rezept importieren
            </button>
            {hero && (
              <div className="hero">
                {picture(hero)}
                <div className="veil" />
                <div className="heroText">
                  <div className="eyebrow">
                    <Leaf />
                    Unsere Empfehlung
                  </div>
                  <h1>{hero.title}</h1>
                  {meta(hero)}
                  <button className="view" onClick={() => open(hero)}>
                    Rezept ansehen
                    <ArrowRight />
                  </button>
                </div>
                {heroes.length > 1 && (
                  <>
                    <div className="dots">
                      {heroes.map((r, i) => (
                        <button
                          key={r.id}
                          aria-label={"Empfehlung " + (i + 1)}
                          className={hero === r ? "current" : ""}
                          onClick={() => move(i)}
                        />
                      ))}
                    </div>
                    <div className="arrows">
                      {[-1, 1].map((n) => (
                        <button
                          key={n}
                          className="circle"
                          aria-label={n === 1 ? "Weiter" : "Zurück"}
                          onClick={() =>
                            move((slide + n + heroes.length) % heroes.length)
                          }
                        >
                          {n === 1 ? <ChevronRight /> : <ChevronLeft />}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
            <div className="heading">
              <h2>Zuletzt hinzugefügt</h2>
              <button onClick={() => navigate(1)}>
                Alle Rezepte
                <ArrowRight />
              </button>
            </div>
            {recipes.length ? (
              cards(recipes.slice(0, 3))
            ) : (
              <div className="panel">
                <h3>Deine Küche ist bereit</h3>
                <p>
                  Erstelle dein erstes Rezept oder importiere eine Sammlung.
                </p>
                <button onClick={() => navigate(5)}>
                  Zum Import <ArrowRight />
                </button>
              </div>
            )}
            <div className="heading">
              <h2>Deine Favoriten</h2>
              <button onClick={() => navigate(2)}>
                Alle anzeigen
                <ArrowRight />
              </button>
            </div>
            {cards(recipes.filter((r) => favorites.includes(r.id)).slice(0, 3))}
          </>
        ) : (
          <div className="heading">
            <h1>{pages[page]}</h1>
            {page <= 2 && (
              <button onClick={() => toggle(!filters)}>
                <SlidersHorizontal />
                Filter{cat || time || diet ? " aktiv" : ""}
              </button>
            )}
          </div>
        )}
        {(page === 1 || page === 2) && (
          <>
            {page === 1 && (
              <CategoryCreator
                names={names}
                createCategory={(name) => {
                  createCategory(name);
                  toggle(true);
                }}
              />
            )}
            {filters && (
              <div className="panel flex flex-wrap gap-3 mb-5">
                <select
                  aria-label="Kategorie"
                  value={cat}
                  onChange={(e) => category(e.target.value)}
                >
                  <option value="">Alle Kategorien</option>
                  {choices(names)}
                </select>
                <select
                  aria-label="Dauer"
                  value={time}
                  onChange={(e) => duration(e.target.value)}
                >
                  <option value="">Beliebige Dauer</option>
                  {[15, 20, 30, 45, 60].map((n) => (
                    <option value={n} key={n}>
                      Bis {n} Min.
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Ernährungsform"
                  value={diet}
                  onChange={(e) => dietary(e.target.value)}
                >
                  <option value="">Alle Ernährungsformen</option>
                  {choices(diets)}
                </select>
                <button onClick={() => navigate(page)}>Zurücksetzen</button>
              </div>
            )}
            <label className="row mb-5 flex flex-wrap items-center gap-3">
              Sortierung
              <select
                className="max-w-56!"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
              >
                <option value="default">Standard</option>
                <option value="asc">Kategorie A–Z</option>
                <option value="desc">Kategorie Z–A</option>
              </select>
            </label>
            {recipeList(results)}
          </>
        )}
        {page === 3 && (
          <div className="panel">
            <div className="flex items-center justify-between">
              <button aria-label="Vorige Woche" onClick={() => shift(week - 1)}>
                <ChevronLeft />
              </button>
              <button onClick={() => shift(0)}>
                {week === 0 ? "Diese Woche" : days[0].key + " – " + days[6].key}
              </button>
              <button
                aria-label="Nächste Woche"
                onClick={() => shift(week + 1)}
              >
                <ChevronRight />
              </button>
            </div>
            {days.map(({ key, label }) => (
              <label key={key} className="row">
                {label}
                <select
                  value={plan[key] || ""}
                  onChange={(e) => {
                    const next = { ...plan };
                    if (e.target.value) next[key] = e.target.value;
                    else delete next[key];
                    save({ plan: next });
                  }}
                >
                  <option value="">Gericht auswählen</option>
                  {recipes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <button
              className="primary mt-4"
              disabled={!days.some((d) => plan[d.key])}
              onClick={() => {
                const next: State["shopping"] = {};
                for (const d of days) {
                  const r = recipes.find((x) => x.id === plan[d.key]);
                  if (r) next[r.id] = (next[r.id] || 0) + r.serves;
                }
                if (
                  !Object.keys(shopping).length ||
                  confirm(
                    "Bestehende Einkaufsliste durch diese Woche ersetzen?",
                  )
                )
                  save(
                    { shopping: next, checked: [] },
                    "Einkaufsliste erstellt",
                  );
              }}
            >
              <ShoppingBasket />
              Einkaufsliste erstellen
            </button>
          </div>
        )}
        {page === 4 && (
          <div className="split">
            <div className="panel">
              <h3>Rezepte auswählen</h3>
              {recipes.length === 0 && <p>Noch keine Rezepte vorhanden.</p>}
              {recipes.map((r) => (
                <div key={r.id} className="row">
                  <label>
                    <input
                      type="checkbox"
                      checked={!!shopping[r.id]}
                      onChange={(e) =>
                        shop(r.id, e.target.checked ? r.serves : 0)
                      }
                    />
                    {r.title}
                  </label>
                  {shopping[r.id] && (
                    <select
                      aria-label={"Portionen " + r.title}
                      value={shopping[r.id]}
                      onChange={(e) => shop(r.id, +e.target.value)}
                    >
                      {Array.from(
                        { length: Math.max(100, shopping[r.id]) },
                        (_, i) => (
                          <option key={i} value={i + 1}>
                            {i + 1} Pers.
                          </option>
                        ),
                      )}
                    </select>
                  )}
                </div>
              ))}
            </div>
            <div className="panel">
              <h3>Zutaten</h3>
              {!Object.keys(shopping).length && (
                <p>Wähle Rezepte für deinen Einkauf aus.</p>
              )}
              {groceries(s).map(([k, i]) => (
                <label key={k} className="row">
                  <input
                    type="checkbox"
                    checked={checked.includes(k)}
                    onChange={(e) =>
                      save({
                        checked: e.target.checked
                          ? [...checked, k]
                          : checked.filter((x) => x !== k),
                      })
                    }
                  />
                  <span>
                    {fmt(i.amount)} {i.unit} {i.name}
                  </span>
                </label>
              ))}
            </div>
          </div>
        )}
        {page === 5 && (
          <>
            <div className="split">
              <div className="panel">
                <h3>Instagram</h3>
                <p>
                  Speichere Links oder lade gespeicherte Beiträge als JSON hoch.
                  Rezeptangaben fehlen, bis du sie ergänzt.
                </p>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = e.currentTarget;
                    try {
                      await addLinks([
                        instagram(String(new FormData(f).get("link"))),
                      ]);
                      f.reset();
                    } catch {
                      note("Bitte gültigen Instagram-Link eingeben.");
                    }
                  }}
                >
                  <input
                    aria-label="Instagram-Link"
                    required
                    name="link"
                    placeholder="https://www.instagram.com/reel/…"
                  />
                  <button className="primary">
                    <Link2 />
                    Link speichern
                  </button>
                </form>
                <label>
                  Instagram-Export (.json)
                  <input
                    type="file"
                    accept=".json"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) upload(f, true);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
              <div className="panel">
                <h3>Rezeptdateien</h3>
                <p>
                  Importiere ReelChef-Rezepte als neue Einträge oder sichere
                  deine Rezepte inklusive Bildern.
                </p>
                <label>
                  Rezepte importieren (.json)
                  <input
                    type="file"
                    accept=".json"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) upload(f, false);
                      e.target.value = "";
                    }}
                  />
                </label>
                <button
                  className="primary mt-4"
                  disabled={!recipes.length}
                  onClick={download}
                >
                  <Download />
                  Rezepte exportieren
                </button>
              </div>
            </div>
          </>
        )}
        <Queue
          visiblePage={page === 5}
          key={uid}
          uid={uid}
          inbox={inbox}
          edit={edit}
          remove={(link) =>
            void save({ inbox: inbox.filter((x) => x !== link) })
          }
        />
      </main>
      <nav className="bottom">{[0, 1, 2, 3, 4].map(nav)}</nav>
      {modal ? (
        <Modal
          key={modal === "quickPreview" ? "quick" : modal}
          close={() => show(modal === "quickPreview" ? "quick" : "")}
        >
          {alert}
          {(modal === "quick" || modal === "quickPreview") && (
            <div hidden={modal === "quickPreview"}>
              <Quick
                initial={quickInput}
                open={previewQuick}
                bookmark={async (link) => {
                  if (await addLinks([link])) navigate(5);
                }}
              />
            </div>
          )}
          {(modal === "edit" || modal === "quickPreview") && (
            <Editor
              names={
                draft && !selected
                  ? [...new Set([...names, draft.category])]
                  : names
              }
              createCategory={createCategory}
              draft={!selected && !!draft}
              recipe={selected ?? draft}
              url={url}
              save={async (r) => {
                if (
                  await save(
                    {
                      recipes: selected
                        ? recipes.map((x) => (x.id === r.id ? r : x))
                        : [r, ...recipes],
                      inbox: inbox.filter((x) => x !== r.url),
                      checked: shopping[r.id] ? [] : checked,
                    },
                    "Rezept gespeichert",
                  )
                ) {
                  if (!selected) navigate(0);
                  open(r);
                }
              }}
            />
          )}
          {modal === "detail" && selected && (
            <div className="detail">
              {picture(selected)}
              <div className="heading">
                <small>
                  {selected.category} · {selected.diet}
                </small>
                {heart(selected)}
              </div>
              <h2>{selected.title}</h2>
              {meta(selected)}
              <p>{selected.description}</p>
              <p className="whitespace-pre-line">{selected.notes}</p>
              <p>
                Nährwerte pro Portion · {selected.nutrition || "Keine Angaben"}
              </p>
              {selected.url ? (
                <a href={selected.url} target="_blank" rel="noreferrer">
                  Instagram-Original <ArrowUpRight />
                </a>
              ) : (
                <p>Kein Instagram-Link hinterlegt</p>
              )}
              <div className="heading">
                <h3>Zutaten</h3>
                <div className="flex gap-3 items-center">
                  <button
                    aria-label="Weniger"
                    disabled={count <= 1}
                    onClick={() => portions(count - 1)}
                  >
                    <Minus />
                  </button>
                  {count} Pers.
                  <button
                    aria-label="Mehr"
                    disabled={count >= 100}
                    onClick={() => portions(count + 1)}
                  >
                    <Plus />
                  </button>
                </div>
              </div>
              {selected.ingredients.map((i, n) => (
                <label className="row" key={n}>
                  <input
                    type="checkbox"
                    checked={marked.includes(n)}
                    onChange={(e) =>
                      mark(
                        e.target.checked
                          ? [...marked, n]
                          : marked.filter((x) => x !== n),
                      )
                    }
                  />
                  <span>
                    {fmt((i.amount * count) / selected.serves)} {i.unit}{" "}
                    {i.name}
                  </span>
                </label>
              ))}
              <button
                className="primary my-5"
                onClick={() => shop(selected.id, count)}
              >
                <ShoppingBasket />
                {shopping[selected.id]
                  ? "Portionen aktualisieren"
                  : "Auf die Einkaufsliste"}
              </button>
              <h3>Zubereitung</h3>
              <ol className="list-decimal pl-5">
                {selected.steps.map((step, n) => (
                  <li className="my-3" key={n}>
                    {step}
                  </li>
                ))}
              </ol>
              <div className="heading">
                <button onClick={() => show("edit")}>
                  <Pencil />
                  Bearbeiten
                </button>
                <button onClick={() => remove(selected)}>
                  <Trash2 />
                  Löschen
                </button>
              </div>
            </div>
          )}
          {modal === "account" && (
            <>
              <h2>{uid ? "Mein Konto" : "Demo-Modus"}</h2>
              <p>
                {email ||
                  "Deine Daten bleiben in diesem Browser. Exportiere deine Rezepte vor einem Gerätewechsel."}
              </p>
              {uid ? (
                <>
                  <button
                    className="primary"
                    onClick={async () => {
                      lock(true);
                      try {
                        const data = await read(uid);
                        if (currentAccount.current !== uid) return;
                        set(data);
                        note("Synchronisiert");
                      } catch {
                        note("Synchronisieren fehlgeschlagen.");
                      } finally {
                        lock(false);
                      }
                    }}
                  >
                    <Cloud />
                    Synchronisieren
                  </button>
                  <button
                    className="mt-4"
                    onClick={async () => {
                      const { error } = await db!.auth.signOut({
                        scope: "local",
                      });
                      if (error) note("Abmeldung fehlgeschlagen.");
                    }}
                  >
                    Abmelden
                  </button>
                </>
              ) : db ? (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    setLoginInfo("");
                    lock(true);
                    try {
                      const { error } = await db!.auth.signInWithPassword({
                        email: String(f.get("email")).trim(),
                        password: String(f.get("password")),
                      });
                      if (error) setLoginInfo(authMessage(error));
                    } catch (error) {
                      setLoginInfo(authMessage(error));
                    } finally {
                      lock(false);
                    }
                  }}
                >
                  <label>
                    E-Mail
                    <input
                      type="email"
                      name="email"
                      autoComplete="email"
                      required
                    />
                  </label>
                  <label>
                    Passwort
                    <input
                      type="password"
                      name="password"
                      autoComplete="current-password"
                      required
                    />
                  </label>
                  <button disabled={busy} className="primary">
                    Privat anmelden
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      lock(true);
                      setLoginInfo("Prüfe Supabase …");
                      try {
                        setLoginInfo(await checkConnection());
                      } finally {
                        lock(false);
                      }
                    }}
                  >
                    Verbindung prüfen
                  </button>
                  <p role="status">{loginInfo}</p>
                </form>
              ) : (
                <p>{configError} Der lokale Demo-Modus bleibt verfügbar.</p>
              )}
            </>
          )}
        </Modal>
      ) : (
        alert
      )}
    </div>
  );
}
