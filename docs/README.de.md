# AI Central

<p align="center">
  <a href="../README.md"><img src="https://img.shields.io/badge/English-555555?style=for-the-badge" alt="English"></a>
  <a href="README.nl.md"><img src="https://img.shields.io/badge/Nederlands-555555?style=for-the-badge" alt="Nederlands"></a>
  <a href="README.de.md"><img src="https://img.shields.io/badge/Deutsch-1f6feb?style=for-the-badge" alt="Deutsch"></a>
  <a href="README.es.md"><img src="https://img.shields.io/badge/Espa%C3%B1ol-555555?style=for-the-badge" alt="Español"></a>
</p>

AI Central ist eine kleine Local-First-Chat-App, mit der du mit einem KI-Modell
sprichst und es Tools nutzen lässt. Sie läuft mit einem Modell in LM Studio,
mit einem gehosteten Modell über OpenRouter oder — experimentell — mit jedem
OpenAI-kompatiblen Server wie Ollama.

Die App besteht aus einer Svelte-Oberfläche mit einem Flask-Backend. Tools
können Dateien lesen und schreiben, Dokumentation und Nachrichten abrufen,
Wetter nachschlagen, Wikipedia durchsuchen, mit der Shopify-Liquid-Referenz
arbeiten sowie Gmail lesen oder senden. Tool-Aktionen werden im Chat angezeigt;
sensible Vorgänge lassen sich über das Berechtigungsfenster steuern.

## Demo

![Startbildschirm von AI Central](imgs/AI-Central-Demo.png)

Der Startbildschirm von AI Central: Gesprächsliste links, eine wechselnde
lokale Begrüßung und das Nachrichtenfeld.

## App starten

### Voraussetzungen

