/**
 * Contenido del libro. Fuente: PDF de imprenta de la 2.ª edición (recursos_iniciales/, solo local).
 * Los resúmenes parafrasean la apertura de cada capítulo; no reproducen el texto completo.
 */

export const BOOK = {
  title: 'Vendiendo arquitectura de 0 a 100',
  collection: 'Arquitectura Disruptiva',
  volume: 'Tomo 01',
  edition: '2.ª edición',
  author: 'Sebastián Arias Duque',
  authorRole: 'Arquitecto, magíster en Arquitectura y Urbanismo · director y CEO de UVA Arquitectura',
  publisher: 'Editorial UVA',
  city: 'Pereira, Colombia',
  pages: 272,
  format: 'Tapa dura con sobrecubierta',
  size: '21,7 × 15,6 cm',
  weight: null as string | null, // por confirmar con UVA (obligatorio informarlo en venta a distancia)
  isbn: '978-628-02-8201-5' as string | null, // ISBN-13 asignado (dígito de control verificado)
  firstEdition: 'septiembre de 2023',
  secondEdition: 'diciembre de 2026',
  printer: null as string | null, // empresa por definir
  motto: 'Lo que nunca nadie nos contó.',
} as const;

export type Chapter = {
  /** Número impreso. 7A y 7B comparten el 7 y se distinguen por `sub`. */
  n: number;
  /** Clave del capítulo en posters.json: '1'…'19', '7A', '7B'. */
  key: string;
  sub?: 'A' | 'B';
  slug: string;
  title: string;
  page: number;
  summary: string;
  ideas: string[];
  isNew?: boolean;
  byline?: string;
};

