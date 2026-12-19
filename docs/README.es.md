# AI Central

<p align="center">
  <a href="../README.md"><img src="https://img.shields.io/badge/English-555555?style=for-the-badge" alt="English"></a>
  <a href="README.nl.md"><img src="https://img.shields.io/badge/Nederlands-555555?style=for-the-badge" alt="Nederlands"></a>
  <a href="README.de.md"><img src="https://img.shields.io/badge/Deutsch-555555?style=for-the-badge" alt="Deutsch"></a>
  <a href="README.es.md"><img src="https://img.shields.io/badge/Espa%C3%B1ol-1f6feb?style=for-the-badge" alt="Español"></a>
</p>

AI Central es una pequeña aplicación de chat local-first para hablar con un
modelo de IA y permitirle usar herramientas. Funciona con un modelo en LM
Studio, con un modelo alojado a través de OpenRouter o, de forma experimental,
con cualquier servidor compatible con OpenAI como Ollama.

La aplicación consta de una interfaz Svelte con un backend Flask. Las
herramientas pueden leer y escribir archivos, consultar documentación y
noticias, obtener el tiempo, buscar en Wikipedia, trabajar con la referencia
de Shopify Liquid y leer o enviar correo de Gmail. Las acciones de las
herramientas se muestran en el chat, y las operaciones sensibles se pueden
controlar desde el panel de permisos.

## Demostración

![Pantalla de inicio de AI Central](imgs/AI-Central-Demo.png)

La pantalla de inicio de AI Central: lista de conversaciones a la izquierda, un
saludo local rotativo y el cuadro de mensaje.

## Ejecutar la aplicación

### Requisitos

