# AI Central

<p align="center">
  <a href="../README.md"><img src="https://img.shields.io/badge/English-555555?style=for-the-badge" alt="English"></a>
  <a href="README.nl.md"><img src="https://img.shields.io/badge/Nederlands-1f6feb?style=for-the-badge" alt="Nederlands"></a>
  <a href="README.de.md"><img src="https://img.shields.io/badge/Deutsch-555555?style=for-the-badge" alt="Deutsch"></a>
  <a href="README.es.md"><img src="https://img.shields.io/badge/Espa%C3%B1ol-555555?style=for-the-badge" alt="Español"></a>
</p>

AI Central is een kleine local-first chatapp om met een AI-model te praten en
het tools te laten gebruiken. Het werkt met een model in LM Studio, met een
gehost model via OpenRouter, of — experimenteel — met elke OpenAI-compatibele
server zoals Ollama.

De app is een Svelte-interface met een Flask-backend. Tools kunnen bestanden
lezen en schrijven, documentatie en nieuws ophalen, weer opzoeken, Wikipedia
doorzoeken, met de Shopify Liquid-referentie werken en Gmail lezen of
verzenden. Toolacties worden in de chat getoond en gevoelige bewerkingen kun
je beheren via het machtigingenpaneel.

## Demo

![AI Central startscherm](imgs/AI-Central-Demo.png)

Het startscherm van AI Central: de gesprekslijst links, een wisselende lokale
begroeting en het berichtvak.

## De app starten

### Vereisten