export const CHAPTERS: Chapter[] = [
  {
    n: 1, key: '1', page: 23, slug: 'finalidad-de-este-libro', title: 'Finalidad de este libro',
    summary: 'Un interruptor que quizá nunca has encendido: el libro se plantea como una obra didáctica para entender el andamiaje real de una oficina de arquitectura o diseño y aprender a emerger en medio de la crisis.',
    ideas: ['Por qué la academia no prepara para el mercado', 'La arquitectura como servicio que debe venderse', 'Credibilidad y relación con el cliente como base del negocio'],
  },
  {
    n: 2, key: '2', page: 27, slug: 'despertando-de-las-creencias', title: 'Despertando de las creencias y autoverdades infundidas',
    summary: 'Heredamos maneras de pensar sobre el dinero y el trabajo desde la infancia. Llevadas a la práctica profesional, esas creencias se convierten en dudas e inseguridades que frenan el negocio.',
    ideas: ['La importancia de cuestionarlo todo', 'Cómo lo vivido condiciona nuestras decisiones', 'Separar la herencia familiar de la gestión de la oficina'],
  },
  {
    n: 3, key: '3', page: 31, slug: 'apertura-de-oficina', title: 'Apertura de oficina: ¿qué conlleva crear una marca de arquitectura o diseño?',
    summary: 'Abrir una oficina es resolver lo que nadie nos enseñó a resolver: registro de empresa, facturación electrónica, factores fundamentales de la marca y un seguimiento económico mes a mes de ingresos, egresos y balance.',
    ideas: ['Registro de empresa y facturación electrónica', 'Factores fundamentales al abrir una oficina-marca', 'Modelo de seguimiento económico de UVA'],
  },
  {
    n: 4, key: '4', page: 41, slug: 'la-intuicion', title: 'La intuición',
    summary: 'Hay millones de técnicas, pero en las decisiones económicas siempre aparece la intuición. El capítulo la propone como filtro para elegir qué proyectos aceptar y cuáles rechazar.',
    ideas: ['La intuición como fuente de decisión', '¿Por qué elegimos proyectos que no son viables?', 'Costo-beneficio antes de decir que sí'],
  },
  {
    n: 5, key: '5', page: 45, slug: 'mercado-agresivo-y-cambiante', title: '¿Cómo ingresar y establecerse en un mercado agresivo y cambiante?',
    summary: 'El mercado cambió con las crisis inmobiliarias, la tecnología y las redes, pero muchas oficinas siguen vendiendo como hace veinte años. El portafolio impreso y el volante quedaron obsoletos.',
    ideas: ['Pensar el mercado desde el consumidor', 'Tráfico digital + voz a voz', 'Qué prácticas comerciales abandonar hoy'],
  },
  {
    n: 6, key: '6', page: 51, slug: 'como-cotizar-un-diseno', title: '¿Cómo debe cotizarse un diseño arquitectónico que tenga altas posibilidades de ser aprobado?',
    summary: 'Un negocio puede concretarse o perderse en la propuesta escrita. El capítulo desarma una cotización real del archivo UVA y los factores psicológicos que elevan su aprobación.',
    ideas: ['El modelo de propuesta técnica y económica de UVA', 'Detalles psicológicos que influyen en la aprobación', 'Dos terminologías que confunden al cliente'],
  },
  {
    n: 7, key: '7', page: 61, slug: 'tipos-de-contratos-de-obra', title: 'Tipos de contratos en la construcción de un proyecto, obra civil',
    summary: 'La etapa constructiva concentra las utilidades más grandes de un proyecto. Antes de proponer un contrato hay que leer el tamaño, el riesgo y el cliente.',
    ideas: ['Todo costo / llave en mano, administración delegada, AIU y asesorías', 'Cómo se compone un contrato por AIU', 'Qué cobra, qué responde y con qué tener cuidado en cada uno'],
  },
  {
    n: 7, sub: 'A', key: '7A', page: 71, slug: 'apu-y-presupuesto-de-obra', title: 'El APU y el presupuesto de obra: dejar de estimar y empezar a presupuestar', isNew: true,
    summary: 'Estimar es multiplicar un promedio por el área y cruzar los dedos; presupuestar es saber cuánto cuesta cada unidad de obra. El capítulo enseña a armar un APU, la receta de una sola unidad, con materiales, mano de obra, equipo y transporte.',
    ideas: ['Qué es un APU y por qué estimar el metro cuadrado hace perder plata', 'Anatomía de un metro cuadrado de muro: lo que se ve y lo que se paga', 'Rendimientos propios de cuadrilla y cómo armar el presupuesto paso a paso'],
  },
  {
    n: 7, sub: 'B', key: '7B', page: 85, slug: 'acta-de-corte', title: 'El acta de corte: cómo medir, descontar y pagarle a un contratista', isNew: true,
    summary: 'Pagar una obra por cortes evita pagar por adelantado lo que aún no existe. El capítulo explica la preacta, el acta de corte y qué debe estar firmado antes del primer pago a un contratista.',
    ideas: ['Preacta y acta: el borrador se discute, el acta se firma', 'El anticipo no es un regalo: amortizaciones y retegarantía', 'Cómo liquidar un corte y qué papeles pedir antes de pagar'],
  },
  {
    n: 8, key: '8', page: 97, slug: 'contratos-para-empleados', title: 'Tipo de contrato para empleados de nuestras oficinas o empresas',
    summary: 'Todo vínculo laboral se trata con extrema seriedad. Además de los tipos de contrato, el capítulo aborda la administración financiera de la oficina y cuánto cobrar por metro cuadrado según la tipología.',
    ideas: ['Contratos de prueba y vínculos formales desde el día uno', 'Los «no negociables» de una empresa de diseño y construcción', 'Valor tentativo del m² de diseño por tipo de proyecto'],
  },
  {
    n: 9, key: '9', page: 137, slug: 'entregables', title: 'Entregables, el tipo de proyecto que debe recibir el cliente en todas sus etapas de desarrollo',
    summary: '¿Hemos estado entregando bien los proyectos? La respuesta del libro es no: el cliente no lee planos. La entrega ideal se apoya en BIM y en niveles de detalle (LOD) claros.',
    ideas: ['Por qué el «anteproyecto» le hace daño a la profesión', 'Entrega ideal con metodología BIM', 'Niveles de desarrollo LOD 100 a 500 y el estándar UVA'],
  },
  {
    n: 10, key: '10', page: 157, slug: 'correcciones', title: 'Correcciones, el talón de Aquiles de todos los proyectos a nivel de diseño',
    summary: '¿Cuántas veces se corrige un proyecto? El capítulo lo responde desde el flujo de caja: cada corrección sin límite consume horas que nadie está cobrando.',
    ideas: ['Flujos de caja en el diseño', 'Tiempo de diseño contra gasto real de oficina', 'Cómo limitar correcciones sin perder al cliente'],
  },
  {
    n: 11, key: '11', page: 161, slug: 'visualizacion', title: 'Visualización en un proyecto de arquitectura y sus entregables',
    summary: 'Lumion, 3ds Max, Twinmotion, Unreal: la calidad de la visualización depende tanto del software como de quien lo usa. Por eso debe definirse, entregarse y cobrarse aparte.',
    ideas: ['Cuánto vale la visualización', 'Por qué se cobra por separado', 'Cómo alinearla con el nivel de detalle del proyecto'],
  },
  {
    n: 12, key: '12', page: 167, slug: 'estrategias-de-mercadeo', title: 'Estrategias de mercadeo para arquitectos, diseñadores y constructores',
    summary: 'No basta con ser buen profesional: hay que saber perfilar a un cliente y venderle el proyecto. El libro propone tres estrategias cognitivas que funcionan con clientes reales.',
    ideas: ['Marketing del miedo', 'Ley de escasez', 'Familiaridad y relación personal'],
  },
  {
    n: 13, key: '13', page: 177, slug: 'regalar-el-trabajo', title: '¿Regalar el trabajo al inicio a cambio de portafolio?',
    summary: 'Una postura polémica contada desde la experiencia: cómo «regalar» el trabajo, en sentido metafórico, al comienzo dio estabilidad rápida a la oficina en 2013 y construyó un portafolio real.',
    ideas: ['Proyectos diseñados y construidos para mostrar', 'Registro fotográfico y audiovisual como herramienta de venta', 'Cuándo dejar de hacerlo'],
  },
  {
    n: 14, key: '14', page: 181, slug: 'falsas-creencias', title: 'Funcionamiento de las falsas creencias',
    summary: 'Somos esclavos de creencias heredadas que generan conflictos con el dinero. El capítulo propone mirarlas desde afuera y cambiar los hábitos que las sostienen.',
    ideas: ['La herencia generacional y el dinero', 'Ver el mundo desde una zona externa', 'Cambiar los hábitos'],
  },
  {
    n: 15, key: '15', page: 191, slug: 'la-marca-en-la-arquitectura', title: 'La marca en la arquitectura',
    summary: 'La marca es el alma de una oficina. Una de las fallas más comunes es una marca desconectada de la estrategia y de la esencia del estudio.',
    ideas: ['La marca como experiencia entre oferta y demanda', 'Qué aprender de las grandes marcas', 'El constante cambio'],
  },
  {
    n: 16, key: '16', page: 199, slug: 'el-riesgo-positivo', title: 'El riesgo positivo de la arquitectura',
    summary: 'A partir de un libro que el autor leyó a los quince años, el capítulo plantea el riesgo como herramienta de decisión y expone lo que la academia nunca cuenta.',
    ideas: ['Riesgo positivo aplicado a la oficina', 'Entregar la incertidumbre', 'La verdad que los académicos no exponen'],
  },
  {
    n: 17, key: '17', page: 209, slug: 'facturar-no-es-ganar', title: 'Facturar no es ganar', isNew: true, byline: 'Por Davidsson Gonzalez',
    summary: 'Una oficina puede estar llena de proyectos y al mismo tiempo desangrándose. Este capítulo nuevo propone la escalera financiera de 0 a 100 para que los proyectos que ya sabemos vender dejen dinero de verdad.',
    ideas: ['El salario del arquitecto desde el día uno', 'Costo hora: el proyecto «exitoso» que en realidad perdió', 'La caja manda y decidir con datos cada lunes'],
  },
  {
    n: 18, key: '18', page: 221, slug: 'inteligencia-artificial-claude', title: 'La inteligencia artificial aplicada a la arquitectura: presupuestos, obra y clientes con Claude', isNew: true, byline: 'Por Aleck Martínez',
    summary: 'La experiencia del Diplomado en Claude IA para Presupuestos y Administración de Obra de UVA llevada al papel: de las bases de la herramienta al presupuesto, el control de obra, los contratos y el cobro.',
    ideas: ['La escalera de madurez y el método RCTFR para pedir bien', 'De la foto de obra a la cotización formal', 'Skills, proyectos y una ruta de 30 días'],
  },
  {
    n: 19, key: '19', page: 263, slug: 'conclusiones-finales', title: 'Conclusiones finales',
    summary: 'La universidad forma para hacer buena arquitectura, pero casi nunca habla de mercado. El cierre insiste en romper el tabú de cuánto cobrar y cómo sostener una oficina.',
    ideas: ['El vacío económico en la formación', 'Cobrar honorarios correctos sin culpa', 'Un final que funciona como inicio'],
  },
];