- Python 3.14 oder neuer
- [uv](https://docs.astral.sh/uv/)
- LM Studio mit einem heruntergeladenen Modell, **oder** einen
  OpenRouter-API-Schlüssel, **oder** (experimentell) einen lokalen
  OpenAI-kompatiblen Server

Für den normalen Betrieb brauchst du weder Node.js noch npm. Das gebaute
Frontend liegt im Repository. Installiere die Python-Abhängigkeiten aus dem
Repository-Stamm und starte den Server:

```bash
cd src
uv sync
uv run python server.py
```

Der Server öffnet <http://localhost:8080> in deinem Browser. Mit `Ctrl+C`
beendest du ihn.

Der Server lauscht auf `0.0.0.0:8080` und hat keinen eigenen
Anmeldebildschirm, daher können andere Geräte in deinem Netzwerk ihn erreichen,
solange er läuft. Nutze ihn in einem vertrauenswürdigen Netzwerk und lass ihn
hinter deiner Firewall, wenn du das nicht möchtest.

## Ersteinrichtung und Provider

Beim ersten Öffnen von AI Central wählst du LM Studio oder OpenRouter und legst
ein Master-Passwort für den verschlüsselten Anmeldedaten-Tresor fest. Wenn du
OpenRouter wählst, gibst du während der Einrichtung deinen API-Schlüssel ein;
AI Central speichert ihn im Tresor und nutzt OpenRouter, statt LM Studio zu
prüfen. Nach Abschluss der Einrichtung öffnet sich der Chat-Bildschirm. Nach
einem Server-Neustart entsperrst du den Tresor einmal mit deinem
Master-Passwort.

So richtest du LM Studio ein:

1. Lade ein Modell herunter und lade es.
2. Öffne den Reiter Developer oder Local Server.
3. Starte den Server unter `http://localhost:1234`.
4. Deaktiviere Just-in-Time Model Loading. AI Central muss wissen, welches
   Modell tatsächlich geladen ist.

CORS musst du nicht aktivieren. Anfragen an LM Studio laufen über den
Flask-Server.

Um später den Anbieter zu wechseln, öffne das Einstellungsfenster von AI
Central und wähle **AI Provider**. Alle gespeicherten Anmeldedaten teilen sich
denselben verschlüsselten Tresor, geschützt durch das Master-Passwort aus der
Ersteinrichtung. Bei LM Studio wird das geladene Modell automatisch
ausgewählt; bei OpenRouter kannst du die Modellliste durchsuchen und eine
Modell-ID wählen. Dein gewähltes OpenRouter-Modell wird im Browser gespeichert.

## Experimentell: Ollama und andere OpenAI-kompatible Server

Du kannst den lokalen Provider-Platz von AI Central auf Ollama, vLLM,
llama.cpp, LiteLLM oder einen anderen Server zeigen lassen, der die
OpenAI-kompatiblen Endpunkte `GET /v1/models` und `POST /v1/chat/completions`
implementiert. Dieser Weg ist experimentell und nicht in der Produktion
getestet; er wurde gegen einen nachgebildeten OpenAI-kompatiblen Server
geprüft, nicht gegen eine echte Ollama-Installation.

> **Hinweis:** Die Unterstützung für Ollama und OpenAI-kompatible Server ist
> noch experimentell. Wenn es bei dir nicht funktioniert oder du eine Änderung
> an einer Umgebungsvariable oder am Routing der Anfragen brauchst,
> [öffne bitte ein GitHub-Issue](https://github.com/ohusq/AI-Central/issues) –
> ich behebe es so schnell wie möglich.

### Warum die hosts-Datei dafür nicht funktioniert

Eine hosts-Datei ordnet nur Hostnamen IP-Adressen zu. Sie kann keine Ports
ändern und daher `http://localhost:1234` nicht auf `http://localhost:11434`
umleiten. Es gibt zwei praktische Alternativen:

1. **Ollama auf Port 1234 starten**, damit die standardmäßige lokale URL von
   AI Central funktioniert:

   ```bash
   OLLAMA_HOST=127.0.0.1:1234 ollama serve
   ```

   Unter Windows PowerShell:

   ```powershell
   $env:OLLAMA_HOST = "127.0.0.1:1234"
   ollama serve
   ```

   Stoppe zuerst den Local Server von LM Studio, falls dieser Port 1234 bereits
   belegt.

2. **Ollama auf dem normalen Port lassen und AI Central sagen, wo er läuft** –
   über die Umgebungsvariable `AI_CENTRAL_LOCAL_URL`. Das ist die empfohlene
   Option.

### AI Central auf einen eigenen lokalen Endpunkt zeigen lassen

Linux und macOS:

```bash
cd src
AI_CENTRAL_LOCAL_URL=http://localhost:11434/v1 uv run python server.py
```

Windows PowerShell:

```powershell
cd src
$env:AI_CENTRAL_LOCAL_URL = "http://localhost:11434/v1"
uv run python server.py
```

Die URL kann mit oder ohne `/v1` bzw. abschließenden Schrägstrich geschrieben
werden; AI Central normalisiert sie zur Basis-URL und ruft darauf
`/v1/models` und `/v1/chat/completions` auf. Wenn der Server ein Bearer-Token
verlangt, setze zusätzlich `AI_CENTRAL_LOCAL_API_KEY`:

```bash
AI_CENTRAL_LOCAL_URL=http://localhost:4000/v1 \
AI_CENTRAL_LOCAL_API_KEY=sk-local \
uv run python server.py
```

Der optionale API-Schlüssel wird aus der Umgebung gelesen, nur als
`Authorization: Bearer`-Header an diesen lokalen Server gesendet und weder im
Tresor gespeichert noch an den Browser weitergegeben.
OpenRouter-Attributions-Header werden nur gesendet, wenn OpenRouter der aktive
Anbieter ist.

Wenn die Überschreibung aktiv ist, zeigen Settings und der Willkommensbildschirm
den Anbieter als **OpenAI-compatible** mit dem konfigurierten Endpunkt. Im
Modellfeld kannst du aus der `/v1/models`-Liste des Servers wählen (oder eine
Modell-ID eingeben). Die Warnung zu Just-in-Time Model Loading von LM Studio
entfällt.

Beachte außerdem:

- Starte den AI-Central-Server neu, nachdem du die Umgebungsvariablen geändert
  hast.
- Das Modell muss Tool-Calling unterstützen oder das Tool-Call-Format von AI
  Central einhalten. Die Tool-Ergebnisse hängen vom Modell und lokalen Server
  ab.
- AI Central legt während der Ersteinrichtung weiterhin den
  Master-Passwort-Tresor an; der experimentelle lokale Endpunkt selbst
  benötigt keinen OpenRouter-Schlüssel.

## Frontend-Entwicklung

Um am Svelte-Frontend zu arbeiten, installiere Node.js 20.19 oder neuer und
npm. Starte das Flask-Backend in einem Terminal:

```bash
cd src
uv run python server.py
```

Öffne in einem zweiten Terminal Vite:

```bash
cd src/web
npm install
npm run dev
```

Öffne <http://localhost:5173>. Vite liefert den Frontend-Quellcode aus und
leitet `/v1`, `/api`, `/tools` und `/environment` an Flask auf Port 8080 weiter.
Diese Entwicklungsumgebung ist vom normalen Python-Befehl oben getrennt.

Um das Frontend zu aktualisieren, das der normale Befehl ausliefert, baue es
aus `src/web`:

```bash
cd src/web
npm run build
```

Der Build ersetzt die generierten Dateien in `src/site/`. Sie sind eingecheckt,
damit die App ohne Node.js funktioniert.

Häufige Prüfungen:

```bash
cd src
uv run ruff check .

cd web
npm run build
```

## Tools und Berechtigungen

Der Assistent hat Zugriff auf diese Tools:

- Datei- und Ordneroperationen innerhalb von `src/workspace/`
- Wetter, Wikipedia und Nachrichten
- Nachschlagewerke für Python, C++, HTML/CSS (MDN) und allgemeine
  Programmierhilfe
- Microsoft-Learn-Dokumentationssuche für Windows-Supportfragen
- Shopify-Liquid-Dokumentationssuche
- Gmail-Postfach durchsuchen, lesen, senden und beantworten (Gmail Read und
  Gmail Send teilen sich einen Backend-Executor)

Dateitools sind standardmäßig auf `src/workspace/` beschränkt. Der Arbeitsordner
wird beim ersten Einsatz eines Dateitools angelegt. Die fünf Schalter unter
**Settings → File Access** steuern Lesen, Schreiben, Auflisten, Löschen und ob
der Assistent einem von dir ausdrücklich genannten Pfad außerhalb des
Arbeitsordners folgen darf. Alle fünf sind standardmäßig eingeschaltet, und der
System-Prompt weist das Modell an, im Arbeitsordner zu bleiben, sofern du keinen
anderen Ort nennst.

### Tool-Berechtigungen

Öffne **Settings → Permissions**, um alle registrierten Tools zu sehen. Tools
sind in aufklappbare Kategorien gruppiert — Communication, Research,
Development und Files & System — und es ist immer nur eine Kategorie geöffnet.
Ein Klick auf eine geöffnete Kategorie schließt sie.

Jedes Tool kann auf **Ask**, **Allow** oder **Deny** gesetzt werden:

- **Ask** ist der Standard und lässt den normalen Bestätigungsablauf des Tools
  zu.
- **Allow** überspringt die Bestätigungsabfrage für dieses Tool.
- **Deny** blockiert das Tool.

Wenn ein Tool im Chat um Freigabe bittet, kannst du **Deny**, **Allow Once**
(nur für diesen Aufruf) oder **Always Allow** (speichert Allow) wählen.
**File Operations** und **Gmail Send** verlangen vor der Ausführung eine
Bestätigung. Wählst du Allow Once, fragt der nächste Aufruf wieder nach. Andere
Tools laufen ohne Abfrage; **Deny** blockiert sie trotzdem.

Die Schaltfläche **Reset tool permissions** unten im Tab Permissions setzt jedes
Tool auf **Ask** zurück und löscht gespeicherte Allow/Deny-Entscheidungen.
Vorher erscheint eine Inline-Warnung mit Bestätigungsschritt.

## Gmail

Gmail ist optional. Suchen und Lesen nutzen den IMAP-Server von Gmail, Senden
und Antworten den SMTP-Server von Gmail. Beide verwenden dasselbe App-Passwort.

1. Aktiviere die Bestätigung in zwei Schritten und den IMAP-Zugriff in deinem
   Google-Konto bzw. in den Gmail-Einstellungen.
2. Erstelle ein Gmail-App-Passwort (nicht dein normales Kontopasswort).
3. Öffne in AI Central **Settings → Services → Gmail** und klicke auf
   **Connect**.
4. Entsperre den Tresor, falls dazu aufgefordert, und gib deine Gmail-Adresse
   und das App-Passwort ein.

Die Anmeldedaten liegen im selben verschlüsselten Tresor wie andere Geheimnisse.
**Disconnect** entfernt die gespeicherten Gmail-Anmeldedaten aus dem Tresor.

Wenn du noch kein Master-Passwort festgelegt hast, wähle eines unter
**Settings → Security**. Der Tresor liegt in `src/tool_data/` und muss nach
einem Server-Neustart entsperrt werden.

## Projektstruktur

```text
.
├── README.md              English (main)
├── docs/
│   ├── imgs/
│   │   └── AI-Central-Demo.png
│   ├── README.nl.md       Dutch translation
│   ├── README.de.md       German translation
│   └── README.es.md       Spanish translation
├── SECURITY.md
└── src/
    ├── server.py          Entry point for the Flask server
    ├── pyproject.toml
    ├── server/            Flask app, provider proxy, vault, and tools
    │   ├── __init__.py    App factory and server startup
    │   ├── config.py      Paths and local endpoint configuration
    │   ├── provider.py    LM Studio, OpenRouter, and experimental override
    │   ├── routes.py      HTTP routes and OpenAI-compatible proxy
    │   ├── vault.py       Encrypted credential vault
    │   ├── tools/         Backend tool implementations
    │   └── db/            Bundled Shopify Liquid reference database
    ├── web/               Svelte frontend source
    │   ├── package.json
    │   └── src/
    │       ├── components/
    │       ├── lib/
    │       └── tools/
    ├── site/              Frontend build output; generated by npm run build
    ├── workspace/         Default file sandbox (created on first file use)
    └── tool_data/         Local settings and the encrypted credential vault
```

Gespräche und UI-Einstellungen liegen im `localStorage` des Browsers.
Modellanfragen laufen über das Flask-Backend auf Port 8080, sodass der Browser
nie direkt mit dem Modellanbieter spricht und API-Schlüssel nie den Browser
erreichen. Nur der aktive Anbieter erhält Chat-Daten; integrierte Tools stellen
ihre eigenen Anfragen an externe Dienste von Flask aus.

```text
Svelte UI
   │  /v1, /api, /tools
   ▼
Flask server :8080 ──► LM Studio :1234 (default local)
   │               ├──► OpenAI-compatible server (experimental override)
   │               ├──► OpenRouter (https://openrouter.ai/api/v1)
   │               └──► Built-in tools (files, docs, weather, Gmail, …)
   └── Conversations stored in browser localStorage
```

## Ein Tool hinzufügen

Jedes Tool hat eine Python-Implementierung und eine Frontend-Registrierung.

1. Füge eine `BaseTool`-Implementierung unter `src/server/tools/` hinzu.
2. Registriere sie in `TOOL_EXECUTORS` in `src/server/tools/__init__.py`.
3. Füge eine passende `tool-*.js`-Registrierung unter `src/web/src/tools/`
   hinzu. Die Frontend-Erkennung übernimmt automatisch
   `src/web/src/main.js`.
4. Füge das weiße SVG-Icon des Tools in `src/web/src/lib/toolIcons.js` hinzu
   sowie Anzeigenamen und Kategorie in `src/web/src/lib/tools.js`.
5. Erwähne das Tool im System-Prompt in `src/web/src/lib/llm.js`.
6. Setze `needsPermission: true` in der Frontend-Registrierung, wenn das Tool
   vor der Ausführung um Freigabe bitten soll.
7. Baue das Frontend aus `src/web` erneut mit `npm run build`.

Tool-Frontends verwenden `callFlaskTool` aus `src/web/src/lib/tools.js` für den
Backend-Aufruf.

## Fehlerbehebung

**LM-Studio-Verbindung schlägt fehl**

- Prüfe, ob der lokale Server läuft.
- Prüfe die Adresse. Standard ist `http://localhost:1234`; ist
  `AI_CENTRAL_LOCAL_URL` in der Umgebung gesetzt, nutzt AI Central diesen
  Endpunkt.
- Lade ein Modell und deaktiviere Just-in-Time Model Loading.

**Ollama oder ein anderer OpenAI-kompatibler Server schlägt fehl**

- Teste den Endpunkt direkt, zum Beispiel
  `curl http://localhost:11434/v1/models`.
- Stelle sicher, dass er sowohl `/v1/models` als auch `/v1/chat/completions`
  unterstützt.
- Setze `AI_CENTRAL_LOCAL_URL` im selben Terminal, in dem du den Server
  startest, und starte den AI-Central-Server danach neu.
- Denk daran, dass eine hosts-Datei den Port nicht ändern kann; nutze die
  Umgebungsvariable oder starte Ollama auf Port 1234.
- Wenn der Server ein Token benötigt, setze `AI_CENTRAL_LOCAL_API_KEY`.

**Tool-Aufrufe funktionieren mit einem eigenen Endpunkt nicht**

- Verwende ein Modell, das Tool-/Function-Calling unterstützt, oder eines, das
  den Tool-Call-Anweisungen im System-Prompt von AI Central folgen kann.
- Prüfe, ob die `/v1/models`-Liste des Servers genau die Modell-ID enthält, die
  du unter **Settings → AI Provider** gewählt hast.

**Port 8080 wird bereits verwendet**

Beende den anderen Prozess, der den Port belegt. Der Port ist in
`src/server/__init__.py` definiert. Wenn du ihn änderst, aktualisiere auch den
Vite-Dev-Proxy in `src/web/vite.config.js`.

**Die Seite ist nach einem Update leer**

Baue das Frontend neu:

```bash
cd src/web
npm install
npm run build
```

**Der Tresor ist gesperrt**

Öffne die Entsperrungsabfrage (oder **Settings → Security**) und gib dein
Master-Passwort ein. Damit werden OpenRouter-Schlüssel und Gmail-Anmeldedaten
gemeinsam entsperrt. Wenn du den Tresor erst nach einem Upgrade eingerichtet
hast, werden alte verschlüsselte Anmeldedaten automatisch importiert, sofern du
dasselbe Master-Passwort verwendest; andernfalls gib sie erneut in Settings
ein.

Siehe [SECURITY.md](../SECURITY.md) für Hinweise zum Melden von
Sicherheitsproblemen.
