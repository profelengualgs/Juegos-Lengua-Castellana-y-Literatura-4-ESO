/* Utilidades comunes a todos los juegos.
   Nada de este fichero envía datos fuera del dispositivo. */
'use strict';

const Comun = (() => {
  const PREFIJO = 'repaso-lengua-4eso:';
  // Sal fija del repositorio para el código de resultado. Está a la vista:
  // el código disuade, pero no es seguridad real (ver README).
  const SAL = 'IESGF-4D-2026/27';
  const ALFABETO_CODIGO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin 0/O ni 1/I

  const LETRAS_ROSCO = 'A B C D E F G H I J L M N Ñ O P Q R S T U V X Y Z'.split(' ');

  const COLORES_BLOQUE = {
    gramatica: '#1f5fbf',
    literatura: '#a3324a',
    textos: '#1d7a52',
  };
  const NOMBRES_BLOQUE = { gramatica: 'Gramática', literatura: 'Literatura', textos: 'Textos' };

  // Colores para equipos (todos con contraste AA sobre blanco y con texto blanco).
  const COLORES_EQUIPO = [
    { nombre: 'Azul', valor: '#1f5fbf' },
    { nombre: 'Rojo', valor: '#c0262d' },
    { nombre: 'Verde', valor: '#17803d' },
    { nombre: 'Morado', valor: '#6d28d9' },
    { nombre: 'Naranja', valor: '#b45309' },
    { nombre: 'Turquesa', valor: '#0e7490' },
  ];

  /* ---------- DOM ---------- */

  function el(etiqueta, atributos, ...hijos) {
    const nodo = document.createElement(etiqueta);
    for (const [clave, valor] of Object.entries(atributos || {})) {
      if (valor == null || valor === false) continue;
      if (clave === 'class') nodo.className = valor;
      else if (clave === 'text') nodo.textContent = valor;
      else if (clave.startsWith('on') && typeof valor === 'function') nodo.addEventListener(clave.slice(2), valor);
      else nodo.setAttribute(clave, valor === true ? '' : valor);
    }
    for (const hijo of hijos.flat(Infinity)) {
      if (hijo == null || hijo === false) continue;
      nodo.append(hijo instanceof Node ? hijo : String(hijo));
    }
    return nodo;
  }

  /** Como replaceChildren, pero ignora null/false y aplana listas. */
  function reemplazar(nodo, ...hijos) {
    nodo.replaceChildren(...hijos.flat(Infinity).filter((h) => h != null && h !== false));
    return nodo;
  }

  let temporizadorAnuncio = null;
  /** Lee el mensaje en voz alta a quien use lector de pantalla. */
  function anunciar(mensaje) {
    const zona = document.getElementById('anuncios');
    if (!zona) return;
    zona.textContent = '';
    clearTimeout(temporizadorAnuncio);
    temporizadorAnuncio = setTimeout(() => { zona.textContent = mensaje; }, 60);
  }

  function enfocar(nodo) {
    if (!nodo) return;
    if (!nodo.hasAttribute('tabindex') && !/^(BUTTON|INPUT|SELECT|TEXTAREA|A)$/.test(nodo.tagName)) {
      nodo.setAttribute('tabindex', '-1');
    }
    nodo.focus({ preventScroll: false });
  }

  /* ---------- Limpieza al cambiar de pantalla ---------- */

  const tareasSalida = [];
  function alSalir(fn) { tareasSalida.push(fn); }
  function limpiar() {
    while (tareasSalida.length) {
      try { tareasSalida.pop()(); } catch (e) { console.error(e); }
    }
  }
  function escuchar(objetivo, evento, fn, opciones) {
    objetivo.addEventListener(evento, fn, opciones);
    alSalir(() => objetivo.removeEventListener(evento, fn, opciones));
  }

  /* ---------- Datos ---------- */

  async function cargarJSON(ruta) {
    const respuesta = await fetch(ruta, { cache: 'no-cache' });
    if (!respuesta.ok) throw new Error(`No se pudo cargar ${ruta} (error ${respuesta.status}).`);
    return respuesta.json();
  }

  function params() { return new URLSearchParams(location.search); }

  function barajar(lista) {
    const copia = lista.slice();
    for (let i = copia.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copia[i], copia[j]] = [copia[j], copia[i]];
    }
    return copia;
  }
  function azar(lista) { return lista[Math.floor(Math.random() * lista.length)]; }

  /* ---------- Corrección tolerante ---------- */

  /** Quita tildes y diéresis, pero conserva la ñ. */
  function sinTildes(texto) {
    return String(texto)
      .replace(/ñ/g, '\u0001').replace(/Ñ/g, '\u0002')
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/\u0001/g, 'ñ').replace(/\u0002/g, 'Ñ');
  }

  /** Minúsculas, sin tildes, sin signos, sin espacios sobrantes ni artículo inicial. */
  function normalizar(texto) {
    let t = sinTildes(String(texto ?? '').toLowerCase());
    t = t.replace(/[.,;:¿?¡!«»"“”'‘’()[\]\-–—…/]/g, ' ').replace(/\s+/g, ' ').trim();
    t = t.replace(/^(el|la|los|las) /, '');
    return t;
  }

  function esCorrecta(entrada, respuesta, aceptadas) {
    const e = normalizar(entrada);
    if (!e) return false;
    return [respuesta, ...(aceptadas || [])].some((r) => normalizar(r) === e);
  }

  /* ---------- localStorage (siempre con try/catch) ---------- */

  const almacen = {
    leer(clave, porDefecto) {
      try {
        const v = localStorage.getItem(PREFIJO + clave);
        return v === null ? porDefecto : JSON.parse(v);
      } catch { return porDefecto; }
    },
    guardar(clave, valor) {
      try { localStorage.setItem(PREFIJO + clave, JSON.stringify(valor)); } catch { /* sin espacio o bloqueado */ }
    },
  };

  /** Guarda la mejor puntuación de un juego y banco. Devuelve true si es récord. */
  function guardarMejor(juego, banco, aciertos, total) {
    const clave = `mejor:${juego}:${banco}`;
    const previo = almacen.leer(clave, null);
    const pct = total ? aciertos / total : 0;
    if (!previo || pct > previo.aciertos / previo.total) {
      almacen.guardar(clave, { aciertos, total, fecha: fechaHoy() });
      return true;
    }
    return false;
  }
  function leerMejor(juego, banco) { return almacen.leer(`mejor:${juego}:${banco}`, null); }

  /* ---------- Sonido (apagado por defecto) ---------- */

  const sonido = (() => {
    let ctx = null;
    let activo = almacen.leer('sonido', false) === true;
    function tono(frecuencias, duracion = 0.12, forma = 'sine', volumen = 0.18) {
      if (!activo) return;
      try {
        ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
        const t0 = ctx.currentTime;
        frecuencias.forEach((f, i) => {
          const osc = ctx.createOscillator();
          const gan = ctx.createGain();
          osc.type = forma;
          osc.frequency.value = f;
          const inicio = t0 + i * duracion;
          gan.gain.setValueAtTime(0.0001, inicio);
          gan.gain.exponentialRampToValueAtTime(volumen, inicio + 0.01);
          gan.gain.exponentialRampToValueAtTime(0.0001, inicio + duracion);
          osc.connect(gan).connect(ctx.destination);
          osc.start(inicio);
          osc.stop(inicio + duracion + 0.02);
        });
      } catch { /* sin audio */ }
    }
    return {
      get activo() { return activo; },
      alternar() { activo = !activo; almacen.guardar('sonido', activo); if (activo) tono([660], 0.08); return activo; },
      acierto() { tono([660, 880], 0.1); },
      fallo() { tono([311, 233], 0.16, 'triangle'); },
      pasar() { tono([520], 0.08, 'triangle', 0.12); },
      tiempo() { tono([880, 660, 440], 0.14, 'square', 0.1); },
      fin() { tono([523, 659, 784, 1047], 0.12); },
      giro() { tono([440, 494], 0.05, 'square', 0.08); },
    };
  })();

  /* ---------- Reloj de cuenta atrás ---------- */

  class Reloj {
    constructor(ms, { alTick, alAcabar } = {}) {
      this.restante = ms;
      this.total = ms;
      this.corriendo = false;
      this.alTick = alTick || (() => {});
      this.alAcabar = alAcabar || (() => {});
      this.id = null;
      alSalir(() => clearInterval(this.id));
    }
    iniciar() {
      if (this.corriendo || this.restante <= 0) return;
      this.corriendo = true;
      this.t0 = performance.now();
      this.id = setInterval(() => this._tick(), 100);
      this.alTick(this.restante);
    }
    parar() {
      if (!this.corriendo) return;
      this._tick();
      clearInterval(this.id);
      this.corriendo = false;
    }
    _tick() {
      const ahora = performance.now();
      this.restante -= ahora - this.t0;
      this.t0 = ahora;
      if (this.restante <= 0) {
        this.restante = 0;
        clearInterval(this.id);
        this.corriendo = false;
        this.alTick(0);
        this.alAcabar();
        return;
      }
      this.alTick(this.restante);
    }
    get usado() { return this.total - this.restante; }
  }

  function formatearTiempo(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
  function describirDuracion(segundos) {
    const m = Math.floor(segundos / 60);
    const s = Math.round(segundos % 60);
    if (!m) return `${s} s`;
    return s ? `${m} min ${s} s` : `${m} min`;
  }

  /* ---------- Fechas ---------- */

  function fechaHoy(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function horaAhora(d = new Date()) {
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
  function fechaLegible(iso) {
    const [a, m, d] = iso.split('-');
    return `${d}/${m}/${a}`;
  }

  /* ---------- Código de resultado ---------- */

  // cyrb53: hash rápido no criptográfico (vale también por http, sin crypto.subtle).
  function hash53(texto) {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < texto.length; i++) {
      const c = texto.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 2654435761);
      h2 = Math.imul(h2 ^ c, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
    h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
    h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return 4294967296 * (2097151 & h2) + (h1 >>> 0);
  }

  function normalizarNombre(nombre) {
    return sinTildes(String(nombre || '')).toUpperCase().replace(/\s+/g, ' ').trim();
  }

  /** datos: { juego, banco, puntuacion: "18/25", fecha: "AAAA-MM-DD", hora: "HH:MM", nombre } */
  function codigoResultado(datos) {
    const cadena = [
      String(datos.juego).trim().toLowerCase(),
      String(datos.banco).trim().toLowerCase(),
      String(datos.puntuacion).replace(/\s+/g, ''),
      String(datos.fecha).trim(),
      String(datos.hora).trim(),
      normalizarNombre(datos.nombre),
      SAL,
    ].join('|');
    let n = hash53(cadena);
    let codigo = '';
    for (let i = 0; i < 6; i++) {
      codigo += ALFABETO_CODIGO[n % 32];
      n = Math.floor(n / 32);
    }
    return codigo;
  }

  const NOMBRES_JUEGO = { rosco: 'Rosco', ruleta: 'Ruleta', test: 'Test', clasificar: 'Clasificar', pares: 'Pares mínimos', analisis: 'Análisis guiado' };

  /**
   * Bloque para pedir nombre corto o número de lista y mostrar el código.
   * No guarda el nombre en ningún sitio.
   */
  function panelCodigo({ juego, banco, tituloBanco, puntuacion }) {
    const caja = el('section', { class: 'panel-codigo', 'aria-labelledby': 'titulo-codigo' });
    const idCampo = 'campo-nombre-codigo';
    const salida = el('div', { class: 'codigo-salida', 'aria-live': 'polite' });
    const campo = el('input', {
      id: idCampo, type: 'text', maxlength: '24', autocomplete: 'off', autocapitalize: 'words',
      spellcheck: 'false', placeholder: 'Ej.: Lucía M. o 14', enterkeyhint: 'done',
    });
    const formulario = el('form', { class: 'fila-formulario', onsubmit: (ev) => {
      ev.preventDefault();
      const nombre = campo.value.trim();
      if (!nombre) { campo.focus(); anunciar('Escribe tu nombre corto o tu número de lista.'); return; }
      const ahora = new Date();
      const datos = { juego, banco, puntuacion, fecha: fechaHoy(ahora), hora: horaAhora(ahora), nombre };
      const codigo = codigoResultado(datos);
      reemplazar(salida,
        el('dl', { class: 'codigo-datos' },
          el('dt', {}, 'Nombre'), el('dd', {}, nombre),
          el('dt', {}, 'Juego'), el('dd', {}, NOMBRES_JUEGO[juego] || juego),
          el('dt', {}, 'Tema'), el('dd', {}, tituloBanco, el('br'), el('small', {}, banco)),
          el('dt', {}, 'Puntuación'), el('dd', {}, puntuacion),
          el('dt', {}, 'Fecha y hora'), el('dd', {}, `${fechaLegible(datos.fecha)} · ${datos.hora}`),
        ),
        el('p', { class: 'codigo-valor' }, el('span', {}, 'Código: '), el('strong', {}, codigo)),
        el('p', { class: 'nota' }, 'Haz una captura de pantalla y entrégasela a tu profesora. Tu nombre no se guarda ni se envía a ningún sitio.'),
      );
      anunciar(`Código de resultado: ${codigo.split('').join(' ')}`);
    } },
      el('label', { for: idCampo }, 'Nombre corto o número de lista'),
      el('div', { class: 'fila-botones' }, campo, el('button', { class: 'btn primario', type: 'submit' }, 'Ver mi código')),
    );
    caja.append(el('h3', { id: 'titulo-codigo' }, 'Código de resultado'), formulario, salida);
    return caja;
  }

  /** Bloque de corrección: respuesta correcta + explicación y ejemplo si existen. */
  function bloqueSolucion(item, { dada } = {}) {
    return el('div', { class: 'solucion' },
      dada ? el('p', {}, el('span', { class: 'etiqueta-suave' }, 'Tu respuesta: '), el('s', {}, dada)) : null,
      el('p', {}, el('span', { class: 'etiqueta-suave' }, 'Respuesta correcta: '), el('strong', {}, item.respuesta)),
      item.explicacion ? el('p', { class: 'explicacion' }, item.explicacion) : null,
      item.ejemplo ? el('p', { class: 'ejemplo' }, el('span', { class: 'etiqueta-suave' }, 'Ejemplo: '), item.ejemplo) : null,
    );
  }

  /** Atajos de teclado del modo clase. Ignora pulsaciones dentro de campos. */
  function atajosClase(mapa) {
    escuchar(document, 'keydown', (ev) => {
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (ev.target.closest && ev.target.closest('input, select, textarea, [contenteditable]')) return;
      const tecla = ev.key === ' ' ? 'espacio' : ev.key.toLowerCase();
      const fn = mapa[tecla];
      if (!fn) return;
      ev.preventDefault();
      if (ev.repeat) return;
      fn();
    });
    // Evita que Espacio «pulse» además el botón que tenga el foco.
    escuchar(document, 'keyup', (ev) => {
      if (ev.key === ' ' && ev.target.tagName === 'BUTTON') ev.preventDefault();
    });
  }

  return {
    LETRAS_ROSCO, COLORES_BLOQUE, NOMBRES_BLOQUE, COLORES_EQUIPO, NOMBRES_JUEGO,
    el, reemplazar, anunciar, enfocar, alSalir, limpiar, escuchar,
    cargarJSON, params, barajar, azar,
    sinTildes, normalizar, esCorrecta,
    almacen, guardarMejor, leerMejor, sonido,
    Reloj, formatearTiempo, describirDuracion,
    fechaHoy, horaAhora, fechaLegible,
    codigoResultado, normalizarNombre, panelCodigo, bloqueSolucion, atajosClase,
  };
})();

window.Juegos = window.Juegos || {};