/** Páginas del índice impreso que no son capítulos. */
export const FRONT_MATTER = [
  { label: 'Prólogo', page: 11 },
  { label: 'Prefacio', page: 15 },
  { label: 'Un agradecer…', page: 17 },
  { label: 'Nota del autor', page: 19 },
] as const;
export const BACK_MATTER = [
  { label: 'Colofón', page: 267 },
  { label: 'El final como inicio', page: 271 },
] as const;

export const chapterNum = (n: number) => String(n).padStart(2, '0');
/** Etiqueta impresa del capítulo: «01», «07», «7A», «7B». */
export const chapterLabel = (c: Pick<Chapter, 'n' | 'sub'>) => (c.sub ? `${c.n}${c.sub}` : chapterNum(c.n));
/** Código del QR impreso: va/06 (los 7A y 7B imprimen va/ a secas; va/07a y va/07b quedan reservados). */
export const chapterQr = (c: Pick<Chapter, 'n' | 'sub'>) => `va/${chapterNum(c.n)}${c.sub ? c.sub.toLowerCase() : ''}`;

/** Lo que encontrarás — contraportada del libro, con los capítulos nuevos (clave de capítulo en `ch`). */
export const FINDINGS = [
  { k: 'Marca', t: 'Qué conlleva realmente abrir una marca', d: 'Registro, facturación electrónica y por qué «menos es más» también aplica al negocio.', ch: '3' },
  { k: 'Cotización', t: 'Una cotización con altas posibilidades de ser aprobada', d: 'Con el modelo real que usa la oficina del autor.', ch: '6' },
  { k: 'Presupuesto', t: 'El APU: dejar de estimar y empezar a presupuestar', d: 'La receta de una sola unidad de obra, paso a paso, con rendimientos propios.', ch: '7A' },
  { k: 'Contratistas', t: 'El acta de corte: medir, descontar y pagar', d: 'Cómo pagarle a un contratista sin pagar por adelantado lo que aún no existe.', ch: '7B' },
  { k: 'Entrega', t: 'La entrega ideal de un proyecto', d: 'Metodología BIM, niveles de detalle y por qué el anteproyecto le hace daño a la profesión.', ch: '9' },
  { k: 'Visualización', t: 'Cuánto vale la visualización', d: 'Y por qué debe cobrarse aparte.', ch: '11' },
  { k: 'Venta', t: 'Tres estrategias cognitivas de venta', d: 'Que funcionan con clientes reales.', ch: '12' },
  { k: 'Finanzas', t: 'Facturar no es ganar', d: 'Dejar de confundir ingresos con utilidad: la escalera financiera de 0 a 100.', ch: '17' },
  { k: 'IA', t: 'Inteligencia artificial para presupuestos, obra y clientes', d: 'Cómo trabajar con Claude sin perder el criterio profesional.', ch: '18' },
] as const;

