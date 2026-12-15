/* Menú principal: elegir juego → elegir tema → elegir modo. Navegación con la URL. */
'use strict';

(() => {
  const { el, enfocar } = Comun;

  // Qué valores del campo «juego» del catálogo puede usar cada juego.
  const JUEGOS = {
    rosco: {
      nombre: 'Rosco',
      descripcion: 'Una definición por cada letra del abecedario. Las que pases volverán al final.',
      admite: ['rosco'],
      multiple: false,
    },
    ruleta: {
      nombre: 'Ruleta',
      descripcion: 'Gira la rueda y responde una pregunta del tema que salga. Puedes mezclar varios temas.',
      admite: ['rosco', 'test', 'preguntas', 'ruleta', 'clasificar'],
      multiple: true,
    },
    test: {
      nombre: 'Test',
      descripcion: 'Preguntas de opción múltiple. Si fallas, te explica por qué.',
      admite: ['test', 'preguntas'],
      multiple: false,
    },
    clasificar: {
      nombre: 'Clasificar',
      descripcion: 'Lleva cada tarjeta a su caja: valores del se, perífrasis, categorías…',
      admite: ['clasificar'],
      multiple: false,
    },
    pares: {
      nombre: 'Pares mínimos',
      descripcion: 'Dos oraciones casi iguales: ¿qué función cumple el segmento resaltado en cada una?',
      admite: ['pares'],
      multiple: false,
    },
    analisis: {
      nombre: 'Análisis guiado',
      descripcion: 'Analiza oraciones paso a paso tocando las palabras: verbos, proposiciones y constituyentes.',
      admite: ['analisis'],
      multiple: false,
    },
  };
  const NOMBRE_TIPO = { rosco: 'Rosco', test: 'Test', preguntas: 'Test', ruleta: 'Test', clasificar: 'Clasificar', pares: 'Pares mínimos', analisis: 'Análisis guiado' };
  const ORDEN_BLOQUES = ['gramatica', 'literatura', 'textos'];

  const app = document.getElementById('app');
  let catalogo = null;
  let enScorm = false;
  let rutaActual = 0;

  function construirUrl(p) {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(p)) if (v) q.set(k, v);
    // En el paquete enlazado del Aula Virtual, no perder la marca al navegar
    const marcaScorm = Comun.params().get('scorm');
    if (enScorm && marcaScorm) q.set('scorm', marcaScorm);
    const s = q.toString();
    return s ? `?${s}` : location.pathname;
  }

  function ir(p) {
    history.pushState(null, '', construirUrl(p));
    enrutar();
    window.scrollTo(0, 0);
  }

  async function arrancar() {
    enScorm = Scorm.iniciar();
    document.body.classList.toggle('en-scorm', enScorm);
    if (Scorm.conMenu()) prepararMenuScorm();
    prepararBotonSonido();
    // Enlaces internos sin recargar la página
    document.addEventListener('click', (ev) => {
      const a = ev.target.closest('a[href]');
      if (!a || ev.defaultPrevented || ev.button !== 0 || ev.ctrlKey || ev.metaKey || ev.shiftKey || a.target) return;
      const href = a.getAttribute('href');
      if (!(href.startsWith('?') || href === './' || href === location.pathname)) return;
      ev.preventDefault();
      history.pushState(null, '', href);
      enrutar();
      window.scrollTo(0, 0);
    });
    window.addEventListener('popstate', enrutar);
    try {
      catalogo = await Comun.cargarJSON('data/catalogo.json');
    } catch (e) {
      mostrarError('No se ha podido cargar el catálogo de temas.', e);
      return;
    }
    enrutar();
  }

  // Paquete único del Aula Virtual: la marca de la cabecera lleva al menú de juegos.
  function prepararMenuScorm() {
    document.body.classList.add('scorm-con-menu');
    const marca = document.querySelector('.cabecera .marca');
    if (marca) {
      marca.setAttribute('href', construirUrl({}));
      marca.setAttribute('aria-label', 'Volver al menú de juegos');
    }
  }

  function prepararBotonSonido() {
    const boton = document.getElementById('boton-sonido');
    if (!boton) return;
    const pintar = () => {
      const activo = Comun.sonido.activo;
      boton.setAttribute('aria-pressed', String(activo));
      boton.querySelector('.icono').textContent = activo ? '🔊' : '🔇';
      boton.querySelector('.texto').textContent = activo ? 'Sonido activado' : 'Sonido desactivado';
    };
    boton.addEventListener('click', () => { Comun.sonido.alternar(); pintar(); });
    pintar();
  }

  function enrutar() {
    Comun.limpiar();
    rutaActual++;
    const p = Comun.params();
    const juego = p.get('juego');
    const bancos = (p.get('banco') || '').split(/[+ ]/).filter(Boolean);
    let modo = p.get('modo');
    if (enScorm) modo = 'alumno';
    document.body.classList.remove('modo-clase');
    document.body.classList.toggle('preferencia-clase', modo === 'clase');

    if (!catalogo) return;
    if (!juego || !JUEGOS[juego]) return pantallaJuegos(modo);
    if (!bancos.length) return pantallaBancos(juego, modo);
    if (modo !== 'alumno' && modo !== 'clase') return pantallaModo(juego, bancos);
    lanzar(juego, bancos, modo);
  }

  /* ---------- Paso 1: juego ---------- */

  function pantallaJuegos(modo) {
    document.title = 'Juegos para 4.º ESO · IES Gloria Fuertes';
    const titulo = el('h1', {}, 'Juegos para 4.º ESO');
    const clase = modo === 'clase';
    Comun.reemplazar(app,
      el('section', { class: 'portada' },
        titulo,
        el('p', { class: 'subtitulo' }, 'Lengua Castellana y Literatura'),
        clase ? el('p', { class: 'aviso-modo-clase' }, el('strong', {}, 'Modo clase activado. '), 'Elige juego y tema para jugar por equipos en el proyector.') : null,
      ),
      el('ul', { class: 'rejilla-juegos' }, Object.entries(JUEGOS).map(([id, j]) => {
        const disponibles = bancosDe(id).length;
        return el('li', {}, el('a', { class: `tarjeta-juego juego-${id}`, href: construirUrl({ juego: id, modo: clase ? 'clase' : null }) },
          el('span', { class: 'tarjeta-juego-icono', 'aria-hidden': 'true' }, ICONOS[id]()),
          el('span', { class: 'tarjeta-juego-nombre' }, j.nombre),
          el('span', { class: 'tarjeta-juego-desc' }, j.descripcion),
          el('span', { class: 'tarjeta-juego-cuenta' }, `${disponibles} ${disponibles === 1 ? 'tema' : 'temas'}`),
        ));
      })),
      enScorm ? null : el('div', { class: 'pie-portada' },
        clase
          ? el('a', { class: 'btn', href: './' }, 'Volver al modo alumno')
          : el('a', { class: 'btn', href: '?modo=clase' }, '📽 Modo clase (proyector)'),
        el('a', { class: 'btn-enlace', href: 'verificar.html' }, 'Comprobar un código de resultado (profesorado)'),
      ),
    );
    enfocar(titulo);
  }

  /* ---------- Paso 2: tema ---------- */

  function bancosDe(juego) {
    return catalogo.bancos.filter((b) => JUEGOS[juego].admite.includes(b.juego));
  }

  function agrupar(bancos) {
    const grupos = new Map();
    const ordenados = bancos.slice().sort((a, b) => (a.evaluacion || 9) - (b.evaluacion || 9)
      || ORDEN_BLOQUES.indexOf(a.bloque) - ORDEN_BLOQUES.indexOf(b.bloque));
    for (const b of ordenados) {
      const clave = b.evaluacion ? `${b.evaluacion}.ª evaluación` : 'Otros temas';
      if (!grupos.has(clave)) grupos.set(clave, []);
      grupos.get(clave).push(b);
    }
    return grupos;
  }

  function contenidoTarjetaBanco(b, juego) {
    const mejor = Comun.leerMejor(juego, b.id);
    const mezcla = JUEGOS[juego].multiple;
    return [
      el('span', { class: 'banco-titulo' }, mezcla ? (b.corto || Preguntas.tituloCorto(b.titulo)) : b.titulo),
      el('span', { class: 'banco-meta' },
        el('span', { class: `chapa-bloque bloque-${b.bloque}` }, Comun.NOMBRES_BLOQUE[b.bloque] || b.bloque),
        mezcla ? el('span', { class: 'chapa-tipo' }, NOMBRE_TIPO[b.juego] || b.juego) : null,
        b.revisar ? el('span', { class: 'chapa-revisar' }, 'Pendiente de revisar') : null,
        mejor ? el('span', { class: 'banco-mejor' }, `Tu mejor: ${mejor.aciertos}/${mejor.total}`) : null,
      ),
    ];
  }

  function pantallaBancos(juego, modo) {
    const j = JUEGOS[juego];
    document.title = `${j.nombre} · elige tema`;
    const titulo = el('h1', {}, j.nombre, el('span', { class: 'subtitulo-h' }, j.multiple ? ' · elige uno o varios temas' : ' · elige un tema'));
    const disponibles = bancosDe(juego);
    const volver = el('a', { class: 'btn pequeno', href: construirUrl({ modo: modo === 'clase' ? 'clase' : null }) }, '← Juegos');
    if (!disponibles.length) {
      Comun.reemplazar(app, el('section', { class: 'tarjeta' }, volver, titulo, el('p', {}, 'Todavía no hay temas para este juego.')));
      enfocar(titulo);
      return;
    }
    const grupos = agrupar(disponibles);
    const seguir = (ids) => ir({ juego, banco: ids.join('+'), modo: modo === 'clase' ? 'clase' : null });

    if (!j.multiple) {
      Comun.reemplazar(app, el('section', {},
        el('div', { class: 'barra-juego' }, volver),
        titulo,
        [...grupos].map(([nombre, lista]) => el('section', { class: 'grupo-bancos' },
          el('h2', {}, nombre),
          el('ul', { class: 'lista-bancos' }, lista.map((b) => el('li', {},
            el('button', { class: `tarjeta-banco bloque-${b.bloque}`, onclick: () => seguir([b.id]) }, contenidoTarjetaBanco(b, juego))))))),
      ));
      enfocar(titulo);
      return;
    }

    // Selección múltiple (ruleta)
    const elegidos = new Set();
    const boton = el('button', { class: 'btn primario grande', disabled: true, onclick: () => seguir([...elegidos]) }, 'Continuar');
    const cuenta = el('p', { class: 'nota', 'aria-live': 'polite' }, 'Ningún tema elegido.');
    const actualizar = () => {
      boton.disabled = elegidos.size === 0;
      cuenta.textContent = elegidos.size ? `${elegidos.size} ${elegidos.size === 1 ? 'tema elegido' : 'temas elegidos'}.` : 'Ningún tema elegido.';
    };
    Comun.reemplazar(app, el('section', {},
      el('div', { class: 'barra-juego' }, volver),
      titulo,
      el('p', { class: 'subtitulo' }, 'Cada tema será una casilla de la ruleta. Mezcla temas de gramática y de literatura si quieres.'),
      [...grupos].map(([nombre, lista]) => el('fieldset', { class: 'grupo-bancos' },
        el('legend', {}, nombre),
        el('ul', { class: 'lista-bancos' }, lista.map((b) => el('li', {},
          el('label', { class: `tarjeta-banco seleccionable bloque-${b.bloque}`, for: `banco-${b.id}` },
            el('input', { type: 'checkbox', id: `banco-${b.id}`, value: b.id, onchange: (ev) => {
              if (ev.target.checked) elegidos.add(b.id); else elegidos.delete(b.id);
              actualizar();
            } }),
            el('span', { class: 'tarjeta-banco-texto' }, contenidoTarjetaBanco(b, juego)))))))),
      el('div', { class: 'barra-continuar' }, cuenta, boton),
    ));
    enfocar(titulo);
  }

  /* ---------- Paso 3: modo ---------- */

  function pantallaModo(juego, bancos) {
    if (enScorm) { ir({ juego, banco: bancos.join('+'), modo: 'alumno' }); return; }
    const j = JUEGOS[juego];
    const entradas = bancos.map((id) => catalogo.bancos.find((b) => b.id === id)).filter(Boolean);
    document.title = `${j.nombre} · elige modo`;
    const titulo = el('h1', {}, '¿Cómo vais a jugar?');
    Comun.reemplazar(app, el('section', {},
      el('div', { class: 'barra-juego' }, el('a', { class: 'btn pequeno', href: construirUrl({ juego }) }, '← Temas')),
      titulo,
      el('p', { class: 'subtitulo' }, `${j.nombre}: ${entradas.map((e) => e.titulo).join(' + ')}`),
      el('ul', { class: 'rejilla-modos' },
        el('li', {}, el('a', { class: 'tarjeta-modo', href: construirUrl({ juego, banco: bancos.join('+'), modo: 'alumno' }) },
          el('span', { class: 'tarjeta-modo-nombre' }, 'Jugar solo'),
          el('span', {}, 'Modo alumno: en el móvil o el ordenador, escribiendo las respuestas. Al final, repaso de fallos y código de resultado.'))),
        el('li', {}, el('a', { class: 'tarjeta-modo clase', href: construirUrl({ juego, banco: bancos.join('+'), modo: 'clase' }) },
          el('span', { class: 'tarjeta-modo-nombre' }, 'Modo clase'),
          el('span', {}, 'Para el proyector, por equipos. La profesora valida en voz alta con «Acierto», «Fallo» o «Pasapalabra».'))),
      ),
    ));
    enfocar(titulo);
  }

  /* ---------- Juego ---------- */

  async function lanzar(juego, ids, modo) {
    const mi = rutaActual;
    const j = JUEGOS[juego];
    const entradas = ids.map((id) => catalogo.bancos.find((b) => b.id === id));
    if (entradas.some((e) => !e) || entradas.some((e) => !j.admite.includes(e.juego))) {
      mostrarError('Ese tema no existe o no sirve para este juego.', null, construirUrl({ juego }));
      return;
    }
    document.title = `${j.nombre} · ${entradas.map((e) => e.titulo).join(' + ')}`;
    Comun.reemplazar(app, el('p', { class: 'cargando', role: 'status' }, 'Cargando preguntas…'));
    let bancos;
    try {
      bancos = await Promise.all(entradas.map(cargarBanco));
    } catch (e) {
      if (mi === rutaActual) mostrarError('No se han podido cargar las preguntas.', e, construirUrl({ juego }));
      return;
    }
    if (mi !== rutaActual) return; // el usuario ya ha cambiado de pantalla
    if (modo === 'clase') document.body.classList.add('modo-clase');
    Juegos[juego].iniciar(app, {
      bancos,
      entradas,
      modo,
      scorm: enScorm,
      catalogo,
      cargarBanco,
      urlMenu: enScorm && !Scorm.conMenu() ? construirUrl({ juego, banco: ids.join('+') }) : construirUrl({ juego, modo: modo === 'clase' ? 'clase' : null }),
    });
  }

  async function cargarBanco(entrada) {
    const banco = await Comun.cargarJSON(entrada.ruta);
    banco.id = banco.id || entrada.id;
    banco.titulo = banco.titulo || entrada.titulo;
    return banco;
  }

  function mostrarError(texto, error, volverA) {
    if (error) console.error(error);
    const desdeArchivo = location.protocol === 'file:';
    const titulo = el('h1', {}, 'Algo ha fallado');
    Comun.reemplazar(app, el('section', { class: 'tarjeta', role: 'alert' },
      titulo,
      el('p', {}, texto),
      desdeArchivo ? el('p', {}, 'Parece que has abierto el archivo con doble clic. Los temas solo cargan desde un servidor: consulta el README («Probar en tu ordenador»).') : null,
      error ? el('p', { class: 'nota' }, error.message) : null,
      el('a', { class: 'btn', href: volverA || './' }, 'Volver'),
    ));
    enfocar(titulo);
  }

  const ICONOS = { rosco: iconoRosco, ruleta: iconoRuleta, test: iconoTest, clasificar: iconoClasificar, pares: iconoPares, analisis: iconoAnalisis };

  function iconoPares() {
    return svg('<rect x="6" y="8" width="52" height="20" rx="6" fill="#1f5fbf"/><rect x="6" y="36" width="52" height="20" rx="6" fill="#0e7490"/>'
      + '<rect x="30" y="13" width="22" height="10" rx="3" fill="#fde68a"/><rect x="26" y="41" width="26" height="10" rx="3" fill="#fde68a"/>'
      + '<rect x="12" y="16" width="12" height="4" rx="2" fill="#fff"/><rect x="12" y="44" width="9" height="4" rx="2" fill="#fff"/>');
  }

  function iconoAnalisis() {
    return svg('<rect x="4" y="10" width="14" height="10" rx="3" fill="currentColor"/><rect x="21" y="10" width="18" height="10" rx="3" fill="currentColor"/>'
      + '<rect x="42" y="10" width="18" height="10" rx="3" fill="currentColor"/>'
      + '<rect x="4" y="26" width="14" height="9" rx="2" fill="#1f5fbf"/><rect x="21" y="26" width="39" height="9" rx="2" fill="#17803d"/>'
      + '<rect x="4" y="41" width="56" height="9" rx="2" fill="#ca8a04"/>');
  }

  function svg(contenido) {
    const ns = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(ns, 'svg');
    s.setAttribute('viewBox', '0 0 64 64');
    s.innerHTML = contenido; // dibujo fijo del propio código, sin datos externos
    return s;
  }

  function iconoTest() {
    return svg('<rect x="8" y="6" width="48" height="52" rx="8" fill="#1f5fbf"/>'
      + '<circle cx="20" cy="22" r="5" fill="#fff"/><rect x="30" y="19" width="18" height="6" rx="3" fill="#fff"/>'
      + '<circle cx="20" cy="40" r="5" fill="#fff"/><rect x="30" y="37" width="18" height="6" rx="3" fill="#fff"/>'
      + '<path d="M16 40l3 3 6-7" stroke="#17803d" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>');
  }

  function iconoClasificar() {
    return svg('<rect x="6" y="34" width="22" height="22" rx="4" fill="#1f5fbf"/><rect x="36" y="34" width="22" height="22" rx="4" fill="#1d7a52"/>'
      + '<rect x="18" y="6" width="28" height="16" rx="4" fill="#ca8a04"/><path d="M32 23v7m-4-3l4 4 4-4" stroke="#1f2937" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>');
  }

  function iconoRosco() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 64 64');
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 2 * Math.PI;
      const c = document.createElementNS(ns, 'circle');
      c.setAttribute('cx', (32 + 24 * Math.cos(a)).toFixed(1));
      c.setAttribute('cy', (32 + 24 * Math.sin(a)).toFixed(1));
      c.setAttribute('r', '5');
      c.setAttribute('fill', i % 3 === 0 ? '#17803d' : 'currentColor');
      svg.append(c);
    }
    return svg;
  }

  function iconoRuleta() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 64 64');
    const colores = ['#1f5fbf', '#a3324a', '#1d7a52', '#ca8a04', '#0e7490', '#7e22ce'];
    colores.forEach((color, i) => {
      const a0 = (i / 6) * 2 * Math.PI - Math.PI / 2;
      const a1 = ((i + 1) / 6) * 2 * Math.PI - Math.PI / 2;
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', `M32 34 L${32 + 26 * Math.cos(a0)} ${34 + 26 * Math.sin(a0)} A26 26 0 0 1 ${32 + 26 * Math.cos(a1)} ${34 + 26 * Math.sin(a1)} Z`);
      p.setAttribute('fill', color);
      svg.append(p);
    });
    const t = document.createElementNS(ns, 'path');
    t.setAttribute('d', 'M26 2 L38 2 L32 12 Z');
    t.setAttribute('fill', 'currentColor');
    svg.append(t);
    return svg;
  }

  arrancar();
})();
