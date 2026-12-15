/* Piezas compartidas por los juegos de preguntas (Test, Clasificar, Ruleta):
   convertir bancos en preguntas, preguntar al alumno, resumen final y partida por equipos. */
'use strict';

const Preguntas = (() => {
  const { el, anunciar, enfocar, sonido, Reloj, formatearTiempo } = Comun;

  /* ---------- De banco a preguntas ---------- */

  /**
   * Convierte cualquier banco admitido en una lista homogénea de preguntas:
   * { tipo: 'test'|'abierta', previo?, enunciado, opciones?, correcta?, respuesta, aceptadas?, explicacion?, ejemplo? }
   * maxOpciones limita las opciones que salen de las cajas de un banco de clasificar.
   */
  function itemsDeBanco(banco, { maxOpciones = 4 } = {}) {
    if (Array.isArray(banco.letras)) {
      return banco.letras.flatMap((l) => (l.pistas || []).map((p) => ({
        tipo: 'abierta',
        previo: l.tipo === 'contiene' ? `Contiene la ${l.letra}` : `Empieza por ${l.letra}`,
        enunciado: p.definicion,
        respuesta: p.respuesta,
        aceptadas: p.aceptadas || [],
        explicacion: p.explicacion,
        ejemplo: p.ejemplo,
      })));
    }
    if (Array.isArray(banco.preguntas)) {
      return banco.preguntas
        .filter((p) => (p.tipo === 'test' && Array.isArray(p.opciones)) || p.tipo === 'abierta')
        .map((p) => (p.tipo === 'test'
          ? { ...p, respuesta: p.opciones[p.correcta] }
          : { ...p, aceptadas: p.aceptadas || [] }));
    }
    if (Array.isArray(banco.cajas) && Array.isArray(banco.elementos)) {
      return banco.elementos.map((e) => {
        let opciones = banco.cajas.slice();
        if (opciones.length > maxOpciones) {
          const otras = Comun.barajar(opciones.filter((c) => c !== e.caja)).slice(0, maxOpciones - 1);
          opciones = banco.cajas.filter((c) => c === e.caja || otras.includes(c)); // mantiene el orden del banco
        }
        return {
          tipo: 'test',
          previo: banco.pregunta || '¿Dónde lo clasificarías?',
          enunciado: e.texto,
          opciones,
          correcta: opciones.indexOf(e.caja),
          respuesta: e.caja,
          explicacion: e.explicacion,
          ejemplo: e.ejemplo,
        };
      });
    }
    return [];
  }

  /** Copia de la pregunta con las opciones en otro orden (para que no se aprendan la posición). */
  function barajarOpciones(item) {
    if (item.tipo !== 'test') return item;
    const orden = Comun.barajar(item.opciones.map((_, i) => i));
    return { ...item, opciones: orden.map((i) => item.opciones[i]), correcta: orden.indexOf(item.correcta) };
  }

  /** Saca preguntas sin repetir hasta agotar el banco; luego vuelve a barajar. */
  class Mazo {
    constructor(items) { this.items = items; this.pila = []; }
    sacar() {
      if (!this.pila.length) this.pila = Comun.barajar(this.items);
      return this.pila.pop();
    }
  }

  /** «Rosco de literatura: Realismo y Naturalismo» → «Realismo y Naturalismo» */
  function tituloCorto(titulo) {
    let t = String(titulo);
    if (t.includes(':')) t = t.split(':').slice(1).join(':').trim();
    else t = t.replace(/^(Rosco|Test|Clasifica(r)?)\s+(de\s+)?/i, '');
    return t.charAt(0).toUpperCase() + t.slice(1);
  }

  /* ---------- Una pregunta en modo alumno ---------- */

  let contadorIds = 0;

  /**
   * Muestra una pregunta en `zona` y corrige.
   * opciones: { cabecera: [nodos], segundos, relojNodo, textoSeguir, alResponder(ok, dada, porTiempo), alSeguir() }
   */
  function preguntaAlumno(zona, item, opciones) {
    const { cabecera = [], segundos = 0, relojNodo = null, textoSeguir = 'Siguiente', alResponder, alSeguir } = opciones;
    const id = `pregunta-${++contadorIds}`;
    let respondida = false;
    let reloj = null;
    const resultado = el('div', { class: 'correccion', hidden: true });
    let cuerpo;
    let campo = null;

    if (item.tipo === 'test') {
      cuerpo = el('div', { class: 'opciones-test', role: 'group', 'aria-labelledby': id },
        item.opciones.map((op, i) => el('button', { class: 'btn opcion', type: 'button', onclick: () => corregir(i === item.correcta, op, i) }, op)));
    } else {
      campo = el('input', { id: `${id}-campo`, type: 'text', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off',
        spellcheck: 'false', enterkeyhint: 'send', 'aria-describedby': id });
      const aviso = el('p', { class: 'mensaje-campo', role: 'status' });
      cuerpo = el('form', { class: 'formulario-respuesta', onsubmit: (ev) => {
        ev.preventDefault();
        if (!campo.value.trim()) { aviso.textContent = 'Escribe una respuesta o pulsa «No lo sé».'; return; }
        corregir(Comun.esCorrecta(campo.value, item.respuesta, item.aceptadas), campo.value.trim());
      } },
      el('label', { for: `${id}-campo`, class: 'solo-lectores' }, 'Tu respuesta'),
      campo,
      el('div', { class: 'fila-botones' },
        el('button', { type: 'submit', class: 'btn primario' }, 'Responder'),
        el('button', { type: 'button', class: 'btn', onclick: () => corregir(false, '') }, 'No lo sé')),
      aviso);
      campo.addEventListener('focus', () => {
        if (matchMedia('(max-width: 819px)').matches) setTimeout(() => zona.scrollIntoView({ block: 'start', behavior: 'smooth' }), 250);
      });
    }

    Comun.reemplazar(zona,
      cabecera,
      item.previo ? el('p', { class: 'pregunta-tipo' }, item.previo) : null,
      el('p', { class: 'pregunta-definicion', id }, item.enunciado),
      cuerpo,
      resultado);
    zona.hidden = false;
    const movil = matchMedia('(max-width: 819px)').matches;
    zona.scrollIntoView({ block: movil ? 'start' : 'nearest', behavior: 'smooth' });
    if (campo) campo.focus({ preventScroll: true });
    else cuerpo.querySelector('button').focus({ preventScroll: true });

    if (segundos) {
      if (relojNodo) relojNodo.hidden = false;
      reloj = new Reloj(segundos * 1000, {
        alTick: (ms) => {
          if (!relojNodo) return;
          relojNodo.textContent = `⏱ ${formatearTiempo(ms)}`;
          relojNodo.classList.toggle('poco-tiempo', ms <= 10000);
        },
        alAcabar: () => { sonido.tiempo(); corregir(false, campo ? campo.value.trim() : '', null, true); },
      });
      reloj.iniciar();
    }

    function corregir(ok, dada, indice, porTiempo = false) {
      if (respondida) return;
      respondida = true;
      reloj?.parar();
      if (item.tipo === 'test') {
        cuerpo.querySelectorAll('button').forEach((b, i) => {
          b.disabled = true;
          if (i === item.correcta) { b.classList.add('correcta'); b.prepend(el('span', { 'aria-hidden': 'true' }, '✓ ')); }
          else if (i === indice) { b.classList.add('incorrecta'); b.prepend(el('span', { 'aria-hidden': 'true' }, '✗ ')); }
        });
      } else {
        cuerpo.hidden = true;
      }
      alResponder?.(ok, dada, porTiempo);
      const botonSeguir = el('button', { class: 'btn primario', type: 'button', onclick: () => alSeguir?.() }, textoSeguir);
      if (ok) {
        sonido.acierto();
        Comun.reemplazar(resultado,
          el('p', { class: 'resultado-acierto' }, el('span', { 'aria-hidden': 'true' }, '✓ '), '¡Correcto!'),
          item.tipo === 'test' ? null : el('p', {}, el('strong', {}, item.respuesta)),
          item.explicacion ? el('p', { class: 'explicacion' }, item.explicacion) : null,
          item.ejemplo ? el('p', { class: 'ejemplo' }, el('span', { class: 'etiqueta-suave' }, 'Ejemplo: '), item.ejemplo) : null,
          botonSeguir);
        anunciar(`Correcto. ${item.respuesta}.`);
      } else {
        sonido.fallo();
        Comun.reemplazar(resultado,
          el('p', { class: 'resultado-fallo' }, el('span', { 'aria-hidden': 'true' }, '✗ '),
            porTiempo ? 'Se acabó el tiempo' : dada ? 'No es correcto' : 'Sin respuesta'),
          Comun.bloqueSolucion(item, { dada: item.tipo === 'test' ? '' : dada }),
          botonSeguir);
        anunciar(`${porTiempo ? 'Se acabó el tiempo' : 'Fallo'}. La respuesta correcta es ${item.respuesta}.`);
      }
      resultado.hidden = false;
      botonSeguir.focus({ preventScroll: true });
      resultado.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }

    return { detener: () => reloj?.parar() };
  }

  /* ---------- Resumen final del modo alumno ---------- */

  /**
   * historial: [{ item, acierto, dada }]
   * datos: { juego, idBanco, tituloBanco, total, repaso, ctx, alRepetir(fallos), alOtraVez(), textoRecord }
   */
  function resumenAlumno(contenedor, historial, datos) {
    const { juego, idBanco, tituloBanco, total, repaso, ctx, alRepetir, alOtraVez, textoRecord, extra } = datos;
    Comun.limpiar();
    const aciertos = historial.filter((h) => h.acierto).length;
    const fallos = historial.filter((h) => !h.acierto);
    sonido.fin();
    let record = false;
    if (!repaso) {
      record = Comun.guardarMejor(juego, idBanco, aciertos, total);
      if (ctx.scorm) Scorm.enviarPuntuacion((aciertos / total) * 100);
    }
    const titulo = el('h1', {}, repaso ? 'Repaso terminado' : '¡Partida terminada!');
    let bloqueFinal = null;
    if (!repaso && ctx.scorm) {
      bloqueFinal = el('p', { class: 'aviso-scorm' }, `${Scorm.conMenu() ? 'Tu nota en este tema' : 'Tu nota'} (${Math.round((aciertos / total) * 100)} / 100) se ha enviado al Aula Virtual.`);
    } else if (!repaso) {
      bloqueFinal = Comun.panelCodigo({ juego, banco: idBanco, tituloBanco, puntuacion: `${aciertos}/${total}` });
    }

    Comun.reemplazar(contenedor, el('section', { class: 'tarjeta resumen' },
      titulo,
      el('p', { class: 'puntuacion-grande' }, el('strong', {}, `${aciertos}`), ` / ${total} aciertos`),
      extra || null,
      record && aciertos > 0 ? el('p', { class: 'record' }, `★ ${textoRecord || '¡Tu mejor resultado en este tema!'}`) : null,
      repaso ? el('p', { class: 'nota' }, 'Ronda de repaso: no cuenta para el código de resultado.') : null,
      el('div', { class: 'fila-botones' },
        fallos.length ? el('button', { class: 'btn primario', onclick: () => alRepetir(fallos) }, 'Repetir solo lo que fallé') : null,
        el('button', { class: 'btn', onclick: alOtraVez }, 'Jugar otra vez'),
        ctx.scorm && !Scorm.conMenu() ? null : el('a', { class: 'btn', href: ctx.urlMenu }, 'Menú'),
      ),
      bloqueFinal,
      el('section', { class: 'seccion-lista' },
        el('h2', {}, 'Repaso de las preguntas'),
        el('ol', { class: 'lista-preguntas' }, historial.map((h) => el('li', { class: h.acierto ? 'acierto' : 'fallo' },
          el('p', {}, el('span', { 'aria-hidden': 'true' }, h.acierto ? '✓ ' : '✗ '), el('span', { class: 'solo-lectores' }, h.acierto ? 'Acierto: ' : 'Fallo: '),
            h.item.previo ? `${h.item.previo}: ` : '', h.item.enunciado),
          Comun.bloqueSolucion(h.item, { dada: h.acierto ? '' : h.dada }))))),
    ));
    enfocar(titulo);
    anunciar(`${repaso ? 'Repaso terminado' : 'Partida terminada'}. ${aciertos} aciertos de ${total}.`);
  }

  /* ---------- Equipos (modo clase) ---------- */

  function selectorColor(nombre, valorActual, alCambiar) {
    return el('fieldset', { class: 'selector-color' },
      el('legend', {}, 'Color'),
      Comun.COLORES_EQUIPO.map((c) => {
        const id = `${nombre}-${c.valor.slice(1)}`;
        return el('label', { class: 'muestra-color', for: id, style: `--muestra:${c.valor}`, title: c.nombre },
          el('input', { type: 'radio', name: nombre, id, value: c.valor, checked: c.valor === valorActual, onchange: () => alCambiar(c.valor) }),
          el('span', { class: 'solo-lectores' }, c.nombre));
      }));
  }

  /** Configuración guardada de los equipos (nombres, colores, número). */
  function leerConfigEquipos(clave, extra = {}) {
    const g = Comun.almacen.leer(clave, null) || {};
    return {
      numEquipos: g.numEquipos || 2,
      nombres: g.nombres || Comun.COLORES_EQUIPO.map((_, i) => `Equipo ${i + 1}`),
      colores: g.colores || Comun.COLORES_EQUIPO.map((c) => c.valor),
      ...extra,
      ...Object.fromEntries(Object.keys(extra).filter((k) => g[k] != null).map((k) => [k, g[k]])),
    };
  }

  /** Desplegable con el número de equipos + un bloque por equipo (nombre y color). */
  function formularioEquipos(cfg, { min = 2, max = 6 } = {}) {
    const zona = el('div', { class: 'config-equipos' });
    const pintar = () => Comun.reemplazar(zona, Array.from({ length: cfg.numEquipos }, (_, i) => el('fieldset', { class: 'config-equipo' },
      el('legend', {}, `Equipo ${i + 1}`),
      el('label', { for: `nombre-${i}` }, 'Nombre'),
      el('input', { id: `nombre-${i}`, type: 'text', maxlength: '20', value: cfg.nombres[i], oninput: (ev) => { cfg.nombres[i] = ev.target.value; } }),
      selectorColor(`color-${i}`, cfg.colores[i], (v) => { cfg.colores[i] = v; }),
    )));
    pintar();
    const selector = el('div', {}, el('label', { for: 'num-equipos' }, 'Número de equipos'),
      el('select', { id: 'num-equipos', onchange: (ev) => { cfg.numEquipos = Number(ev.target.value); pintar(); } },
        Array.from({ length: max - min + 1 }, (_, i) => min + i).map((n) => el('option', { value: n, selected: n === cfg.numEquipos }, n))));
    return { selector, zona };
  }

  function limpiarNombres(cfg) {
    cfg.nombres = cfg.nombres.map((n, i) => (n || '').trim() || `Equipo ${i + 1}`);
  }

  function crearEquipos(cfg) {
    return Array.from({ length: cfg.numEquipos }, (_, i) => ({ nombre: cfg.nombres[i], color: cfg.colores[i], puntos: 0, comodines: 0 }));
  }

  function pintarMarcador(lista, equipos, turno, activo) {
    Comun.reemplazar(lista, equipos.map((e, i) => {
      const esTurno = activo && i === turno;
      return el('li', { class: `equipo-marcador${esTurno ? ' activo' : ''}`, style: `--color-equipo:${e.color}`, 'aria-current': esTurno ? 'true' : null },
        el('span', { class: 'equipo-marcador-nombre' }, esTurno ? '▶ ' : '', e.nombre),
        el('span', { class: 'equipo-marcador-puntos' }, e.puntos, el('span', { class: 'solo-lectores' }, e.puntos === 1 ? ' punto' : ' puntos')),
        e.comodines ? el('span', { class: 'equipo-marcador-comodin', title: 'Comodines' }, '★'.repeat(e.comodines),
          el('span', { class: 'solo-lectores' }, ` ${e.comodines} ${e.comodines === 1 ? 'comodín' : 'comodines'}`)) : null);
    }));
  }

  /** ["A", "B", "C"] → "A, B y C" */
  function listaY(nombres) {
    return nombres.length < 2 ? nombres.join('') : `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`;
  }

  function clasificacion(equipos, botones) {
    const orden = equipos.slice().sort((a, b) => b.puntos - a.puntos);
    const max = orden[0].puntos;
    const ganadores = orden.filter((e) => e.puntos === max);
    anunciar(ganadores.length === 1 ? `Gana ${ganadores[0].nombre}` : 'Empate');
    return [
      ganadores.length === 1
        ? el('p', { class: 'ganador', style: `--color-equipo:${ganadores[0].color}` }, '🏆 Gana ', el('strong', {}, ganadores[0].nombre))
        : el('p', { class: 'ganador' }, `¡Empate entre ${listaY(ganadores.map((g) => g.nombre))}!`),
      el('table', { class: 'tabla-resultados' },
        el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Puesto'), el('th', { scope: 'col' }, 'Equipo'), el('th', { scope: 'col' }, 'Puntos'))),
        el('tbody', {}, orden.map((e) => el('tr', {},
          el('td', {}, orden.findIndex((o) => o.puntos === e.puntos) + 1),
          el('th', { scope: 'row' }, el('span', { class: 'punto-color', style: `background:${e.color}` }), e.nombre),
          el('td', {}, e.puntos))))),
      el('div', { class: 'fila-botones centrada' }, botones),
    ];
  }

  /* ---------- Partida por equipos con preguntas (Test, Clasificar) ---------- */

  const TIEMPOS = [0, 15, 20, 30, 45, 60, 90, 120];

  /**
   * datos: { ctx, titulo, items, clave, textoOpciones?, ayuda?, cabecera? }
   * Si una pregunta trae dibujar() o dibujarSolucion(), se usan en lugar del enunciado o de la solución en texto.
   * Cada pregunta es para un equipo; el turno rota en cada pregunta. Acierto: +1 punto.
   */
  function partidaClase(contenedor, datos) {
    const { ctx, titulo: nombreJuego, items, clave } = datos;
    const cfg = leerConfigEquipos(clave, { segundos: 30, totalPreguntas: Math.min(20, items.length) });
    configurar();

    function configurar() {
      Comun.limpiar();
      const titulo = el('h1', {}, `${nombreJuego} por equipos`);
      const { selector, zona } = formularioEquipos(cfg);
      const opcionesTotal = [...new Set([5, 10, 15, 20, 30, 40].map((n) => Math.min(n, items.length)))];
      if (!opcionesTotal.includes(cfg.totalPreguntas)) cfg.totalPreguntas = opcionesTotal[opcionesTotal.length - 1];
      Comun.reemplazar(contenedor, el('section', { class: 'tarjeta config-clase' },
        el('div', { class: 'barra-juego' }, el('a', { class: 'btn pequeno', href: ctx.urlMenu }, '← Menú')),
        titulo,
        datos.cabecera || null,
        el('p', { class: 'subtitulo' }, `${ctx.bancos.map((b) => b.titulo).join(' + ')} · ${items.length} preguntas en el banco`),
        el('div', { class: 'config-fila' },
          selector,
          el('div', {}, el('label', { for: 'segundos' }, 'Tiempo por pregunta'),
            el('select', { id: 'segundos', onchange: (ev) => { cfg.segundos = Number(ev.target.value); } },
              TIEMPOS.map((s) => el('option', { value: s, selected: s === cfg.segundos }, s ? `${s} segundos` : 'Sin tiempo')))),
          el('div', {}, el('label', { for: 'total' }, 'Preguntas en total'),
            el('select', { id: 'total', onchange: (ev) => { cfg.totalPreguntas = Number(ev.target.value); } },
              opcionesTotal.map((n) => el('option', { value: n, selected: n === cfg.totalPreguntas }, n === items.length ? `${n} (todas)` : n)))),
        ),
        zona,
        el('details', { class: 'ayuda-atajos' },
          el('summary', {}, 'Reglas y atajos de teclado'),
          el('ul', {},
            el('li', {}, 'Cada pregunta es para un equipo y el turno pasa al siguiente. Acierto: +1 punto.'),
            datos.ayuda ? el('li', {}, datos.ayuda) : null,
            el('li', {}, el('kbd', {}, 'Espacio'), ' siguiente pregunta'),
            el('li', {}, el('kbd', {}, 'A'), ' acierto · ', el('kbd', {}, 'F'), ' fallo · ', el('kbd', {}, 'P'), ' pasar'),
            el('li', {}, el('kbd', {}, 'S'), ' marcar la opción correcta antes de validar (para la profesora)'))),
        el('button', { class: 'btn primario grande', onclick: () => {
          limpiarNombres(cfg);
          Comun.almacen.guardar(clave, cfg);
          jugar();
        } }, 'Empezar'),
      ));
      enfocar(titulo);
    }

    function jugar() {
      Comun.limpiar();
      const equipos = crearEquipos(cfg);
      const mazo = Comun.barajar(items).slice(0, cfg.totalPreguntas);
      let turno = 0;
      let numero = 0;
      let fase = 'espera'; // espera | pregunta | resultado | fin
      let item = null;
      let mensaje = null;
      let reloj = null;
      let tiempoAgotado = false;
      let solucionVisible = false;

      const marcador = el('ol', { class: 'marcador-equipos', 'aria-label': 'Marcador' });
      const panel = el('section', { class: 'panel-clase panel-clase-ancho', 'aria-live': 'polite' });
      const relojNodo = el('p', { class: 'reloj-pregunta', hidden: true });
      Comun.reemplazar(contenedor, el('div', { class: 'juego-preguntas-clase' },
        el('div', { class: 'barra-juego' },
          el('a', { class: 'btn pequeno', href: ctx.urlMenu }, '← Menú'),
          el('h1', { class: 'titulo-juego' }, `${nombreJuego} por equipos`),
          el('button', { class: 'btn pequeno', onclick: () => { if (confirm('¿Terminar la partida ahora?')) terminar(); } }, 'Terminar'),
        ),
        marcador,
        relojNodo,
        panel,
      ));
      Comun.atajosClase({
        espacio: siguiente, a: () => validar('acierto'), f: () => validar('fallo'), p: () => validar('pasar'),
        s: () => { if (fase === 'pregunta') { solucionVisible = !solucionVisible; render(); } },
      });
      render();

      function render() {
        pintarMarcador(marcador, equipos, turno, fase !== 'fin');
        Comun.reemplazar(panel, contenido());
      }

      function contenido() {
        const e = equipos[turno];
        const contador = el('p', { class: 'nota' }, `Pregunta ${Math.min(numero + 1, mazo.length)} de ${mazo.length}`);
        if (fase === 'fin') {
          return clasificacion(equipos, [
            el('button', { class: 'btn primario', onclick: jugar }, 'Otra partida'),
            el('button', { class: 'btn', onclick: configurar }, 'Configurar')]);
        }
        if (fase === 'espera') {
          return [
            mensaje ? el('p', { class: `mensaje-clase ${mensaje.tipo}` }, mensaje.texto) : null,
            el('p', { class: 'turno-de', style: `--color-equipo:${e.color}` }, 'Turno de ', el('strong', {}, e.nombre)),
            el('button', { class: 'btn primario grande', onclick: siguiente }, numero ? 'Siguiente pregunta (Espacio)' : 'Empezar (Espacio)'),
            contador];
        }
        const revelar = fase === 'resultado' || solucionVisible;
        const partes = [
          el('p', { class: 'turno-de', style: `--color-equipo:${e.color}` }, el('strong', {}, e.nombre)),
          item.previo ? el('p', { class: 'pregunta-tipo grande' }, item.previo) : null,
          item.dibujar
            ? el('div', { class: 'pregunta-definicion grande' }, item.dibujar())
            : el('p', { class: 'pregunta-definicion grande' }, item.enunciado),
          item.tipo === 'test' ? el('ol', { class: `opciones-clase${item.opciones.length > 4 ? ' muchas' : ''}` }, item.opciones.map((op, i) => el('li', {
            class: revelar && i === item.correcta ? 'correcta' : '' },
          revelar && i === item.correcta ? el('span', { 'aria-hidden': 'true' }, '✓ ') : null, op))) : null,
          item.tipo !== 'test' && solucionVisible && fase === 'pregunta'
            ? (item.dibujarSolucion ? el('div', { class: 'solucion-profe' }, item.dibujarSolucion()) : el('p', { class: 'solucion-profe' }, `Solución: ${item.respuesta}`))
            : null,
        ];
        if (fase === 'pregunta') {
          if (tiempoAgotado) partes.push(el('p', { class: 'mensaje-clase tiempo' }, '⏰ ¡Tiempo!'));
          partes.push(el('div', { class: 'botones-validar' },
            el('button', { class: 'btn btn-acierto', onclick: () => validar('acierto') }, el('span', { 'aria-hidden': 'true' }, '✓ '), 'Acierto', el('kbd', {}, 'A')),
            el('button', { class: 'btn btn-fallo', onclick: () => validar('fallo') }, el('span', { 'aria-hidden': 'true' }, '✗ '), 'Fallo', el('kbd', {}, 'F')),
            el('button', { class: 'btn btn-pasar', onclick: () => validar('pasar') }, el('span', { 'aria-hidden': 'true' }, '↻ '), 'Pasar', el('kbd', {}, 'P'))),
          contador);
        } else {
          partes.push(el('div', { class: 'correccion visible' },
            mensaje ? el('p', { class: `mensaje-clase ${mensaje.tipo}` }, mensaje.texto) : null,
            item.dibujarSolucion ? item.dibujarSolucion() : Comun.bloqueSolucion(item)),
          el('button', { class: 'btn primario grande', onclick: siguiente }, numero >= mazo.length ? 'Ver clasificación (Espacio)' : 'Siguiente (Espacio)'));
        }
        return partes;
      }

      function siguiente() {
        if (fase === 'espera') {
          item = datos.barajar === false ? mazo[numero] : barajarOpciones(mazo[numero]);
          fase = 'pregunta';
          tiempoAgotado = false;
          solucionVisible = false;
          mensaje = null;
          render();
          if (cfg.segundos) {
            relojNodo.hidden = false;
            reloj = new Reloj(cfg.segundos * 1000, {
              alTick: (ms) => { relojNodo.textContent = `⏱ ${formatearTiempo(ms)}`; relojNodo.classList.toggle('poco-tiempo', ms <= 5000); },
              alAcabar: () => { tiempoAgotado = true; sonido.tiempo(); if (fase === 'pregunta') render(); },
            });
            reloj.iniciar();
          }
        } else if (fase === 'resultado') {
          if (numero >= mazo.length) { terminar(); return; }
          turno = (turno + 1) % equipos.length;
          fase = 'espera';
          mensaje = null;
          siguiente();
        }
      }

      function validar(tipo) {
        if (fase !== 'pregunta') return;
        reloj?.parar();
        reloj = null;
        relojNodo.hidden = true;
        const e = equipos[turno];
        if (tipo === 'acierto') { e.puntos++; sonido.acierto(); mensaje = { tipo: 'acierto', texto: `✓ ¡Acierto! +1 punto para ${e.nombre}` }; }
        else if (tipo === 'fallo') { sonido.fallo(); mensaje = { tipo: 'fallo', texto: `✗ Fallo de ${e.nombre}` }; }
        else { sonido.pasar(); mensaje = { tipo: 'pasar', texto: `↻ ${e.nombre} pasa` }; }
        numero++;
        fase = 'resultado';
        render();
      }

      function terminar() {
        reloj?.parar();
        relojNodo.hidden = true;
        fase = 'fin';
        sonido.fin();
        render();
      }
    }
  }

  return {
    itemsDeBanco, barajarOpciones, Mazo, tituloCorto,
    preguntaAlumno, resumenAlumno,
    selectorColor, leerConfigEquipos, formularioEquipos, limpiarNombres, crearEquipos, pintarMarcador, clasificacion,
    partidaClase,
  };
})();