/** La escalera financiera de 0 a 100 — capítulo 17. */
export const LADDER = [
  { level: 0, title: 'Todo mezclado', d: 'La cuenta personal y la de la oficina son la misma. Nadie sabe cuánto cuesta abrir la puerta cada mes.' },
  { level: 25, title: 'El salario del arquitecto', d: 'Asignarse un salario desde el día uno. Si el dueño no cobra, la utilidad está inflada.' },
  { level: 50, title: 'De dónde sale la plata', d: 'Separar costos variables de gastos fijos y calcular el costo hora de la oficina.' },
  { level: 75, title: 'La caja manda', d: 'Reservas el mismo día que entra el pago. La forma de cobro pesa tanto como el precio.' },
  { level: 100, title: 'Decidir con datos', d: 'Quince minutos cada lunes: caja disponible, cartera por cobrar y gastos contra presupuesto.' },
] as const;

export const STATS = [
  { value: 15, suffix: '', label: 'años construyendo una oficina real', note: 'aciertos y quiebras contados desde adentro' },
  { value: 21, suffix: '', label: 'capítulos', note: 'cuatro de ellos nuevos en esta edición' },
  { value: 272, suffix: '', label: 'páginas', note: 'tapa dura con sobrecubierta' },
  { value: 32000, suffix: '+', label: 'personas formadas', note: 'por UVA Academia en Latinoamérica' },
] as const;