- Python 3.14 of nieuwer
- [uv](https://docs.astral.sh/uv/)
- LM Studio met een gedownload model, **of** een OpenRouter-API-sleutel,
  **of** (experimenteel) een lokale OpenAI-compatibele server

Voor normaal gebruik heb je geen Node.js of npm nodig. De gebouwde frontend
staat in de repository. Installeer vanuit de repositoryroot de
Python-afhankelijkheden en start de server:

```bash
cd src
uv sync
uv run python server.py
```

De server opent <http://localhost:8080> in je browser. Druk op `Ctrl+C` om te
stoppen.

De server luistert op `0.0.0.0:8080` en heeft geen eigen inlogscherm, dus
andere apparaten op je netwerk kunnen hem bereiken zolang hij draait. Gebruik
hem op een vertrouwd netwerk en houd hem achter je firewall als je dat niet
wilt.

## Eerste installatie en providers

Bij de eerste start van AI Central kies je LM Studio of OpenRouter en maak je
een hoofdwachtwoord voor de versleutelde kluis met inloggegevens. Kies je
OpenRouter, vul dan tijdens de installatie je API-sleutel in; AI Central slaat
die op in de kluis en gebruikt OpenRouter in plaats van LM Studio te
controleren. Het gespreksscherm opent zodra de installatie klaar is. Na een
herstart van de server ontgrendel je de kluis één keer met je
hoofdwachtwoord.

LM Studio stel je als volgt in:

1. Download een model en laad het.
2. Open het tabblad Developer of Local Server.
3. Start de server op `http://localhost:1234`.
4. Schakel Just-in-Time Model Loading uit. AI Central moet weten welk model
   daadwerkelijk geladen is.

Je hoeft CORS niet in te schakelen. Verzoeken naar LM Studio lopen via de
Flask-server.

Om later van provider te wisselen, open je het instellingenpaneel van AI
Central en kies je **AI Provider**. Alle opgeslagen inloggegevens delen dezelfde
versleutelde kluis, beveiligd met het hoofdwachtwoord dat je bij de eerste
installatie hebt gekozen. Bij LM Studio wordt het geladen model automatisch
geselecteerd; bij OpenRouter kun je de modellenlijst doorzoeken en een
model-ID kiezen. Je gekozen OpenRouter-model wordt in de browser onthouden.

## Experimenteel: Ollama en andere OpenAI-compatibele servers

Je kunt de lokale providersleuf van AI Central naar Ollama, vLLM, llama.cpp,
LiteLLM of een andere server wijzen die de OpenAI-compatibele endpoints
`GET /v1/models` en `POST /v1/chat/completions` ondersteunt. Dit is
experimenteel en niet in productie getest; het is gecontroleerd tegen een
nagebootste OpenAI-compatibele server, niet tegen een echte
Ollama-installatie.

> **Let op:** De ondersteuning voor Ollama en OpenAI-compatibele servers is nog
> experimenteel. Werkt het niet bij je, of heb je een wijziging nodig aan een
> omgevingsvariabele of hoe verzoeken worden gerouteerd,
> [open dan een GitHub-issue](https://github.com/ohusq/AI-Central/issues); ik
> los het zo snel mogelijk op.

### Waarom het hosts-bestand dit niet kan

Een hosts-bestand koppelt alleen hostnamen aan IP-adressen. Het kan geen
poorten wijzigen en dus niet `http://localhost:1234` naar
`http://localhost:11434` omleiden. Er zijn twee praktische alternatieven:

1. **Start Ollama op poort 1234** zodat de standaard lokale URL van AI Central
   werkt:

   ```bash
   OLLAMA_HOST=127.0.0.1:1234 ollama serve
   ```

   Op Windows PowerShell:

   ```powershell
   $env:OLLAMA_HOST = "127.0.0.1:1234"
   ollama serve
   ```

   Stop eerst Local Server van LM Studio als die poort 1234 al gebruikt.

2. **Laat Ollama op de normale poort draaien en vertel AI Central waar hij
   staat** via de omgevingsvariabele `AI_CENTRAL_LOCAL_URL`. Dit is de
   aanbevolen optie.

### AI Central naar een eigen lokaal eindpunt wijzen

Linux en macOS:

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

Je kunt de URL met of zonder `/v1` of afsluitende slash schrijven; AI Central
normaliseert hem naar de basis-URL en roept daar `/v1/models` en
`/v1/chat/completions` aan. Als de server een bearer-token vereist, stel je
ook `AI_CENTRAL_LOCAL_API_KEY` in:

```bash
AI_CENTRAL_LOCAL_URL=http://localhost:4000/v1 \
AI_CENTRAL_LOCAL_API_KEY=sk-local \
uv run python server.py
```

De optionele API-sleutel wordt uit de omgeving gelezen, alleen naar die lokale
server gestuurd als `Authorization: Bearer`-header en nooit in de kluis
opgeslagen of naar de browser gestuurd. OpenRouter-attributieheaders worden
alleen verstuurd als OpenRouter de actieve provider is.

Als de override is ingesteld, tonen Settings en het welkomstscherm de provider
als **OpenAI-compatible** met het ingestelde eindpunt. In het modelveld kun je
kiezen uit de `/v1/models`-lijst van de server (of een model-ID typen). De
waarschuwing over Just-in-Time Model Loading van LM Studio wordt overgeslagen.

Houd rekening met het volgende:

- Herstart de AI Central-server nadat je de omgevingsvariabelen hebt gewijzigd.
- Het model moet tool-calling ondersteunen of het tool-callformaat van AI
  Central volgen. Toolresultaten verschillen per model en lokale server.
- AI Central maakt tijdens de eerste installatie nog steeds de kluis met
  hoofdwachtwoord aan; het experimentele lokale eindpunt zelf vereist geen
  OpenRouter-sleutel.

## Frontendontwikkeling

Om aan de Svelte-frontend te werken, installeer je Node.js 20.19 of nieuwer en
npm. Start de Flask-backend in één terminal:

```bash
cd src
uv run python server.py
```

Start in een andere terminal Vite:

```bash
cd src/web
npm install
npm run dev
```

Open <http://localhost:5173>. Vite serveert de frontendbron en stuurt `/v1`,
`/api`, `/tools` en `/environment` door naar Flask op poort 8080. Deze
ontwikkelopstelling staat los van het gewone Python-commando hierboven.

Om de frontend bij te werken die door het gewone commando wordt geserveerd,
bouw je hem vanuit `src/web`:

```bash
cd src/web
npm run build
```

De build vervangt de gegenereerde bestanden in `src/site/`; die zijn gecommit
zodat de app zonder Node.js werkt.

Veelgebruikte controles:

```bash
cd src
uv run ruff check .

cd web
npm run build
```

## Tools en machtigingen

De assistent heeft toegang tot deze tools:

- bestands- en mapbewerkingen binnen `src/workspace/`
- weer, Wikipedia en nieuws
- naslagwerken voor Python, C++, HTML/CSS (MDN) en algemene programmeerhulp
- Microsoft Learn-documentatie voor Windows-ondersteuningsvragen
- Shopify Liquid-documentatie
- Gmail-inbox doorzoeken, lezen, verzenden en beantwoorden (Gmail Read en
  Gmail Send delen één backend-uitvoerder)

Bestandstools zijn standaard beperkt tot `src/workspace/`. De werkmap wordt
aangemaakt zodra je voor het eerst een bestandstool gebruikt. De vijf
schakelaars onder **Settings → File Access** regelen lezen, schrijven, tonen,
verwijderen en of de assistent een pad buiten de werkmap mag volgen dat je
expliciet hebt genoemd. Alle vijf staan standaard aan, en de systeemprompt
zegt tegen het model dat het binnen de werkmap moet blijven tenzij je een
andere locatie noemt.

### Toolmachtigingen

Open **Settings → Permissions** om alle geregistreerde tools te bekijken. Tools
zijn gegroepeerd in uitklapbare categorieën — Communication, Research,
Development en Files & System — en er is altijd maar één categorie tegelijk
open. Klik op een open categorie om deze te sluiten.

Elke tool kun je instellen op **Ask**, **Allow** of **Deny**:

- **Ask** is de standaard en laat de normale bevestigingsstroom van de tool
  lopen.
- **Allow** slaat de bevestigingsvraag voor die tool over.
- **Deny** blokkeert de tool.

Als een tool in de chat om goedkeuring vraagt, kun je **Deny**, **Allow Once**
(alleen voor die aanroep) of **Always Allow** (slaat Allow op) kiezen.
**File Operations** en **Gmail Send** vragen om bevestiging voordat ze draaien.
Kies je Allow Once, dan vraagt de volgende aanroep weer om toestemming. Andere
tools draaien zonder vraag; **Deny** blokkeert ze wel.

De knop **Reset tool permissions** onderaan het tabblad Permissions zet elke
tool terug naar **Ask** en wist opgeslagen Allow/Deny-keuzes. Je krijgt eerst
een waarschuwing inline met een bevestigingsstap.

## Gmail

Gmail is optioneel. Zoeken en lezen gebruiken de IMAP-server van Gmail;
verzenden en beantwoorden gebruiken de SMTP-server van Gmail. Beide gebruiken
hetzelfde app-wachtwoord.

1. Schakel tweestapsverificatie en IMAP-toegang in via je Google-account en de
   Gmail-instellingen.
2. Maak een Gmail-app-wachtwoord aan (niet je gewone wachtwoord).
3. Open **Settings → Services → Gmail** in AI Central en klik op **Connect**.
4. Ontgrendel de kluis als daarom wordt gevraagd en vul je Gmail-adres en
   app-wachtwoord in.

De inloggegevens staan in dezelfde versleutelde kluis als andere geheimen.
**Disconnect** verwijdert de opgeslagen Gmail-inloggegevens uit de kluis.

Als je nog geen hoofdwachtwoord hebt ingesteld, kies je er een onder
**Settings → Security**. De kluis staat in `src/tool_data/` en moet na een
herstart van de server worden ontgrendeld.

## Projectstructuur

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

Gesprekken en UI-voorkeuren staan in de `localStorage` van de browser.
Modelverzoeken lopen via de Flask-backend op poort 8080, zodat de browser nooit
rechtstreeks met de modelprovider praat en API-sleutels de browser nooit
bereiken. Alleen de actieve provider krijgt chatgegevens; ingebouwde tools doen
vanaf Flask hun eigen verzoeken naar externe diensten.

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

## Een tool toevoegen

Elke tool heeft een Python-implementatie en een frontendregistratie.

1. Voeg een `BaseTool`-implementatie toe onder `src/server/tools/`.
2. Registreer deze in `TOOL_EXECUTORS` in `src/server/tools/__init__.py`.
3. Voeg een bijbehorende `tool-*.js`-registratie toe onder
   `src/web/src/tools/`. De frontend-detectie gebeurt automatisch via
   `src/web/src/main.js`.
4. Voeg het witte SVG-icoon van de tool toe in
   `src/web/src/lib/toolIcons.js`, plus de weergavenaam en categorie in
   `src/web/src/lib/tools.js`.
5. Noem de tool in de systeemprompt in `src/web/src/lib/llm.js`.
6. Zet `needsPermission: true` in de frontendregistratie als de tool vóór
   uitvoering om goedkeuring moet vragen.
7. Bouw de frontend opnieuw vanuit `src/web` met `npm run build`.

Frontends van tools gebruiken `callFlaskTool` uit `src/web/src/lib/tools.js`
voor de backend-aanroep.

## Probleemoplossing

**Verbinding met LM Studio mislukt**

- Controleer of de lokale server draait.
- Controleer het adres. Standaard is dat `http://localhost:1234`; staat
  `AI_CENTRAL_LOCAL_URL` in de omgeving, dan gebruikt AI Central dat eindpunt.
- Laad een model en schakel Just-in-Time Model Loading uit.

**Ollama of een andere OpenAI-compatibele server mislukt**

- Test het eindpunt direct, bijvoorbeeld
  `curl http://localhost:11434/v1/models`.
- Zorg dat het zowel `/v1/models` als `/v1/chat/completions` ondersteunt.
- Stel `AI_CENTRAL_LOCAL_URL` in dezelfde terminal in als waarmee je de server
  start en herstart daarna de AI Central-server.
- Onthoud dat een hosts-bestand de poort niet kan wijzigen; gebruik de
  omgevingsvariabele of start Ollama op poort 1234.
- Heeft de server een token nodig, stel dan `AI_CENTRAL_LOCAL_API_KEY` in.

**Tool-calls werken niet met een eigen eindpunt**

- Gebruik een model dat tool/function calling ondersteunt, of een model dat de
  tool-callinstructies in de systeemprompt van AI Central kan volgen.
- Controleer of de `/v1/models`-lijst van de server de exacte model-ID bevat
  die je bij **Settings → AI Provider** hebt gekozen.

**Poort 8080 is al in gebruik**

Stop het andere proces dat de poort gebruikt. De poort staat in
`src/server/__init__.py`. Als je hem wijzigt, werk dan ook de
Vite-ontwikkelproxy bij in `src/web/vite.config.js`.

**De pagina is leeg na een update**

Bouw de frontend opnieuw:

```bash
cd src/web
npm install
npm run build
```

**De kluis is vergrendeld**

Open de ontgrendelingsvraag (of **Settings → Security**) en vul je
hoofdwachtwoord in. Daarmee worden de OpenRouter-sleutel en Gmail-inloggegevens
samen ontgrendeld. Heb je de kluis pas na een upgrade ingesteld, dan worden
oude versleutelde inloggegevens automatisch geïmporteerd als je hetzelfde
hoofdwachtwoord gebruikt; anders vul je ze opnieuw in via Settings.

Zie [SECURITY.md](../SECURITY.md) voor het melden van een beveiligingsprobleem.