- Python 3.14 o superior
- [uv](https://docs.astral.sh/uv/)
- LM Studio con un modelo descargado, **o** una clave de API de OpenRouter,
  **o** (experimental) un servidor local compatible con OpenAI

Para el uso normal no necesitas Node.js ni npm. El frontend compilado está
incluido en el repositorio. Desde la raíz del repositorio, instala las
dependencias de Python e inicia el servidor:

```bash
cd src
uv sync
uv run python server.py
```

El servidor abre <http://localhost:8080> en tu navegador. Pulsa `Ctrl+C` para
detenerlo.

El servidor escucha en `0.0.0.0:8080` y no tiene su propia pantalla de inicio de
sesión, por lo que otros dispositivos de tu red pueden acceder a él mientras
esté en marcha. Úsalo en una red de confianza y mantenlo detrás del
cortafuegos si no quieres eso.

## Configuración inicial y proveedores

La primera vez que abras AI Central, elige LM Studio u OpenRouter y crea una
contraseña maestra para la caja fuerte cifrada de credenciales. Si eliges
OpenRouter, introduce tu clave de API durante la configuración; AI Central la
guarda en la caja fuerte y usa OpenRouter en lugar de comprobar LM Studio. La
pantalla de conversación se abre cuando termina la configuración. Tras
reiniciar el servidor, desbloquea la caja fuerte una vez con tu contraseña
maestra.

Para usar LM Studio, configúralo así:

1. Descarga y carga un modelo.
2. Abre la pestaña Developer o Local Server.
3. Inicia el servidor en `http://localhost:1234`.
4. Desactiva Just-in-Time Model Loading. AI Central necesita saber qué modelo
   está cargado realmente.

No necesitas activar CORS. Las peticiones a LM Studio pasan por el servidor
Flask.

Para cambiar de proveedor más adelante, abre el panel de ajustes de AI Central
y elige **AI Provider**. Todas las credenciales guardadas comparten la misma
caja fuerte cifrada, protegida por la contraseña maestra que creaste en la
configuración inicial. Con LM Studio, el modelo cargado se selecciona
automáticamente; con OpenRouter puedes buscar en la lista de modelos y elegir
un ID de modelo. El modelo de OpenRouter elegido se recuerda en el navegador.

## Experimental: Ollama y otros servidores compatibles con OpenAI

Puedes apuntar el espacio de proveedor local de AI Central a Ollama, vLLM,
llama.cpp, LiteLLM u otro servidor que implemente los puntos de acceso
compatibles con OpenAI `GET /v1/models` y `POST /v1/chat/completions`. Esta
ruta es experimental y no se ha probado en producción; se verificó con un
servidor simulado compatible con OpenAI, no con una instalación real de
Ollama.

> **Nota:** La compatibilidad con Ollama y servidores compatibles con OpenAI
> sigue siendo experimental. Si no te funciona o necesitas cambiar alguna
> variable de entorno o cómo se enrutan las peticiones,
> [abre un issue en GitHub](https://github.com/ohusq/AI-Central/issues) y lo
> arreglaré lo antes posible.

### Por qué el archivo hosts no puede hacer esto

Un archivo hosts solo asigna nombres de host a direcciones IP. No puede
cambiar puertos, así que no puede redirigir `http://localhost:1234` a
`http://localhost:11434`. Hay dos alternativas prácticas:

1. **Ejecutar Ollama en el puerto 1234** para que funcione la URL local
   predeterminada de AI Central:

   ```bash
   OLLAMA_HOST=127.0.0.1:1234 ollama serve
   ```

   En Windows PowerShell:

   ```powershell
   $env:OLLAMA_HOST = "127.0.0.1:1234"
   ollama serve
   ```

   Detén primero el servidor local de LM Studio si ya está usando el puerto
   1234.

2. **Dejar Ollama en su puerto normal y decirle a AI Central dónde está** con
   la variable de entorno `AI_CENTRAL_LOCAL_URL`. Esta es la opción
   recomendada.

### Apuntar AI Central a un punto de acceso local personalizado

Linux y macOS:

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

La URL se puede escribir con o sin `/v1` o barra final; AI Central la normaliza
a la URL base y llama a `/v1/models` y `/v1/chat/completions` en ella. Si el
servidor requiere un token bearer, configura también
`AI_CENTRAL_LOCAL_API_KEY`:

```bash
AI_CENTRAL_LOCAL_URL=http://localhost:4000/v1 \
AI_CENTRAL_LOCAL_API_KEY=sk-local \
uv run python server.py
```

La clave de API opcional se lee del entorno, se envía solo a ese servidor local
como cabecera `Authorization: Bearer` y nunca se guarda en la caja fuerte ni se
envía al navegador. Las cabeceras de atribución de OpenRouter solo se envían
cuando OpenRouter es el proveedor activo.

Cuando la anulación está configurada, Settings y la pantalla de bienvenida
muestran el proveedor como **OpenAI-compatible** con el punto de acceso
configurado, y el campo de modelo te permite elegir de la lista `/v1/models`
del servidor (o escribir un ID de modelo). Se omite la advertencia de
Just-in-Time Model Loading de LM Studio.

Ten en cuenta lo siguiente:

- Reinicia el servidor de AI Central después de cambiar las variables de
  entorno.
- El modelo debe admitir llamadas a herramientas o seguir el formato de llamada
  a herramientas de AI Central. Los resultados de las herramientas varían según
  el modelo y el servidor local.
- AI Central sigue creando su caja fuerte con contraseña maestra durante la
  configuración inicial; el punto de acceso local experimental en sí no
  requiere una clave de OpenRouter.

## Desarrollo del frontend

Para trabajar en el frontend de Svelte, instala Node.js 20.19 o superior y npm.
Inicia el backend Flask en una terminal:

```bash
cd src
uv run python server.py
```

En otra terminal, inicia Vite:

```bash
cd src/web
npm install
npm run dev
```

Abre <http://localhost:5173>. Vite sirve el código fuente del frontend y
reenvía `/v1`, `/api`, `/tools` y `/environment` a Flask en el puerto 8080.
Esta configuración de desarrollo es independiente del comando Python de uso
normal anterior.

Para actualizar el frontend que sirve el comando de uso normal, compílalo desde
`src/web`:

```bash
cd src/web
npm run build
```

La compilación reemplaza los archivos generados en `src/site/`, que están
incluidos en el repositorio para que la aplicación funcione sin Node.js.

Comprobaciones habituales:

```bash
cd src
uv run ruff check .

cd web
npm run build
```

## Herramientas y permisos

El asistente tiene acceso a estas herramientas:

- operaciones de archivos y carpetas dentro de `src/workspace/`
- tiempo, Wikipedia y noticias
- referencias de Python, C++, HTML/CSS (MDN) y ayuda general de programación
- búsqueda en la documentación de Microsoft Learn para preguntas de soporte de
  Windows
- búsqueda en la documentación de Shopify Liquid
- buscar, leer, enviar y responder correo de Gmail (Gmail Read y Gmail Send
  comparten un mismo ejecutor en el backend)

Las herramientas de archivos están limitadas por defecto a `src/workspace/`. La
carpeta de trabajo se crea la primera vez que se usa una herramienta de
archivos. Los cinco interruptores de **Settings → File Access** controlan leer,
escribir, listar, eliminar y si el asistente puede seguir una ruta externa que
hayas nombrado explícitamente. Los cinco están activados por defecto, y el
prompt del sistema indica al modelo que permanezca dentro de la carpeta de
trabajo salvo que nombres otra ubicación.

### Permisos de herramientas

Abre **Settings → Permissions** para revisar todas las herramientas registradas.
Las herramientas se agrupan en categorías desplegables — Communication,
Research, Development y Files & System — y solo se expande una categoría a la
vez. Al hacer clic en una categoría abierta se cierra.

Cada herramienta se puede configurar en **Ask**, **Allow** o **Deny**:

- **Ask** es la opción predeterminada y permite que se ejecute el flujo normal
  de confirmación de la herramienta.
- **Allow** omite la petición de confirmación para esa herramienta.
- **Deny** bloquea la herramienta.

Cuando una herramienta pide aprobación en el chat, puedes elegir **Deny**,
**Allow Once** (solo para esa llamada) o **Always Allow** (guarda Allow).
**File Operations** y **Gmail Send** piden confirmación antes de ejecutarse. Si
eliges Allow Once, la siguiente llamada volverá a preguntar. Las demás
herramientas se ejecutan sin preguntar; **Deny** sí las bloquea.

El botón **Reset tool permissions** al final de la pestaña Permissions devuelve
todas las herramientas a **Ask** y borra las elecciones Allow/Deny guardadas.
Antes muestra una advertencia en línea con un paso de confirmación.

## Gmail

Gmail es opcional. La búsqueda y la lectura usan el servidor IMAP de Gmail, y
el envío y las respuestas usan el servidor SMTP de Gmail. Ambos usan la misma
contraseña de aplicación.

1. Activa la verificación en dos pasos y el acceso IMAP en tu cuenta de Google
   y en los ajustes de Gmail.
2. Crea una contraseña de aplicación de Gmail (no tu contraseña normal).
3. Abre **Settings → Services → Gmail** en AI Central y haz clic en
   **Connect**.
4. Desbloquea la caja fuerte si se solicita e introduce tu dirección de Gmail
   y la contraseña de aplicación.

Las credenciales se guardan en la misma caja fuerte cifrada que el resto de
secretos. **Disconnect** elimina las credenciales de Gmail guardadas de la caja
fuerte.

Si aún no has creado una contraseña maestra, elige una en
**Settings → Security**. La caja fuerte está en `src/tool_data/` y debe
desbloquearse después de reiniciar el servidor.

## Estructura del proyecto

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

Las conversaciones y preferencias de la interfaz se guardan en el `localStorage`
del navegador. Las peticiones al modelo pasan por el backend Flask en el puerto
8080, de modo que el navegador nunca habla directamente con el proveedor del
modelo y las claves de API nunca llegan al navegador. Solo el proveedor activo
recibe los datos del chat; las herramientas integradas hacen sus propias
peticiones a servicios externos desde Flask.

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

## Añadir una herramienta

Cada herramienta tiene una implementación en Python y un registro en el
frontend.

1. Añade una implementación de `BaseTool` en `src/server/tools/`.
2. Regístrala en `TOOL_EXECUTORS` en `src/server/tools/__init__.py`.
3. Añade un registro `tool-*.js` correspondiente en `src/web/src/tools/`. El
   descubrimiento en el frontend lo hace automáticamente
   `src/web/src/main.js`.
4. Añade el icono SVG blanco de la herramienta en
   `src/web/src/lib/toolIcons.js`, además de su nombre visible y categoría en
   `src/web/src/lib/tools.js`.
5. Menciona la herramienta en el prompt del sistema en
   `src/web/src/lib/llm.js`.
6. Establece `needsPermission: true` en el registro del frontend si la
   herramienta debe pedir aprobación antes de ejecutarse.
7. Vuelve a compilar el frontend desde `src/web` con `npm run build`.

Los frontends de las herramientas usan `callFlaskTool` de
`src/web/src/lib/tools.js` para la llamada al backend.

## Solución de problemas

**Falla la conexión con LM Studio**

- Comprueba que el servidor local esté en marcha.
- Comprueba la dirección. La predeterminada es `http://localhost:1234`; si
  `AI_CENTRAL_LOCAL_URL` está definida en el entorno, AI Central usa ese punto
  de acceso.
- Carga un modelo y desactiva Just-in-Time Model Loading.

**Falla Ollama u otro servidor compatible con OpenAI**

- Prueba el punto de acceso directamente, por ejemplo
  `curl http://localhost:11434/v1/models`.
- Asegúrate de que implementa tanto `/v1/models` como `/v1/chat/completions`.
- Define `AI_CENTRAL_LOCAL_URL` en la misma terminal desde la que inicias el
  servidor y reinicia después el servidor de AI Central.
- Recuerda que un archivo hosts no puede cambiar el puerto; usa la variable de
  entorno o ejecuta Ollama en el puerto 1234.
- Si el servidor necesita un token, define `AI_CENTRAL_LOCAL_API_KEY`.

**Las llamadas a herramientas no funcionan con un punto de acceso personalizado**

- Usa un modelo que admita llamadas a herramientas/funciones, o uno que pueda
  seguir las instrucciones de llamada a herramientas del prompt del sistema de
  AI Central.
- Comprueba que la lista `/v1/models` del servidor incluye exactamente el ID
  de modelo seleccionado en **Settings → AI Provider**.

**El puerto 8080 ya está en uso**

Detén el otro proceso que está usando el puerto. El puerto se define en
`src/server/__init__.py`. Si lo cambias, actualiza también el proxy de
desarrollo de Vite en `src/web/vite.config.js`.

**La página queda en blanco tras una actualización**

Vuelve a compilar el frontend:

```bash
cd src/web
npm install
npm run build
```

**La caja fuerte está bloqueada**

Abre el aviso de desbloqueo (o **Settings → Security**) e introduce tu
contraseña maestra. Desbloquea juntos la clave de OpenRouter y las credenciales
de Gmail. Si configuraste la caja fuerte después de actualizar, las credenciales
cifradas antiguas se importan automáticamente si usas la misma contraseña
maestra; si no, vuelve a introducirlas en Settings.

Consulta [SECURITY.md](../SECURITY.md) para saber cómo informar de un problema de
seguridad.
