# ReelChef

Dein persönliches Kochbuch für Instagram-Ideen. Sammle Links, ergänze Rezepte, plane die Woche und erstelle eine Einkaufsliste. Die Oberfläche ist deutschsprachig und passt sich an Smartphone, Tablet und Desktop an.

[Smartphone-Ansicht öffnen](docs/iphone.webp)

![ReelChef auf dem Desktop](docs/desktop.webp)

## Welche Variante passt zu mir?

| | Lokale Demo | Privates Konto |
|---|---|---|
| Start | Sofort mit zwölf Beispielrezepten | Mit leerer Sammlung nach Anmeldung |
| Speicher | Dieser Browser auf diesem Gerät | Supabase mit privatem Bildspeicher |
| Einrichtung | Nur Abschnitt 3, ohne Variablen | Abschnitte 1 bis 4 |
| Gerätewechsel | Rezeptdatei exportieren und importieren | Mit derselben E-Mail anmelden |

Der lokale Speicher gehört zum Browserprofil und ist für alle zugänglich, die dieses Profil nutzen. Browserdaten löschen, Inkognitomodus oder ein Wechsel der Webadresse können zum Verlust der Demo-Daten führen. Sichere eigene Rezepte regelmäßig über **Importe → Rezepte exportieren**. Dateien mit persönlichen Bildern und Links bitte vertraulich behandeln.

Für die folgenden Schritte brauchst du keinen lokalen Programmcode und kein Terminal. Die kostenlosen Angebote von Vercel Hobby für private Nutzung und Supabase Free reichen für den Einstieg üblicherweise aus. Prüfe vor dem Bestätigen den Tarif, Speichergrenzen und mögliche Pausen bei Inaktivität.

## 1. Supabase einrichten

