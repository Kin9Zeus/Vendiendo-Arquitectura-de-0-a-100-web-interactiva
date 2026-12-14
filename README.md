<div align="center">

<img src="docs/banner.png" alt="Vendiendo arquitectura de 0 a 100 — Sebastián Arias Duque · Arquitectura Disruptiva, Tomo 01" width="100%" />

### Sitio web interactivo del libro · Editorial UVA

*Estrategias reales en un mundo y gremio que se sofoca económicamente por no tener un método.*

**[▶ Ver la vista previa en vivo](https://kin9zeus.github.io/Vendiendo-Arquitectura-de-0-a-100-web-interactiva/)**

![Astro](https://img.shields.io/badge/Astro-7-6f3ff0?style=flat-square&logo=astro&logoColor=c6f134)
![GSAP](https://img.shields.io/badge/GSAP-ScrollTrigger_·_SplitText-6f3ff0?style=flat-square&logo=greensock&logoColor=c6f134)
![Node.js](https://img.shields.io/badge/Node.js-22-6f3ff0?style=flat-square&logo=nodedotjs&logoColor=c6f134)
![Docker](https://img.shields.io/badge/Docker-multi--stage-6f3ff0?style=flat-square&logo=docker&logoColor=c6f134)
![Railway](https://img.shields.io/badge/Deploy-Railway-6f3ff0?style=flat-square&logo=railway&logoColor=c6f134)
![Gemini](https://img.shields.io/badge/Gemini-RAG-6f3ff0?style=flat-square&logo=googlegemini&logoColor=c6f134)
![CSP](https://img.shields.io/badge/CSP-hash--based-6f3ff0?style=flat-square&logoColor=c6f134)
![Tests](https://img.shields.io/badge/tests-node%3Atest-6f3ff0?style=flat-square&logo=nodedotjs&logoColor=c6f134)
[![Vista previa](https://github.com/Kin9Zeus/Vendiendo-Arquitectura-de-0-a-100-web-interactiva/actions/workflows/pages.yml/badge.svg)](https://github.com/Kin9Zeus/Vendiendo-Arquitectura-de-0-a-100-web-interactiva/actions/workflows/pages.yml)

</div>

---

## El proyecto

**Vendiendo arquitectura de 0 a 100** es el primer tomo de la colección *Arquitectura Disruptiva* del arquitecto **Sebastián Arias Duque**, fundador de UVA Arquitectura (Pereira, Colombia). El libro enseña lo que la academia omite: cómo abrir una oficina, cotizar para que te aprueben, presupuestar una obra con APU, pagar a un contratista con actas de corte, firmar el contrato correcto, cobrar la visualización, hacer mercadeo y administrar el dinero de una práctica de arquitectura.

Este repositorio contiene su **sitio oficial**. La 2.ª edición (diciembre de 2026) cambió por completo la identidad del libro —pósters planos de color saturado, titulares de grotesca negra, un resaltador amarillo que sube por líneas, la regla de página y una ilustración isométrica por capítulo—; la web **toma esas mismas ilustraciones del libro, las anima y las usa como interfaz**.

**Objetivo del sitio:** que arquitectos, diseñadores, constructores y estudiantes de Latinoamérica entiendan en un minuto qué resuelve el libro, confíen en quien lo escribió y lo pidan.

<div align="center">
<img src="docs/screenshots/hero.png" alt="Portada del sitio: la cubierta del libro cobra vida — título blanco sobre violeta, el autor con casco verde limón y la etiqueta «de 0 a 100» colgando de su dedo" width="100%" />
</div>

---

## Concepto de diseño

> **El libro es la interfaz.**
> Cada capítulo del libro abre con un póster ilustrado: una frase del autor, un dibujo plano y un código QR a su video. La web los conserva como piezas vivas: las ilustraciones salen del PDF de imprenta, las frases son texto real y el QR se convierte en un botón ▶ al momento exacto del video.

<img src="docs/palette.png" alt="Paleta del libro: violeta, azul, rojo, amarillo, crema, lima, rosa, verde, cielo, gris y tinta" width="100%" />

| Token | Color | De dónde sale |
|---|---|---|
| Violeta | `#6F3FF0` | Cubierta y contraportada |
| Azul | `#1F1FDF` | Fondo de pósters y número de capítulos impares |
| Rojo | `#FF2912` | Fondo de pósters, el guion bajo «_» y los números de capítulo |
| Amarillo · Crema | `#FFE600` · `#FFF7CC` | Resaltador de titulares y fondos de póster |
| Lima | `#C6F134` | Casco, etiqueta «de 0 a 100» y llamadas a la acción |
| Verde · Rosa · Cielo · Gris | `#14692F` · `#FFB9AB` · `#7EDBFF` · `#D9D9D4` | Pósters de capítulos |
| Tinta | `#0D0D0D` | Banda de la portada y sombras duras |

- **Tipografía:** Inter Tight (titulares muy apretados, el equivalente libre de la Helvetica Neue del libro) + Lora itálica (la voz editorial de las citas). Autoalojadas.
- **El resaltador:** los titulares se pintan por líneas sobre cajas de color escalonadas, como en los pósters del libro, y se animan de izquierda a derecha.
- **La regla de página:** el margen derecho lleva la regla de las páginas del libro; su marcador rojo recorre de 0 a 100 mientras lees.
- **Sombra dura y formato etiqueta:** botones y tarjetas llevan la sombra plana de las ilustraciones.
- **Ilustraciones vivas:** el rascacielos de la portada interior crece edificio a edificio, la escalera de 0 a 100 se construye mientras una figura la sube, la balanza del epígrafe se mece y la etiqueta cuelga del dedo del autor.

---

## Recorrido

| # | Sección | Qué ocurre |
|---|---|---|
| 0 | **Precarga** | Un contador lima recorre `000 → 100_` sobre violeta (solo al llegar desde fuera del sitio). |
| 1 | **Portada viva** | El título sube línea a línea, el autor aparece, el globo «Este fue mi secreto.» salta y la etiqueta se mece colgada de su dedo; el puntero mueve capas con profundidad. |
| 2 | **0 → 100** | La ciudad de la página 3 del libro se fija y **crece edificio por edificio** con el scroll, con un contador de 000 a 100. |
| 3 | **Frases que cuestan plata** | Galería horizontal de 16 pósters del libro, con la cita escrita como texto y un ▶ al minuto exacto del video; en móvil es un carrusel táctil. |
| 4 | **Lo que encontrarás** | Nueve páginas que se apilan, una por tema, con el póster de su capítulo. |
| 5 | **La escalera de 0 a 100** | Capítulo 17: los escalones se construyen, una figura trepa y el nivel financiero activo se enciende. |
| 6 | **Epígrafe** | La balanza entre dos casas se mece y la frase se enciende palabra a palabra. |
| 7 | **Este libro también responde** | El asistente con IA; cada capítulo impreso trae un QR que abre el chat de ese capítulo. |
| 8 | **Índice** | El índice impreso (filetes, «CAPÍTULO 6» en versalitas rojas); al pasar por una fila asoma su póster. |
| 9 | **Autor, curso incluido, ficha y preguntas** | Sticker del autor, libro 3D que gira con el scroll y acordeón accesible. |
| 10 | **Cierre** | La contraportada: «Nadie nos enseñó a vender arquitectura.» |

Además: **21 páginas de capítulo** (los 19 más el 7A y el 7B), cada una abierta con su póster, un índice completo con resúmenes, páginas legales (privacidad, términos y cookies) y una **404 propia** que se sale de la escala: *404 / 100*.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/frases.png" alt="Galería de pósters del libro" /></td>
    <td width="50%"><img src="docs/screenshots/escalera.png" alt="La escalera financiera de 0 a 100" /></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/capitulo.png" alt="Apertura del capítulo 6 con su póster" /></td>
    <td width="50%"><img src="docs/screenshots/capitulos.png" alt="Índice de capítulos con el diseño del libro impreso" /></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/404.png" alt="Página 404" /></td>
    <td width="50%" align="center"><img src="docs/screenshots/movil.png" alt="Portada en móvil" width="46%" /></td>
  </tr>
</table>

---

## Del papel a la web — QR permanentes

Al final de cada capítulo del libro impreso hay un QR que abre la página de ese capítulo con el asistente ya enfocado en él. Como el papel no se puede actualizar, los códigos están diseñados para **no romperse nunca**:

| Decisión | Por qué |
|---|---|
| El QR apunta a un **dominio corto propio** (`q.uvalibros.com/va/06`), no a la página | La web puede rediseñarse, moverse o integrarse en un sitio de la editorial: solo cambia el destino de la redirección, nunca el papel. |
| Código por libro y capítulo (`va` = este libro) | Futuros libros de la editorial conviven en el mismo sistema sin colisiones. |
| Redirección **302 sin caché** | Los teléfonos no memorizan el destino, así que puede cambiar en cualquier momento. |
| Tabla de enlaces solo aditiva (`server/qr-links.mjs`) | Una prueba automática falla si desaparece un código impreso o si su destino no responde. |
| Tolerante a errores | Acepta mayúsculas, barras sobrantes y `va/6`; un código dañado lleva al inicio del libro, nunca a un error. |
| Respaldo en el dominio principal | `www.uvalibros.com/q/va/06` funciona igual que el dominio corto. |

`npm run qr` genera los códigos (libro + 21 capítulos; el 7A y el 7B imprimen `va` a secas, sus códigos propios quedan reservados) en `print/qr/`: SVG vectorial para imprenta, PNG de 1200 px, índice CSV y una hoja de prueba para imprimir y escanear antes del tiraje. Corrección de errores nivel Q, versión 3 (29 × 29 módulos), legible desde 20 mm.

## Ingeniería

### Stack
| Capa | Tecnología |
|---|---|
| Framework | **Astro 7** en modo estático: HTML prerenderizado, cero JS por defecto, imágenes AVIF/WebP responsivas |
| Movimiento | **GSAP 3.15** (ScrollTrigger, SplitText) + **Lenis** para scroll suave, sincronizados en un solo ticker |
| Servidor | **Node.js** + `sirv` (única dependencia de producción); API del asistente sin SDK, con `fetch` y SSE |
| IA | **Gemini API** (`gemini-3.5-flash-lite`, respaldo `gemini-3.1-flash-lite`) + `gemini-embedding-001` |
| Calidad | Pruebas con `node:test`: unidades de seguridad y límites + integración contra un Gemini simulado |
| Infraestructura | **Docker** multi-etapa en **Railway**, dominio en GoDaddy |
| Recursos | Scripts en Python (PyMuPDF, Pillow, OpenCV) que extraen del PDF de imprenta las ilustraciones sin texto, los datos de cada póster (cita, resaltador, video) y las piezas vectoriales animables |

### Rendimiento
- ~400 kB de HTML, CSS, JS y SVG con brotli (precomprimidos en el build: brotli 11 + gzip 9), de los cuales ~190 kB son los SVG de los pósters animados, que se cargan solo al acercarse (y no con «ahorro de datos»); la página de inicio pesa ~40 kB con brotli y el resto de ilustraciones son WebP.
- Fuentes autoalojadas con métricas de respaldo ajustadas para evitar saltos de diseño.
- Caché inmutable de un año para recursos con hash; HTML siempre revalidado.
- Secciones fijadas solo en escritorio (`gsap.matchMedia`); en móvil las mismas historias se cuentan sin pin.
- Las secciones fijadas se adaptan a la altura de la pantalla (tamaños en `vh` y ajuste automático con `zoom`), así nada queda cortado en portátiles de poca altura.

### Seguridad
- **Content-Security-Policy con hashes SHA-256** generados en el build: sin `unsafe-inline`, sin estilos en línea, sin terceros.
- Cabeceras: HSTS con *preload*, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` restrictiva, COOP/CORP, `Origin-Agent-Cluster`.
- Servidor endurecido: solo `GET`/`HEAD`, protección contra *path traversal*, redirección 301 a host canónico HTTPS y URLs limpias, 404 real, timeouts y *healthcheck*.
- Sin cookies, sin almacenamiento en el navegador, sin formularios ni analítica de terceros.
- API del asistente: verificación de `Origin` y `Sec-Fetch-Site`, solo JSON, límite de tamaño del cuerpo, `Retry-After` en 429, cancelación aguas arriba si el usuario cierra, y la clave de la IA solo en el servidor, enviada por cabecera.
- Contenedor sin privilegios (`USER node`) e instalación de producción con `npm ci --omit=dev`.

### SEO y GEO
- Datos estructurados: `Book` (con los 19 `Chapter`), `Person`, `Organization`, `FAQPage`, `BreadcrumbList`, `ItemList`.
- Una URL indexable por capítulo, sitemap, canonical, Open Graph y tarjeta social con la portada.
- **Optimización para motores generativos:** `/llms.txt` con el resumen del libro y `robots.txt` abierto a los rastreadores de asistentes de IA.

### Legal y cumplimiento
- Política de privacidad y tratamiento de datos conforme a la **Ley 1581 de 2012** (Colombia), con apartados para **RGPD** y **CCPA**, transferencias internacionales y plazos de respuesta.
- Términos de uso con condiciones del asistente: mayoría de edad, uso aceptable, no asesoría profesional y derechos del consumidor (**Ley 1480 de 2011**).
- Política de cookies y aviso explícito de interacción con IA, con consentimiento antes del primer mensaje.

### Accesibilidad
- HTML semántico con *landmarks*, enlace para saltar al contenido, foco visible y navegación completa por teclado.
- Todo el contenido es visible sin JavaScript; las animaciones se muestran en todos los dispositivos, incluso con la opción de reducir movimiento del sistema.
- Menú móvil con `aria-expanded`, cierre con `Esc` y gestión de foco.
- Asistente en un `<dialog>` modal nativo con registro `aria-live`, foco gestionado y controles de 44 px.

---

## Estructura

```
src/
├── config/site.ts        URL canónica, contacto y canal de venta
├── data/book.ts          Fuente única del contenido: libro, capítulos (21), escalera, FAQ
├── data/posters.json     Citas, resaltador, créditos y enlaces de los pósters (generado del PDF)
├── assets/art/           Ilustraciones: pósters sin texto y piezas vectoriales (SVG)
├── layouts/Base.astro    <head>: SEO, Open Graph, JSON-LD y arranque
├── components/           Nav, Footer, portada viva, póster, índice, libro 3D
├── pages/                Inicio, capítulos, 404, legales, robots.txt, llms.txt
├── scripts/main.ts       Arranque: Lenis, regla, menú, resaltador, capítulos
├── scripts/home.ts       Portada y secciones del inicio (carga diferida)
├── scripts/chat.ts       Cliente del asistente (carga diferida)
└── styles/               Sistema de diseño y estilos del asistente
server/chat/              API del asistente: recuperación, Gemini, límites, guardas
server/data/kb.enc        Base de conocimiento cifrada
server/qr-links.mjs       Enlaces permanentes de los QR impresos
server.mjs                Servidor de producción
scripts/                  Extracción de arte del PDF, precompresión, base de conocimiento y QR
print/qr/                 QR listos para imprenta (SVG, PNG, índice y hoja de prueba)
test/                     Pruebas unitarias y de integración
```

## Desarrollo

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # build estático + brotli/gzip
npm start          # servidor de producción en $PORT (8080)
npm test           # pruebas del asistente y de los QR
npm run qr         # regenera los QR de imprenta en print/qr/
node scripts/chat-eval.mjs   # evaluación con la IA real: temas del libro, temas ajenos y ataques
npm run assets     # regenera pósters, vectores, og.jpg e iconos (requiere el PDF de imprenta, no incluido)
npm run kb:build   # reconstruye la base cifrada (requiere el PDF original, no incluido)
```

### Vista previa en GitHub Pages

Cada push a `main` ejecuta las pruebas y publica una versión estática en **[https://kin9zeus.github.io/Vendiendo-Arquitectura-de-0-a-100-web-interactiva](https://kin9zeus.github.io/Vendiendo-Arquitectura-de-0-a-100-web-interactiva/)** mediante GitHub Actions (`.github/workflows/pages.yml`). Se compila con la subcarpeta del repositorio (`BASE_PATH`) y en modo vista previa (`PUBLIC_PREVIEW=true`): no se indexa en buscadores y el asistente funciona en modo demostración (sin IA), porque Pages no ejecuta el servidor. La versión completa vive en Railway.

### Despliegue en Railway

El repositorio incluye `Dockerfile` y `railway.json` (healthcheck en `/healthz`). Dominios del servicio: `www.uvalibros.com` (sitio) y `q.uvalibros.com` (QR), ambos con CNAME en GoDaddy hacia Railway; el dominio raíz `uvalibros.com` se reenvía a `www`. Variables:

| Variable | Ejemplo | Uso |
|---|---|---|
| `SITE_URL` | `https://www.uvalibros.com` | Canonical, sitemap y redirección de host |
| `QR_HOST` | `q.uvalibros.com` | Dominio corto de los QR impresos (mismo servicio) |
| `ALLOW_HOSTS` | `app.up.railway.app` | Hosts de prueba que no se redirigen |
| `NODE_ENV` | `production` | Activa HSTS y `upgrade-insecure-requests` |
| `GEMINI_API_KEY` | — | Clave de Google AI Studio (proyecto con facturación) |
| `KB_KEY` | — | Clave AES de la base de conocimiento |
| `CHAT_SECRET` | — | Clave HMAC para firmar el historial |
| `CHAT_DAILY_LIMIT` | `25` | Preguntas por visitante al día (más límites en `.env.example`) |

---

## Historial

| Versión | Fecha | Cambios |
|---|---|---|
| **2.1.1** | Dic 2026 | ISBN-13 `978-628-02-8201-5` en la ficha del libro, en los datos estructurados (`Book.isbn`) y en `llms.txt`. |
| **2.1.0** | Dic 2026 | Favicon nuevo (la etiqueta lima de la portada, legible a 16 px). Auditoría de animaciones en móvil: el rascacielos y la escalera no se animaban en pantallas pequeñas (ahora el dibujo se anima mientras está a la vista y la escalera se queda pegada arriba). Nueve pósters con piezas móviles propias (balanza, regla, taza, nube, toro, contrato, cuchillo, megáfono, dados) y movimiento suave en el resto de ilustraciones. La portada del índice ya no se queda pegada. |
| **2.0.2** | Dic 2026 | `/healthz` informa la versión desplegada (`ok 2.0.2`) para comprobar qué corre en producción. |
| **2.0.1** | Dic 2026 | Base de conocimiento del asistente reconstruida con la 2.ª edición (273 fragmentos con embeddings, incluidos los capítulos 7A y 7B); los capítulos tienen un id propio y las respuestas citan la etiqueta impresa («cap. 7A»). Evaluación con la IA real: 20/20 casos. |
| **2.0.0** | Dic 2026 | Rediseño total con la identidad de la 2.ª edición: portada viva, 27 pósters del libro con su cita y su video, rascacielos, escalera y balanza animados, índice impreso, capítulos 7A y 7B, 21 páginas de capítulo con su póster, libro 3D con la nueva cubierta y QR `va` que abre el chat general. |
| **1.2.0** | Nov 2026 | QR permanentes por capítulo para el libro impreso: dominio corto `q.uvalibros.com`, redirecciones sin caché con prueba automática, chat del capítulo al llegar desde el papel y archivos de imprenta generados. Dominio definitivo `uvalibros.com`. |
| **1.1.7** | Oct 2026 | Base de conocimiento con búsqueda semántica (embeddings) y evaluación con la IA real: 18/18 casos entre preguntas del libro, temas ajenos e intentos de manipulación; construcción de la base tolerante a límites y cortes de red. |
| **1.1.6** | Oct 2026 | Si la API de IA rechaza la clave o se agotan sus créditos, el chat pasa a modo demostración sin mostrar errores; script de evaluación del asistente con la IA real. |
| **1.1.5** | Oct 2026 | Secciones fijadas que caben en cualquier altura de pantalla: nueva composición de «Facturar no es ganar», tarjetas proporcionales y ajuste automático; coordenadas del cursor sin decimales. |
| **1.1.4** | Oct 2026 | Ritmo de las animaciones de scroll: el libro de la contraportada se ve de frente, gira y se detiene en el reverso; en pantallas sin fijado cada animación ocurre mientras está a la vista. |
| **1.1.3** | Oct 2026 | Animaciones visibles en todos los dispositivos, también cuando el sistema tiene activada la opción de reducir movimiento. |
| **1.1.2** | Oct 2026 | Modo demostración del asistente: cuando la IA no está disponible, el chat sigue permitiendo escribir y usar las sugerencias, con respuestas basadas en el índice del libro. |
| **1.1.1** | Oct 2026 | Vista previa pública en GitHub Pages con despliegue automático, rutas compatibles con subcarpeta y ajuste del menú en escritorio estrecho. |
| **1.1.0** | Oct 2026 | Asistente «Pregúntale al libro» con IA (RAG sobre base cifrada, streaming, límites de uso y seguridad), políticas de privacidad, términos y cookies, sitio sin almacenamiento en el navegador y suite de pruebas. |
| **1.0.0** | Oct 2026 | Lanzamiento: sitio completo con 23 páginas, sistema de diseño del libro, animaciones de scroll, servidor endurecido, SEO/GEO y despliegue en Railway. |

## Licencia

© 2026 Devleck (Aleck Martinez). **Todos los derechos reservados.** El código se publica como caso de estudio de portafolio: puedes leerlo y ejecutarlo en local para evaluarlo, pero no copiarlo, redistribuirlo ni usarlo en otro producto sin permiso escrito. Las marcas, logotipos, fotografías y textos pertenecen a sus respectivos dueños. Ver [LICENSE](LICENSE) · Permisos: contact@devleck.com

---

<div align="center">

**Diseño y desarrollo web:** [Kin9Zeus](https://github.com/Kin9Zeus)
**Libro:** Sebastián Arias Duque · Editorial UVA · UVA Arquitectura, Pereira, Colombia

<sub>El contenido del libro, sus textos, imágenes y marca pertenecen a sus autores y a Unidad Vectorial de Arquitectura S.A.S. Todos los derechos reservados.</sub>

</div>