export const PEOPLE = [
  { name: 'Arq. Luis Felipe Cuartas Correa', role: 'Prólogo', org: 'Director general, ESA Arquitectura' },
  { name: 'Davidsson Gonzalez', role: 'Capítulo 17 · Facturar no es ganar', org: 'Nuevo en esta edición' },
  { name: 'Aleck Martínez', role: 'Capítulo 18 · IA aplicada a la arquitectura', org: 'Director de desarrollo, UVA' },
] as const;

export const AUTHOR_BIO = [
  'Sebastián Arias Duque es arquitecto y magíster en Arquitectura y Urbanismo. En 2016 fundó UVA Arquitectura (Unidad Vectorial de Arquitectura S.A.S.), oficina de arquitectura, diseño, construcción y editorial con sede en Pereira, Colombia. Es director de UVA Arquitectura y de UVA Academia.',
  'Desde su estudio se dedica al diseño de vivienda, proyectos comerciales y urbanísticos, y al desarrollo de infraestructura hospitalaria. En 2014 obtuvo el segundo lugar en el Concurso de Vivienda Colectiva de ONU-Hábitat, galardonado en Medellín durante el World Urban Forum 7.',
  'Su relación con la arquitectura empezó a los ocho años, construyendo casas con ladrillos a escala en el comedor de su casa. Una década consolidando una oficina, y viendo caer varias otras, lo llevó a enseñar lo que la academia omite: cómo vender, cotizar y administrar la arquitectura.',
] as const;

export const FAQ = [
  {
    q: '¿De qué trata «Vendiendo arquitectura de 0 a 100»?',
    a: 'Es un libro práctico sobre el lado comercial y administrativo de la arquitectura: abrir una oficina, cotizar para que te aprueben, elegir contratos de obra y laborales, definir entregables, limitar correcciones, cobrar la visualización, hacer mercadeo, construir marca y administrar las finanzas. Está escrito desde quince años de experiencia real de UVA Arquitectura en Colombia.',
  },
  {
    q: '¿Para quién es este libro?',
    a: 'Para arquitectos, diseñadores, constructores y estudiantes que quieren dejar de trabajar para sobrevivir y empezar a vivir de su profesión. No exige conocimientos de negocios previos.',
  },
  {
    q: '¿Quién es el autor?',
    a: 'Sebastián Arias Duque, arquitecto y magíster en Arquitectura y Urbanismo, fundador en 2016 de UVA Arquitectura en Pereira, Colombia, y director de UVA Academia, que ha formado a más de 32.000 personas en Latinoamérica.',
  },
  {
    q: '¿Qué hay de nuevo en la segunda edición?',
    a: 'Cuatro capítulos nuevos: «El APU y el presupuesto de obra» y «El acta de corte», para presupuestar y pagar obra con método; «Facturar no es ganar», para que la oficina deje de confundir ingresos con utilidad; y «La inteligencia artificial aplicada a la arquitectura», sobre presupuestos, control de obra y gestión de clientes con Claude. Además, cada capítulo trae un QR que abre un asistente con IA sobre ese capítulo.',
  },
  {
    q: '¿El libro incluye algún curso?',
    a: 'Sí. Cada ejemplar incluye acceso gratuito al Curso de Redes Sociales, Mercadeo e Instagram para Arquitectos de UVA Academia. Se accede escaneando el código QR que viene dentro del libro, y te registras con tu correo para empezar a tu ritmo.',
  },
  {
    q: '¿Cómo es el formato físico?',
    a: 'Tapa dura con sobrecubierta, 272 páginas, 21,7 × 15,6 cm, publicado por Editorial UVA e impreso en Colombia.',
  },
  {
    q: '¿Cómo compro el libro?',
    a: 'Hasta el 31 de diciembre de 2026, o hasta agotar 50 ejemplares, se puede pagar en línea en la preventa (uvalibros.com/preventa): firmado, dedicado y con envío incluido en Colombia. También puedes escribirnos por WhatsApp para saber disponibilidad, precio y envío a tu ciudad.',
  },
] as const;