1. Öffne [Supabase](https://supabase.com/dashboard), melde dich an und erstelle bei Bedarf eine Organisation im kostenlosen Tarif.
2. Klicke **New project**. Vergib den Namen **ReelChef**, wähle eine nahe Region, etwa Frankfurt, und erzeuge ein starkes Datenbankpasswort. Bewahre es im Passwortmanager auf. Dieses Passwort gehört weder in die App noch nach Vercel.
3. Warte, bis das neue Projekt bereit ist. Verwende ein leeres Projekt, damit keine früheren Zugriffsregeln für Dateien gelten.
4. Öffne auf GitHub die Datei [supabase/schema.sql](supabase/schema.sql). Klicke oben rechts im Dateibereich auf **Copy raw file** oder auf **Raw** und kopiere den ganzen Text von `begin;` bis `commit;`.
5. Öffne im Supabase-Projekt **SQL Editor → New query**. Füge den Text ein und klicke einmal **Run**. Supabase kann wegen der Löschbefehle in der Speicherfunktion nachfragen. Die Funktion ersetzt beim Speichern die bisherigen Einträge des angemeldeten Kontos innerhalb einer Transaktion. Führe das Skript nur im vorgesehenen leeren Projekt aus.
6. Bei Erfolg erscheint typischerweise **Success. No rows returned**. Im **Table Editor** sollten sieben Tabellen stehen. Prüfe unter **Storage**, dass **recipe-images** als privat angezeigt wird. Die Einrichtung ist einmalig. Bei „already exists“ das Skript nicht erneut ausführen und keine Tabellen löschen.
7. Prüfe unter **Integrations → Data API** bzw. **Project Settings → Data API**, dass die Data API aktiviert und das Schema `public` verfügbar ist. Die Menünamen können sich je nach Dashboard-Version unterscheiden.

## 2. Nur eigene Anmeldungen zulassen

1. Unter **Authentication → Sign In / Providers** den E-Mail-Anbieter aktivieren und **Allow new users to sign up** deaktivieren. Lass anonyme Anmeldungen ausgeschaltet. Einstellungen speichern.
2. Unter **Authentication → Users → Add user → Create new user** deine E-Mail und ein eigenes starkes App-Passwort eintragen. Bestätige deine eigene Adresse mit **Auto Confirm User**, sofern angeboten. Weitere private Konten legst du dort einzeln an.
3. Öffne **Connect** im Projekt oder **Project Settings → API Keys**. Du brauchst die **Project URL** und den **Publishable key** (beginnt mit `sb_publishable_`). Beide Werte dürfen im Browser sichtbar sein. Die Zugriffsrechte ergeben sich aus Anmeldung und Datenbankregeln.
4. **Niemals** einen Secret Key, `service_role`, ein Datenbankpasswort oder einen persönlichen Zugangstoken in den Code, nach GitHub oder in die beiden folgenden Felder kopieren.

## 3. Auf Vercel veröffentlichen

1. Stelle sicher, dass der GitHub-Branch `main` die App enthält. Bei einem offenen Pull Request zuerst die Änderungen überprüfen und **Merge pull request → Confirm merge** wählen.
2. Öffne [Vercel](https://vercel.com/new) und melde dich mit GitHub an. Wähle dein persönliches Konto mit Hobby-Tarif. Gib der GitHub-Integration bei Bedarf Zugriff auf **Ironcity09/reelchef**.
3. Klicke neben **reelchef** auf **Import**. Wähle bei Bedarf **Next.js** als Framework. Das Stammverzeichnis bleibt unverändert. Verwende Node.js 24.x und die automatischen Build-Einstellungen.
4. Für die reine Demo überspringe diesen Schritt. Für die private Anmeldung unter **Environment Variables** jeweils eine Zeile anlegen und für Production setzen.

| Name in Vercel | Wert aus Supabase |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL, etwa `https://projektkennung.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key |

5. Klicke **Deploy**. Warte auf **Ready** und öffne die erzeugte HTTPS-Adresse. Diese Seite ist öffentlich erreichbar. Besucher sehen zunächst ihre eigene lokale Demo. Persönliche Sammlungen sind an ein Konto gebunden.
6. Für private Konten trage die Produktionsadresse bei Supabase unter **Authentication → URL Configuration → Site URL** ein und speichere.
7. Wenn du später Variablen ergänzt oder korrigierst, wähle auf Vercel **Settings → Environment Variables**, speichere die Werte und starte unter **Deployments → … → Redeploy** einen neuen Build. Die Werte werden beim Bauen der App übernommen.

## 4. Anmelden und prüfen

Bei `incomplete_key` enthält der veröffentlichte Build nur das Präfix `sb_publishable_`. Kopiere in Supabase unter **Project Settings → API Keys** den vollständigen Publishable Key desselben Projekts. Setze ihn in Vercel für **Production** und starte einen neuen Build. Verwende niemals einen Secret Key oder `service_role` im Browser.

Mit **Konto → Verbindung prüfen** testest du den Zugang zu Supabase Auth ohne Passwort. Bei `invalid_api_key` prüfe Schlüssel und Projektzuordnung, bei `network_error` die Projekt-URL und Verbindung. Der Test prüft keine Konten oder Tabellen.

- Auf dem Desktop unten links auf **Demo-Modus**, auf dem iPhone oben rechts auf den Kreis **D** tippen. Mit dem in Abschnitt 2 erstellten Konto anmelden.
- Die private Sammlung beginnt leer. Demo-Rezepte werden nicht automatisch übertragen. Für einen Umzug vor der Anmeldung exportieren und danach die Datei unter **Importe → Rezepte importieren** auswählen.
- Lege ein Testrezept mit Foto an, setze ein Herz und wähle es im Wochenplan aus. Öffne die App auf einem zweiten Gerät, melde dich an und prüfe Rezept, Foto und Wochenplan. Mit einem anderen Konto sollte die Sammlung leer sein.
- Änderungen werden beim Speichern übertragen. Beim Laden und bei Rückkehr zum sichtbaren Tab ohne offenen Dialog wird die Sammlung aktualisiert. Unter **Konto → Synchronisieren** kannst du sie erneut laden. Es gibt keinen permanenten Live-Datenstrom. Bei einem Versionskonflikt eigene Eingaben sichern, synchronisieren und die letzte Änderung erneut vornehmen.
- Auf fremden Geräten immer abmelden. Die App kehrt zur lokalen Demo zurück. Bei vergessenem Passwort das Benutzerkonto in Supabase unter **Authentication → Users** verwalten.

## 5. Als App installieren

- **iPhone und iPad** – Öffne die Vercel-Adresse in Safari. Tippe auf **Teilen → Zum Home-Bildschirm**. Bei neueren iOS-Versionen gegebenenfalls **Als Web-App öffnen** aktivieren. Mit **Hinzufügen** bestätigen.
- **Desktop** – Öffne die Adresse in Chrome oder Edge. Klicke auf das Installationssymbol in der Adressleiste oder wähle im Browsermenü die Installation als App.
- Starte über das grüne Kochmützen-Symbol. Die installierte App kann ein eigenes Browserprofil verwenden. Melde dich dort gegebenenfalls erneut an.
- Installation braucht HTTPS oder localhost. Der Service Worker läuft im Produktionsbuild und speichert nur öffentliche Beispielbilder, Icons und den Offline-Hinweis. Für einen Kaltstart sowie für Cloud-Daten brauchst du Internet. Änderungen an einer bereits geöffneten lokalen Demo sind ohne Netzwerk möglich.

## Kochen und planen

- **Rezept hinzufügen** öffnet das Formular. Auf Mobilgeräten ist es das Plus neben der Suche. Trage eine Zutat pro Zeile ein, etwa `200 g Mehl`, `0,5 TL Salz` oder `2 Stück Eier`. Für eine leere Einheit geht `2 - Eier`. Pro Zubereitungsschritt eine Zeile verwenden. Fotos werden im Browser verkleinert und als JPEG gespeichert. Eingabedateien dürfen bis zu 15 MB groß sein.
- **Eigene Kategorien** legst du unter **Rezepte → Neue Kategorie** oder direkt im Rezepteditor an. Gib z. B. „Meal Prep“ ein und wähle **Kategorie erstellen**. Im Editor ist die neue Kategorie sofort ausgewählt. Sie steht auch beim Bearbeiten, in der KI-Vorschau und im Filter zur Verfügung. Benutzte Kategorien werden mit den Rezepten synchronisiert und exportiert. Leere Kategorien bleiben im jeweiligen Browser getrennt nach Konto und Demo.
- **Rezepte** durchsucht Titel und Zutaten. Unter **Sortierung** gruppierst du Rezepte und Favoriten nach Kategorie (A–Z oder Z–A). Innerhalb jeder Kategorie erscheinen die Titel alphabetisch. **Standard** stellt die ursprüngliche Reihenfolge wieder her. Unter Filter kannst du Kategorie, Dauer und Ernährungsform kombinieren. Das Herz merkt Favoriten. Die Empfehlung auf der Startseite wechselt über die Pfeile.
- **Rezept öffnen** und mit Plus oder Minus Mengen umrechnen. Die Häkchen beim Kochen gelten für die geöffnete Ansicht. Die Nährwerte beziehen sich immer auf eine Portion. Beispielwerte sind Schätzungen. Bei fehlenden Angaben zeigt die App einen Hinweis.
- **Wochenplan** bietet ein Gericht je Tag. Über die Pfeile die Woche wechseln, über die mittlere Schaltfläche zur laufenden Woche zurückkehren. Die Einkaufsliste aus der Woche ersetzt nach Rückfrage die bisherige Auswahl. Mehrfach eingeplante Gerichte zählen mehrfach.
- **Einkaufsliste** erlaubt auch die direkte Rezeptauswahl. Gleiche Namen und Einheiten werden addiert, Groß- und Kleinschreibung wird ignoriert. Gramm und Kilogramm bleiben getrennt. Mengenänderungen setzen Einkaufs-Häkchen zurück, damit nichts übersehen wird. Die Einkaufshäkchen werden mitgespeichert.
- Das Mondsymbol wechselt das Farbschema. Beim ersten Besuch gilt das Farbschema des Geräts.

## Schnellimport ohne API-Schlüssel

Auf der Startseite **Rezept importieren → Video & Screenshots erkennen** wählen. In der Fotomediathek ein gespeichertes Reel und am besten einen Screenshot der aufgeklappten Rezeptbeschreibung gemeinsam markieren. Bis zu vier Screenshots mit je höchstens 20 MB sind möglich. Es geht auch mit Screenshots allein. Halte die App während der Erkennung im Vordergrund.

ReelChef liest den Text auf dem Gerät, prüft bis zu zehn gleichmäßig verteilte Videobilder und öffnet bei erkannten Zutaten oder Schritten die Rezeptvorschau. Fehlt ein klarer Titel, schlägt es aus Text und Zutaten einen Namen vor. Prüfe das automatisch ausgewählte Videobild vor dem Speichern und entferne es bei Bedarf. Im angemeldeten Konto wird das gespeicherte Rezept einschließlich Rezeptfoto synchronisiert.

Die lokale Erkennung nutzt sichtbaren Text. Sehr kurze Einblendungen, rein gesprochene Angaben und Zutaten ohne Beschriftung können fehlen. Fehlende Mengen bleiben offen. Bei Bedarf die Vorschau schließen und weitere Texttafeln oder eine Caption ergänzen. Kein Instagram-Link, ChatGPT-Konto oder kostenpflichtiger Tarif erforderlich.

### Weitere Eingabemöglichkeiten

- **Screenshot** liest deutschen Text direkt im Browser. Am besten den Screenshot vorher auf einen gut lesbaren Rezepttext begrenzen. Weitere Screenshots hängen Text an. Mit **Als Rezeptbild übernehmen** kannst du das letzte Bild verschieben und zoomen. Nur der sichtbare Ausschnitt wird beim Speichern als Rezeptfoto übernommen. Prüfe, ob Namen oder private Informationen zu sehen sind.
- **Zwischenablage** übernimmt nach deiner Freigabe eine kopierte Caption, einen direkten Instagram-Link oder eine kopierte ChatGPT-Rezeptantwort. Wenn das Gerät den Zugriff blockiert, den Text direkt ins Feld einfügen. Für die Erkennung sind ein Titel, eine Zutat pro Zeile (z. B. „200 g Mehl“) und die Überschrift „Zubereitung“ hilfreich.
- **Instagram-Link** merkt das Original nach Bestätigung unter **Importe** vor. Der Beitrag wird nicht automatisch abgerufen.
- **Video** öffnet eine lokale Datei. Bei einer Zutatenliste pausieren und **Standbild auslesen** wählen. Für weitere Texttafeln wiederholen. Die Funktion verarbeitet sichtbaren Text, keine Tonspur. MP4 und MOV müssen vom jeweiligen Browser abgespielt werden können. Bei Problemen einen Screenshot nutzen.

Mit **Rezept prüfen** öffnest du den Editor. Die lokale Erkennung nutzt Textmuster und kann sich irren. Prüfe Mengen, Zeit, Portionen, Kategorie, Ernährungsform und ob die Nährwerte pro Portion gelten. Ersetze fehlende Mengen (?) durch echte Angaben. Über das Schließen der Vorschau gelangst du wieder zum Ausgangstext. Erst **Rezept speichern** speichert das Rezept und synchronisiert es bei angemeldetem Konto.

Für unübersichtliche Texte gibt es **Mit ChatGPT ergänzen**. **Auftrag kopieren** wählen, **ChatGPT öffnen**, den Auftrag einfügen und ggf. eigene Bilder separat anhängen. Die gesamte Antwort kopieren und in ReelChef auf **Antwort aus Zwischenablage übernehmen** tippen. Du musst den JSON-Block nicht von Hand herausschneiden. Bei gesperrter Zwischenablage die Antwort ins Ersatzfeld einfügen. Die Datenschutzregeln, Dateiformate und Limits deines ChatGPT-Kontos gelten.

### iPhone 16 mit iOS 27 – Rezept per Aktionstaste übernehmen

Mit diesem Kurzbefehl übergibst du den sichtbaren Rezepttext direkt an die Vorschau. Die Einrichtung erfolgt einmalig auf dem iPhone. Es sind kein kostenpflichtiger KI-Zugang und keine zusätzlichen Servereinstellungen nötig. Die Bezeichnungen der Aktionen können je nach iOS-Version leicht abweichen.

1. Öffne **Kurzbefehle**, tippe auf **+** und nenne den Kurzbefehl **ReelChef Rezept**.
2. Suche die Aktion **Bildschirmfoto aufnehmen** und füge sie hinzu. Du brauchst keine zusätzliche Aktion zum Speichern des Bildes in Fotos.
3. Füge **Text aus Bild extrahieren** hinzu. Tippe auf das Eingabefeld und wähle das Bildschirmfoto aus dem vorherigen Schritt.
4. Füge **URL codieren** hinzu. Wähle **Codieren** und verwende den extrahierten Text als Eingabe. Codiere ihn genau einmal.
5. Füge die Aktion **URL** hinzu. Trage zuerst nur `https://reelchef-frgk.vercel.app/#rezept=` ein. Tippe direkt hinter das Gleichheitszeichen und setze über **Variable auswählen** das Ergebnis von **URL codieren** ein. Es darf kein Leerzeichen dazwischen stehen. Die Variable erscheint als farbiger Baustein.
6. Füge **URLs öffnen** hinzu und wähle die fertige URL aus Schritt 5. Speichere den Kurzbefehl.
7. Öffne **Einstellungen → Aktionstaste**. Wische zu **Kurzbefehl**, tippe auf die Auswahl und wähle **ReelChef Rezept**.

**Ausprobieren** – Öffne in Instagram den Kommentar und klappe den Rezepttext vollständig auf. Halte die Aktionstaste gedrückt. Erlaube bei Bedarf den Zugriff und das Öffnen der Seite. ReelChef zeigt die Vorschau, sobald Zutaten mit Mengen oder Schritte erkannt wurden. Prüfe Titel, Mengen, Zeiten, Nährwerte und das aktive Konto. Erst **Rezept speichern** übernimmt das Rezept. Fehlen Angaben, kannst du die Vorschau schließen und den erkannten Text im Schnellimport ergänzen. Bei langen Kommentaren kannst du weitere Screenshots hinzufügen.

**Optional mit Apple Intelligence** – Wenn die Aktion **Modell verwenden** mit einem Modell auf dem Gerät verfügbar ist, füge sie nach der Texterkennung ein. Wähle die lokale Verarbeitung und als Ausgabe Text. Kopiere die Vorlage unter **Rezept importieren → iPhone-Aktionstaste einrichten → Optional mit Apple Intelligence** und hänge den extrahierten Text als Variable an. Wähle in **URL codieren** jetzt die Modellantwort als Eingabe. Bei unerwünschten Ergänzungen kannst du die Modellaktion wieder weglassen.

**Privatsphäre und Grenzen** – Blende private Nachrichten und Benachrichtigungen vorher aus. Der Kurzbefehl übergibt den sichtbaren Text im Adressfragment nach dem Rautezeichen. Dieses Fragment wird bei der HTTP-Anfrage nicht an den Server geschickt. ReelChef entfernt es nach dem Einlesen. Die Adresse kann dennoch im Browser oder im Kurzbefehl auftauchen. Das Bild selbst wird nicht mitgegeben. Beim Speichern mit angemeldetem Konto synchronisiert sich das Rezept wie gewohnt. Safari und die installierte Web-App können getrennte Anmeldungen haben. Ein Link allein gibt keinen Zugriff auf Kommentare.

### Auf dem iPhone über „Teilen“ vormerken

Die Einrichtung ist einmalig in der App **Kurzbefehle** auf deinem iPhone nötig.

1. Mit **+** einen Kurzbefehl „ReelChef“ anlegen. Unter **Details** die Option **Im Share-Sheet anzeigen** aktivieren. Als Eingabe **URLs** auswählen.
2. Die Aktion **URL codieren** hinzufügen und die **Kurzbefehleingabe** als Wert wählen.
3. Die Aktion **URL** hinzufügen. Als Anfang `https://reelchef-frgk.vercel.app/#import=` eingeben. Direkt nach dem Gleichheitszeichen die Ausgabe der vorherigen Aktion als Variable einsetzen.
4. Zum Schluss die Aktion **URLs öffnen** hinzufügen und speichern.
5. In Instagram **Teilen → Mehr → ReelChef** wählen. Die neue Seite öffnet sich je nach iOS-Version in Safari. Prüfe das angemeldete Konto und tippe auf **Für später vormerken**. Wenn Instagram kein Systemmenü anbietet, **Link kopieren** und in ReelChef **Zwischenablage** wählen.

Die Kurzbefehlsadresse steht auch im Schnellimport unter **Vom iPhone teilen**. Browser mit Web Share Target können die installierte PWA direkt als Ziel für Links anbieten.

### Technische Einrichtung

Keine neue SQL-Migration und keine neuen Umgebungsvariablen erforderlich. Nach `npm ci` kopieren `npm run dev` und `npm run build` die Tesseract.js-Dateien und das deutsche Sprachmodell aus den npm-Paketen nach `public/ocr`. Verwende auch in Vercel `npm run build`. Beim ersten Erkennen lädt das Gerät einige MB von der eigenen App. Die Texterkennung benötigt weder einen externen OCR-Dienst noch Gemini. Der Schnellimport sendet Medien zur Erkennung an keinen Server.

## Instagram und JSON

1. Für einen einzelnen Beitrag in Instagram **Teilen → Link kopieren** wählen. In ReelChef **Importe** öffnen (mobil das Pfeilsymbol oben), einfügen und **Link speichern** wählen.
2. Für gespeicherte Beiträge in der Instagram-Kontenübersicht unter **Deine Informationen und Berechtigungen → Deine Informationen exportieren** einen Export auf das Gerät anfordern. Instagram-Profil wählen, möglichst nur **Gespeichert** auswählen, Zeitraum festlegen und als Format **JSON** einstellen.
3. Nach dem Download die ZIP-Datei entpacken. Suche nach `saved_posts.json` oder einer ähnlichen JSON-Datei im Ordner der gespeicherten Beiträge. Unter **Instagram-Export** diese Datei auswählen. Die Datei wird im Browser geprüft. Aus ihr werden nur unterstützte Beitragslinks übernommen. Keine vollständigen Kontoarchive hochladen.
4. ReelChef erkennt direkte HTTPS-Adressen auf Instagram mit `/reel/`, `/reels/`, `/p/` oder `/tv/`. Trackingparameter werden entfernt und doppelte URLs übersprungen. Für Kurzlinks zuerst den Originalbeitrag öffnen und dessen direkte Adresse kopieren. Bis zu 5000 offene Beiträge sind möglich.
5. Unter **Offene Beiträge** das Original öffnen und über **Rezept ergänzen** die Daten selbst eintragen. Nach dem Speichern mit derselben URL verschwindet der offene Eintrag.
6. **Rezepte exportieren** erzeugt eine JSON-Liste mit allen Rezeptfeldern, persönlichen Fotos als JPEG-Daten und lokalen Bildpfaden für die enthaltenen Demo-Fotos. Favoriten, Wochenplan, Einkaufshäkchen und offene Links gehören nicht zur Rezeptdatei. Importierte Rezepte erhalten neue IDs. Wiederholter Import erzeugt Kopien. Für eigene Dateien am besten eine exportierte Datei als Vorlage verwenden. Der Import akzeptiert bis zu 500 Rezepte und 25 MB je Datei. Größere Sammlungen vor dem Wiederimport in kleinere JSON-Listen aufteilen.

## Rezept aus einem Beitrag erkennen

**Für private Nutzung genügt der manuelle Modus.** Ein bestehendes ReelChef braucht dafür weder neue Variablen noch SQL. Anmeldung, Synchronisierung und die beiden bisherigen Supabase-Variablen bleiben unverändert. Führe bei einem vorhandenen Projekt `schema.sql` nicht erneut aus.

1. Öffne **Importe**. Speichere einen Link oder lade die Instagram-JSON-Datei. ReelChef erkennt dieselbe Beitrags-ID auch über verschiedene Pfade wie `/p/` und `/reel/`. Groß- und Kleinschreibung der ID bleibt wichtig.
2. Tippe beim Beitrag auf **Mit KI analysieren**. Füge Beschreibung, Caption oder Transkript ein oder wähle Screenshots und Videos. ReelChef ruft Instagram nicht ab. Der Link öffnet das Original und liefert allein keinen Rezeptinhalt.
3. **Manuell** lässt sich der Auftrag kostenlos kopieren. Füge ihn selbst in ChatGPT ein und hänge die ausgewählten Dateien dort separat an, soweit dein Konto das Format unterstützt. Alternativ nutze Screenshots und Transkript. Prüfe vorab Rechte, Datenschutz und die Limits deines ChatGPT-Kontos. ReelChef sendet im manuellen Modus nichts an einen KI-Dienst.
4. Kopiere die JSON-Antwort nach **JSON-Ergebnis von ChatGPT** und wähle **JSON prüfen und übernehmen**. Kontrolliere die Vorschau, besonders Allergene, Garzeiten, Portionen und Schätzungen. Ersetze Fragezeichen bei Zutaten durch echte Mengen oder korrigiere die Liste. Erst **Rezept speichern** übernimmt die Daten ins Kochbuch. Die Gesamtzeit steht in Minuten, die Einzelzeiten unter **Zeiten und Hinweise**.
5. Links und gespeicherte Rezepte synchronisieren sich wie bisher. Zwischenstände, Auswahl und offene Vorschauen bleiben im Arbeitsspeicher des Tabs und gehen beim Neuladen oder Abmelden verloren. Bei Fehlern den Inhalt prüfen und den Auftrag gezielt erneut starten.

### Optionale Gemini API für berechtigte Betreiber

Lies zuerst die [Google-Bedingungen](https://ai.google.dev/gemini-api/terms), die [Regionsliste](https://ai.google.dev/gemini-api/docs/available-regions) und die [Preise](https://ai.google.dev/gemini-api/docs/pricing). Google beschränkt die Nutzung auf berufliche oder geschäftliche Zwecke und Personen ab 18 Jahren. Für Nutzer im EWR (einschließlich Deutschland), in der Schweiz und im Vereinigten Königreich verlangt Google Paid Services. Bei privater Verbrauchernutzung oder ungeklärten Voraussetzungen lass Gemini deaktiviert. ReelChef überprüft weder Aufenthaltsort noch Google-Tarif oder Alter selbst. Prüfe auch die Tarifbedingungen deines Hosters.

**Nur bei zulässigem Einsatz** sind folgende Schritte nötig.

1. Sichere dein Supabase-Projekt. Öffne im richtigen Projekt **SQL Editor → New query**, kopiere den gesamten Inhalt von [supabase/analysis.sql](supabase/analysis.sql) hinein und klicke **Run**. Diese separate Migration ist wiederholbar. Sie ergänzt Tageszähler, Ergebnis-Cache, RPC und den privaten Bucket `reelchef-temp` mit eigener RLS-Regel. Bestehende Tabellen und Regeln bleiben erhalten. Reserviere diesen Bucket ausschließlich für ReelChef.
2. Kopiere unter **Authentication → Users** die UUID jedes berechtigten Kontos. Öffne in Vercel das ReelChef-Projekt und dann **Settings → Environment Variables**. Trage die folgenden Werte nur für die gewünschte Umgebung ein. Schlüssel als vertraulich markieren, nie mit `NEXT_PUBLIC_` beginnen lassen und weder in Git noch im Browser speichern.

| Serverseitige Variable | Wert |
|---|---|
| `AI_ALLOWED_USERS` | Freigegebene Supabase-Benutzer-UUIDs, mit Komma getrennt. Ohne Liste hat niemand Zugriff. |
| `SUPABASE_SERVICE_ROLE_KEY` | Serverseitiger Service-Role-Schlüssel desselben Projekts aus **Project Settings → API Keys**. Er umgeht RLS und muss geheim bleiben. |
| `GEMINI_API_KEY` | Auf die Gemini API beschränkter Schlüssel des zulässigen Google-Projekts. |
| `GEMINI_MODEL` | Exakte Modell-ID ohne `models/`, z. B. `gemini-3.1-flash-lite`. Keine automatische Modellwahl. |
| `GEMINI_TERMS_CONFIRMED` | Nur nach Prüfung aller Voraussetzungen ausdrücklich `true` setzen. |
| `AI_DAILY_LIMIT` | Optional, ganze Zahl 1 bis 100 pro Konto und UTC-Tag. Ohne Eintrag gelten fünf Versuche. |

3. Die [Modellkarte](https://ai.google.dev/gemini-api/docs/models/gemini-3.1-flash-lite) führt das Beispiel als stabil für Text, Bilder und Video. Prüfe vor Freigabe [aktuelle Modelle](https://ai.google.dev/gemini-api/docs/models) und Verfügbarkeit im eigenen Projekt für [generateContent](https://ai.google.dev/api/generate-content). Dann in Vercel **Deployments → Redeploy** wählen. Zum Abschalten die Bestätigung entfernen und erneut deployen.
4. Angemeldet unter **Importe → KI-Anbieter** Gemini auswählen. Das Tageslimit lässt sich für die aktuellen Anfragen weiter senken. Datenschutzhinweis prüfen, zustimmen und einzelne oder mehrere vorbereitete Beiträge analysieren. Die App arbeitet nacheinander und stoppt beim ersten Fehler. Eine Reservierung zählt auch bei fehlgeschlagenem Modellaufruf. Gleicher Text mit identischen Medien in gleicher Reihenfolge nutzt das gespeicherte Ergebnis pro Konto erneut. Kein automatischer Tarifwechsel, Modellwechsel oder erneuter KI-Aufruf. Das Anfragelimit ist keine feste Geldobergrenze.
5. Bis zu sechs Dateien mit zusammen 12 MB pro Auftrag verwenden (MP4, MOV, JPEG, PNG, WebP). Für längere Clips kurze Ausschnitte oder Screenshots nutzen. Die Dateien gehen direkt in privaten Supabase Storage. Die Vercel-Funktion erhält nur Dateiverweise und Text, prüft die Sitzung, liest die Dateien, entfernt die Storage-Kopien und sendet den Inhalt samt Link [inline an Gemini](https://ai.google.dev/gemini-api/docs/video-understanding). Zeitbudget der Funktion 60 Sekunden, Gemini-Timeout 38 Sekunden. Speicher-, Netzwerk- und Laufzeitkontingente des eigenen Tarifs beachten.
6. Bei abgebrochenem Upload können Reste verbleiben. Der Browser versucht die Löschung zusätzlich und prüft beim nächsten Auswählen von Gemini die 100 ältesten eigenen Objekte auf ein Alter über einer Stunde. Verwaiste Dateien lassen sich unter **Storage → reelchef-temp** entfernen. Analyseergebnisse und Zähler bleiben bis zur Löschung in Supabase oder bis zur Kontolöschung gespeichert. Den Cache bei Bedarf über **Table Editor → reelchef_results** gezielt für die jeweilige Benutzer-ID leeren. Dabei bleiben gespeicherte Rezepte erhalten.

## Hilfe bei Problemen

| Problem | Lösung |
|---|---|
| Nur die Demo ist verfügbar | Beide Variablennamen prüfen, Produktionsumgebung auswählen und neu deployen. |
| Anmeldung scheitert | E-Mail, App-Passwort und Bestätigung in Authentication prüfen. Bei inaktivem Free-Projekt im Dashboard fortsetzen. |
| Daten lassen sich nicht laden | Internetverbindung, Projektadresse, SQL-Ausführung, Data API und privaten Bucket prüfen. Bei fehlenden Bildern den Storage-Inhalt kontrollieren. |
| Lokaler Speicher voll | Daten exportieren, kleinere Fotos nutzen oder zur privaten Sammlung wechseln. Der Browser begrenzt localStorage auf wenige MB. |
| Datei wird abgelehnt | Die passende Importart wählen. ZIP, HTML und beschädigte oder unvollständige Rezeptlisten werden abgelehnt. |

## Für die lokale Entwicklung

Next.js App Router, React, TypeScript, Tailwind CSS, Lucide, Zod und Supabase. Verwende Node.js 24 und npm. Ohne Umgebungsvariablen läuft die Demo. Optional `.env.example` als `.env.local` kopieren, beide öffentlichen Werte eintragen und den Server neu starten.

```sh
npm ci
npm run dev
```

Öffne [localhost:3000](http://localhost:3000). Für den Produktionsbetrieb den Entwicklungsserver beenden und folgende Befehle ausführen.

```sh
npm run check
npm run lint
npm test
npx playwright install chromium
npm run test:ui
npm run build
npm start
```

Die Browserprüfung verwendet eine POSIX-Shell, Port 3111 und einen eigenen Produktionsbuild mit simuliertem Supabase-Endpunkt. Auf Linux kann über `CHROMIUM=/usr/bin/chromium` ein vorhandener Browser gewählt werden. Anschließend für den normalen Betrieb erneut bauen. Die Tests unter [tests](tests) prüfen Importregeln, Einkaufsmengen, SQL mit PGlite und nachgebildeten Supabase-Schemas, die Kontoabläufe mit simulierten Antworten sowie die Demo in Chromium bei 390, 820 und 1440 Pixeln.

**Datenmodell.** Die Tabellen `collections`, `recipes`, `favorites`, `meal_plan`, `shopping`, `shopping_checks` und `inbox` verwenden Row Level Security. Zusammengesetzte Fremdschlüssel binden Verweise an denselben Eigentümer. Die Funktionen `load_kitchen` und `save_kitchen` laufen mit den Rechten des Aufrufers. Beim Schreiben wird die persönliche Sammlung als Ganzes in einer Transaktion mit Versionsprüfung ersetzt. Das ist auf kleine private Sammlungen ausgelegt. Bilder liegen im privaten Bucket unter der Benutzer-ID. Storage-Operationen erfolgen getrennt von der Datenbanktransaktion. Nach abgebrochenen Uploads können ungenutzte Bilder verbleiben.

Die zwölf Fotos stammen von [Unsplash](https://unsplash.com/license). Die [Bildquellen](docs/bilder.md) führen direkt zu den Originalen.
