/* Ruleta: la rueda decide el tema (y, en clase, casillas especiales). */
'use strict';

(() => {
  const { el, anunciar, enfocar, sonido, Reloj, formatearTiempo } = Comun;

  const ESPECIALES = {
    doble: { etiqueta: 'Doble', color: '#ca8a04', texto: '#1f2937', ayuda: 'La pregunta vale 2 puntos.' },
    pierde: { etiqueta: 'Pierde turno', color: '#1f2937', texto: '#ffffff', ayuda: 'El turno pasa al siguiente equipo.' },
    comodin: { etiqueta: 'Comodín', color: '#7e22ce', texto: '#ffffff', ayuda: 'El equipo guarda un comodín, que anula un fallo, y vuelve a girar.' },
    robar: { etiqueta: 'Robar', color: '#be185d', texto: '#ffffff', ayuda: 'Si acierta, gana 1 punto y quita 1 punto a otro equipo.' },
  };
  const COLORES_TEMA = ['#1f5fbf', '#a3324a', '#1d7a52', '#0e7490', '#9a3412', '#475569'];
  const MAX_SEGUIDOS = 3;

  const { itemsDeBanco, Mazo, tituloCorto } = Preguntas;

  /** Oscurece un color #rrggbb (para alternar tonos cuando un tema se repite en la rueda). */
  function oscurecer(hex, f = 0.78) {
    const n = parseInt(hex.slice(1), 16);
    const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * f));
    return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  }

  function prepararTemas(ctx) {
    return ctx.bancos.map((banco, i) => ({
      id: banco.id,
      titulo: banco.titulo,
      corto: ctx.entradas[i].corto || banco.corto || tituloCorto(banco.titulo),
      color: COLORES_TEMA[i % COLORES_TEMA.length],
      mazo: new Mazo(itemsDeBanco(banco)),
    })).filter((t) => t.mazo.items.length);
  }

  /** Sectores: los temas repetidos hasta llenar la rueda y, en clase, las casillas especiales repartidas. */
  function construirSectores(temas, conEspeciales) {
    const minimo = conEspeciales ? 8 : 6;
    const repeticiones = Math.max(1, Math.ceil(minimo / temas.length));
    const deTema = [];
    for (let r = 0; r < repeticiones; r++) {
      temas.forEach((t) => deTema.push({ tipo: 'tema', tema: t, etiqueta: t.corto, color: r % 2 ? oscurecer(t.color) : t.color, texto: '#ffffff' }));
    }
    if (!conEspeciales) return deTema;
    const especiales = Object.entries(ESPECIALES).map(([clave, e]) => ({ tipo: clave, ...e }));
    const resultado = [];
    const cada = deTema.length / especiales.length;
    let siguienteEspecial = 0;
    deTema.forEach((s, i) => {
      resultado.push(s);
      if (siguienteEspecial < especiales.length && i + 1 >= Math.round((siguienteEspecial + 1) * cada)) {
        resultado.push(especiales[siguienteEspecial++]);
      }
    });
    while (siguienteEspecial < especiales.length) resultado.push(especiales[siguienteEspecial++]);
    return resultado;
  }

  /* ---------- La rueda (canvas) ---------- */

  function crearRueda(sectores) {
    const lienzo = el('canvas', { class: 'rueda-lienzo', role: 'img',
      'aria-label': `Ruleta con ${sectores.length} casillas: ${sectores.map((s) => s.etiqueta).join(', ')}` });
    const nodo = el('div', { class: 'rueda' }, lienzo, el('div', { class: 'rueda-puntero', 'aria-hidden': 'true' }));
    let rotacion = 0;
    let girando = false;

    function dibujar() {
      const tam = lienzo.clientWidth;
      if (!tam) return;
      if (Math.abs(lienzo.clientHeight - tam) > 2) lienzo.style.height = `${tam}px`; // Safari antiguo sin aspect-ratio
      const dpr = window.devicePixelRatio || 1;
      lienzo.width = Math.round(tam * dpr);
      lienzo.height = Math.round(tam * dpr);
      const c = lienzo.getContext('2d');
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const r = tam / 2;
      const a = (2 * Math.PI) / sectores.length;
      sectores.forEach((s, i) => {
        const inicio = -Math.PI / 2 + i * a;
        c.beginPath();
        c.moveTo(r, r);
        c.arc(r, r, r - 3, inicio, inicio + a);
        c.closePath();
        c.fillStyle = s.color;
        c.fill();
        c.lineWidth = 3;
        c.strokeStyle = '#ffffff';
        c.stroke();
        c.save();
        c.translate(r, r);
        c.rotate(inicio + a / 2);
        c.textAlign = 'right';
        c.textBaseline = 'middle';
        c.fillStyle = s.texto;
        // Si la etiqueta no cabe, primero se encoge la letra (hasta un 60 %) y solo después se recorta.
        const tamBase = Math.max(11, Math.min(r * 0.078, r * a * 0.42));
        const ancho = r * 0.68;
        let tamFuente = tamBase;
        const fuente = (t) => `700 ${t}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
        c.font = fuente(tamFuente);
        while (c.measureText(s.etiqueta).width > ancho && tamFuente > Math.max(10, tamBase * 0.6)) {
          tamFuente -= 0.5;
          c.font = fuente(tamFuente);
        }
        c.fillText(recortar(c, s.etiqueta, ancho), r - 14, 0);
        c.restore();
      });
      c.beginPath();
      c.arc(r, r, r * 0.11, 0, 2 * Math.PI);
      c.fillStyle = '#ffffff';
      c.fill();
      c.lineWidth = 4;
      c.strokeStyle = '#1f2937';
      c.stroke();
    }

    function recortar(c, texto, ancho) {
      if (c.measureText(texto).width <= ancho) return texto;
      let t = texto;
      while (t.length > 1 && c.measureText(`${t}…`).width > ancho) t = t.slice(0, -1);
      return `${t.trimEnd()}…`;
    }

    const observador = new ResizeObserver(() => dibujar());
    observador.observe(lienzo);
    Comun.alSalir(() => observador.disconnect());

    /** Gira y resuelve con el índice del sector que queda bajo el puntero. */
    function girar() {
      if (girando) return Promise.resolve(null);
      girando = true;
      sonido.giro();
      return new Promise((resolver) => {
        const n = sectores.length;
        const ang = 360 / n;
        const k = Math.floor(Math.random() * n);
        const theta = k * ang + ang * (0.15 + 0.7 * Math.random());
        const delta = (((-theta - rotacion) % 360) + 360) % 360;
        const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
        rotacion += (reducido ? 360 : 360 * 5) + delta;
        const duracion = reducido ? 600 : 4200;
        lienzo.style.transition = `transform ${duracion}ms cubic-bezier(.12,.6,.1,1)`;
        lienzo.style.transform = `rotate(${rotacion}deg)`;
        let hecho = false;
        const fin = () => {
          if (hecho) return;
          hecho = true;
          girando = false;
          resolver(k);
        };
        lienzo.addEventListener('transitionend', fin, { once: true });
        const t = setTimeout(fin, duracion + 250);
        Comun.alSalir(() => clearTimeout(t));
      });
    }

    requestAnimationFrame(dibujar);
    return { nodo, girar, get girando() { return girando; } };
  }

  function leyenda(sectores) {
    const vistos = new Map();
    sectores.forEach((s) => { if (!vistos.has(s.etiqueta)) vistos.set(s.etiqueta, s); });
    return el('ul', { class: 'leyenda-rueda', 'aria-label': 'Casillas de la ruleta' },
      [...vistos.values()].map((s) => el('li', {},
        el('span', { class: 'punto-color', style: `background:${s.color}` }),
        s.tipo === 'tema' ? s.tema.titulo : `${s.etiqueta}: ${s.ayuda}`)));
  }

  /* ======================================================================
     MODO ALUMNO
     ====================================================================== */

  const LONGITUDES = [
    { id: 'corta', nombre: 'Corta', preguntas: 5 },
    { id: 'normal', nombre: 'Normal', preguntas: 10 },
    { id: 'larga', nombre: 'Larga', preguntas: 15 },
  ];
  const SEGUNDOS_ALUMNO = 30;

  function modoAlumno(contenedor, ctx) {
    const temas = prepararTemas(ctx);
    const idBanco = ctx.bancos.map((b) => b.id).join('+');
    const tituloBanco = ctx.bancos.map((b) => b.titulo).join(' + ');
    let longitud = LONGITUDES[1];
    let conReloj = false;

    if (ctx.scorm) empezar(LONGITUDES[1].preguntas, false);
    else pantallaInicio();

    function pantallaInicio() {
      Comun.limpiar();
      const titulo = el('h1', {}, 'Ruleta');
      Comun.reemplazar(contenedor, el('section', { class: 'tarjeta pantalla-inicio-juego' },
        titulo,
        el('p', { class: 'subtitulo' }, 'Gira la rueda: te tocará una pregunta del tema que salga.'),
        el('div', { class: 'zona-rueda vista-previa' }, crearRueda(construirSectores(temas, false)).nodo),
        el('ul', { class: 'lista-temas' }, temas.map((t) => el('li', {}, el('span', { class: 'punto-color', style: `background:${t.color}` }), t.titulo))),
        el('fieldset', { class: 'grupo-niveles' }, el('legend', {}, '¿Cuántas preguntas?'),
          LONGITUDES.map((l) => el('label', { class: 'opcion-nivel', for: `long-${l.id}` },
            el('input', { type: 'radio', name: 'longitud', id: `long-${l.id}`, checked: l === longitud, onchange: () => { longitud = l; } }),
            el('span', { class: 'opcion-nivel-nombre' }, l.nombre),
            el('span', { class: 'opcion-nivel-detalle' }, `${l.preguntas} preguntas`)))),
        el('label', { class: 'casilla', for: 'con-reloj' },
          el('input', { type: 'checkbox', id: 'con-reloj', checked: conReloj, onchange: (ev) => { conReloj = ev.target.checked; } }),
          ` Con reloj (${SEGUNDOS_ALUMNO} s por pregunta)`),
        el('div', { class: 'fila-botones' },
          el('button', { class: 'btn primario grande', onclick: () => empezar(longitud.preguntas, conReloj) }, 'Empezar'),
          el('a', { class: 'btn', href: ctx.urlMenu }, 'Cambiar de tema'),
        ),
      ));
      enfocar(titulo);
    }

    /** repaso: lista de preguntas fijas (sin rueda) para «Repetir solo lo que fallé». */
    function empezar(totalPreguntas, relojActivo, repaso = null) {
      Comun.limpiar();
      const sectores = construirSectores(temas, false);
      const rueda = repaso ? null : crearRueda(sectores);
      const historial = [];
      let numero = 0;

      const progreso = el('span', { class: 'dato' });
      const datoAciertos = el('span', { class: 'dato dato-acierto' });
      const relojNodo = el('span', { class: 'dato-reloj', hidden: !relojActivo });
      const botonGirar = el('button', { class: 'btn primario grande', onclick: girar }, 'Girar la ruleta');
      const zonaPregunta = el('section', { class: 'panel-pregunta', 'aria-live': 'polite', hidden: true });
      const total = repaso ? repaso.length : totalPreguntas;

      Comun.reemplazar(contenedor, el('div', { class: 'juego-ruleta-alumno' },
        el('div', { class: 'barra-juego' },
          ctx.scorm && !Scorm.conMenu() ? null : el('a', { class: 'btn pequeno', href: ctx.urlMenu }, '← Menú'),
          el('h1', { class: 'titulo-juego' }, repaso ? 'Ruleta · repaso' : 'Ruleta'),
        ),
        el('div', { class: 'marcador-alumno' }, progreso, datoAciertos, relojNodo),
        rueda ? el('div', { class: 'zona-rueda' }, rueda.nodo, botonGirar) : null,
        zonaPregunta,
        rueda ? el('details', { class: 'lista-plegable' }, el('summary', {}, 'Temas de la ruleta'), leyenda(sectores)) : null,
      ));
      actualizar();
      if (repaso) siguienteRepaso(); else botonGirar.focus();

      function actualizar() {
        progreso.textContent = `Pregunta ${Math.min(numero + 1, total)} de ${total}`;
        const ac = historial.filter((h) => h.acierto).length;
        datoAciertos.textContent = `✓ ${ac}`;
        datoAciertos.setAttribute('aria-label', `${ac} aciertos`);
      }

      async function girar() {
        if (rueda.girando) return;
        botonGirar.disabled = true;
        zonaPregunta.hidden = true;
        anunciar('Girando la ruleta…');
        const k = await rueda.girar();
        if (k == null) return;
        const tema = sectores[k].tema;
        preguntar(tema.mazo.sacar(), tema);
      }

      function siguienteRepaso() {
        const { item, tema } = repaso[numero];
        preguntar(item, tema);
      }

      function preguntar(itemBanco, tema) {
        const item = Preguntas.barajarOpciones(itemBanco);
        const ultima = numero + 1 >= total;
        Preguntas.preguntaAlumno(zonaPregunta, item, {
          cabecera: [el('p', { class: 'tema-salido', style: `--color-tema:${tema.color}` }, el('span', { class: 'etiqueta-suave' }, 'Tema: '), tema.titulo)],
          segundos: relojActivo ? SEGUNDOS_ALUMNO : 0,
          relojNodo,
          textoSeguir: ultima ? 'Ver resultado' : repaso ? 'Siguiente' : 'Volver a girar',
          alResponder: (ok, dada) => { historial.push({ item: itemBanco, tema, acierto: ok, dada }); actualizar(); },
          alSeguir: () => {
            numero++;
            if (numero >= total) { terminar(); return; }
            actualizar();
            if (repaso) siguienteRepaso();
            else { zonaPregunta.hidden = true; botonGirar.disabled = false; botonGirar.focus(); }
          },
        });
      }

      function terminar() {
        Preguntas.resumenAlumno(contenedor, historial, {
          juego: 'ruleta', idBanco, tituloBanco, total, repaso: !!repaso, ctx,
          textoRecord: '¡Tu mejor resultado con estos temas!',
          alRepetir: (fallos) => empezar(0, relojActivo, fallos.map((f) => ({ item: f.item, tema: f.tema }))),
          alOtraVez: () => (ctx.scorm ? empezar(LONGITUDES[1].preguntas, false) : pantallaInicio()),
        });
      }
    }
  }

  /* ======================================================================
     MODO CLASE: de 2 a 6 equipos
     ====================================================================== */

  function modoClase(contenedor, ctx) {
    const temas = prepararTemas(ctx);
    const cfg = Preguntas.leerConfigEquipos('clase:ruleta', { segundos: 30, totalPreguntas: 20 });
    configurar();

    function configurar() {
      Comun.limpiar();
      const titulo = el('h1', {}, 'Ruleta por equipos');
      const { selector, zona: zonaEquipos } = Preguntas.formularioEquipos(cfg);
      Comun.reemplazar(contenedor, el('section', { class: 'tarjeta config-clase' },
        el('div', { class: 'barra-juego' }, el('a', { class: 'btn pequeno', href: ctx.urlMenu }, '← Menú')),
        titulo,
        el('ul', { class: 'lista-temas' }, temas.map((t) => el('li', {}, el('span', { class: 'punto-color', style: `background:${t.color}` }), t.titulo))),
        el('div', { class: 'config-fila' },
          selector,
          el('div', {}, el('label', { for: 'segundos' }, 'Tiempo por pregunta'),
            el('select', { id: 'segundos', onchange: (ev) => { cfg.segundos = Number(ev.target.value); } },
              [0, 15, 20, 30, 45, 60, 90, 120].map((s) => el('option', { value: s, selected: s === cfg.segundos }, s ? `${s} segundos` : 'Sin tiempo')))),
          el('div', {}, el('label', { for: 'total' }, 'Preguntas en total'),
            el('select', { id: 'total', onchange: (ev) => { cfg.totalPreguntas = Number(ev.target.value); } },
              [10, 15, 20, 30, 40].map((n) => el('option', { value: n, selected: n === cfg.totalPreguntas }, n)))),
        ),
        zonaEquipos,
        ayudaClase(),
        el('button', { class: 'btn primario grande', onclick: () => {
          Preguntas.limpiarNombres(cfg);
          Comun.almacen.guardar('clase:ruleta', cfg);
          jugar();
        } }, 'Empezar'),
      ));
      enfocar(titulo);
    }

    function jugar() {
      Comun.limpiar();
      const sectores = construirSectores(temas, true);
      const rueda = crearRueda(sectores);
      const equipos = Preguntas.crearEquipos(cfg);
      let turno = 0;
      let seguidos = 0;
      let preguntasHechas = 0;
      let fase = 'girar'; // girar | girando | aviso | pregunta | resultado | comodin | robar | fin
      let actual = null; // { item, tema, especial, valor }
      let mensaje = null;
      let reloj = null;
      let tiempoAgotado = false;

      const marcador = el('ol', { class: 'marcador-equipos', 'aria-label': 'Marcador' });
      const panel = el('section', { class: 'panel-clase', 'aria-live': 'polite' });
      const relojNodo = el('p', { class: 'reloj-pregunta', hidden: true });
      Comun.reemplazar(contenedor, el('div', { class: 'juego-ruleta-clase' },
        el('div', { class: 'barra-juego' },
          el('a', { class: 'btn pequeno', href: ctx.urlMenu }, '← Menú'),
          el('h1', { class: 'titulo-juego' }, 'Ruleta por equipos'),
          el('button', { class: 'btn pequeno', onclick: () => { if (confirm('¿Terminar la partida ahora?')) terminar(); } }, 'Terminar'),
        ),
        marcador,
        el('div', { class: 'tablero-ruleta-clase' },
          el('div', { class: 'zona-rueda' }, rueda.nodo),
          el('div', { class: 'columna-panel' }, relojNodo, panel)),
      ));
      Comun.atajosClase({
        espacio: espacio, a: () => validar('acierto'), f: () => validar('fallo'), p: () => validar('pasar'),
        c: () => decidirComodin(true), n: () => decidirComodin(false),
        1: () => robarA(0), 2: () => robarA(1), 3: () => robarA(2), 4: () => robarA(3), 5: () => robarA(4), 6: () => robarA(5),
      });
      const eq = () => equipos[turno];
      render();

      function render() {
        Preguntas.pintarMarcador(marcador, equipos, turno, fase !== 'fin');
        Comun.reemplazar(panel, ...contenidoPanel());
      }

      function cajaMensaje() { return mensaje ? el('p', { class: `mensaje-clase ${mensaje.tipo}` }, mensaje.texto) : null; }

      function contenidoPanel() {
        const e = eq();
        const contador = el('p', { class: 'nota' }, `Pregunta ${Math.min(preguntasHechas + 1, cfg.totalPreguntas)} de ${cfg.totalPreguntas}`);
        switch (fase) {
          case 'girar':
            return [cajaMensaje(), el('p', { class: 'turno-de', style: `--color-equipo:${e.color}` }, 'Turno de ', el('strong', {}, e.nombre)),
              el('button', { class: 'btn primario grande', onclick: espacio }, 'Girar (Espacio)'), contador];
          case 'girando':
            return [el('p', { class: 'turno-de', style: `--color-equipo:${e.color}` }, el('strong', {}, e.nombre)), el('p', { class: 'estado-grande' }, 'Girando…')];
          case 'aviso':
            return [el('p', { class: 'casilla-especial', style: `--color-tema:${actual.especial.color}` }, actual.especial.etiqueta),
              el('p', { class: 'estado-grande' }, actual.textoAviso),
              el('button', { class: 'btn primario grande', onclick: espacio }, 'Continuar (Espacio)')];
          case 'pregunta':
          case 'resultado':
          case 'comodin':
          case 'robar':
            return panelPregunta(contador);
          case 'fin':
            return clasificacion();
          default:
            return [];
        }
      }

      function panelPregunta(contador) {
        const e = eq();
        const { item, tema, especial } = actual;
        const partes = [
          el('p', { class: 'turno-de', style: `--color-equipo:${e.color}` }, el('strong', {}, e.nombre)),
          el('p', { class: 'tema-salido', style: `--color-tema:${tema.color}` },
            especial ? el('span', { class: 'chapa-especial', style: `background:${especial.color};color:${especial.texto}` }, especial.etiqueta) : null,
            tema.titulo),
          item.previo ? el('p', { class: 'pregunta-tipo grande' }, item.previo) : null,
          el('p', { class: 'pregunta-definicion grande' }, item.enunciado),
        ];
        if (item.tipo === 'test') {
          partes.push(el('ol', { class: 'opciones-clase' }, item.opciones.map((op, i) => el('li', {
            class: fase !== 'pregunta' && i === item.correcta ? 'correcta' : '' },
          fase !== 'pregunta' && i === item.correcta ? el('span', { 'aria-hidden': 'true' }, '✓ ') : null, op))));
        }
        if (fase === 'pregunta') {
          if (tiempoAgotado) partes.push(el('p', { class: 'mensaje-clase tiempo' }, '⏰ ¡Tiempo!'));
          partes.push(el('div', { class: 'botones-validar' },
            el('button', { class: 'btn btn-acierto', onclick: () => validar('acierto') }, el('span', { 'aria-hidden': 'true' }, '✓ '), 'Acierto', el('kbd', {}, 'A')),
            el('button', { class: 'btn btn-fallo', onclick: () => validar('fallo') }, el('span', { 'aria-hidden': 'true' }, '✗ '), 'Fallo', el('kbd', {}, 'F')),
            el('button', { class: 'btn btn-pasar', onclick: () => validar('pasar') }, el('span', { 'aria-hidden': 'true' }, '↻ '), 'Pasar', el('kbd', {}, 'P'))),
          contador);
          return partes;
        }
        // Tras validar: siempre se ve la respuesta correcta
        partes.push(el('div', { class: 'correccion visible' },
          cajaMensaje(),
          Comun.bloqueSolucion(item)));
        if (fase === 'comodin') {
          partes.push(el('p', { class: 'estado-grande' }, `${e.nombre} tiene comodín. ¿Lo usa para anular el fallo y seguir?`),
            el('div', { class: 'fila-botones centrada' },
              el('button', { class: 'btn primario', onclick: () => decidirComodin(true) }, 'Usar comodín', el('kbd', {}, 'C')),
              el('button', { class: 'btn', onclick: () => decidirComodin(false) }, 'No usarlo', el('kbd', {}, 'N'))));
        } else if (fase === 'robar') {
          const victimas = equipos.map((v, i) => ({ v, i })).filter(({ v, i }) => i !== turno && v.puntos > 0);
          partes.push(el('p', { class: 'estado-grande' }, '¿A qué equipo le quitáis 1 punto?'),
            el('div', { class: 'fila-botones centrada' }, victimas.map(({ v, i }) => el('button', {
              class: 'btn boton-equipo', style: `--color-equipo:${v.color}`, onclick: () => robarA(i) }, v.nombre, el('kbd', {}, String(i + 1))))));
        } else {
          partes.push(el('button', { class: 'btn primario grande', onclick: espacio }, 'Siguiente (Espacio)'));
        }
        return partes;
      }

      function espacio() {
        if (fase === 'girar') girar();
        else if (fase === 'aviso') actual.alContinuar();
        else if (fase === 'resultado') continuar();
      }

      async function girar() {
        fase = 'girando';
        mensaje = null;
        render();
        const k = await rueda.girar();
        if (k == null) return;
        const s = sectores[k];
        anunciar(`Ha salido: ${s.etiqueta}`);
        if (s.tipo === 'tema') return lanzarPregunta(s.tema, null);
        const temaAzar = Comun.azar(temas);
        if (s.tipo === 'doble' || s.tipo === 'robar') {
          actual = { especial: s, textoAviso: `${s.ayuda} Tema: ${temaAzar.titulo}.`, alContinuar: () => lanzarPregunta(temaAzar, s) };
        } else if (s.tipo === 'comodin') {
          eq().comodines++;
          sonido.acierto();
          actual = { especial: s, textoAviso: `¡${eq().nombre} gana un comodín y vuelve a girar!`, alContinuar: () => { fase = 'girar'; render(); } };
        } else if (s.tipo === 'pierde') {
          sonido.fallo();
          actual = { especial: s, textoAviso: `${eq().nombre} pierde el turno.`, alContinuar: () => pasarTurno() };
        }
        fase = 'aviso';
        render();
      }

      function lanzarPregunta(tema, especial) {
        actual = { item: Preguntas.barajarOpciones(tema.mazo.sacar()), tema, especial };
        fase = 'pregunta';
        tiempoAgotado = false;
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
      }

      function pararReloj() { reloj?.parar(); reloj = null; relojNodo.hidden = true; }

      function validar(tipo) {
        if (fase !== 'pregunta') return;
        pararReloj();
        preguntasHechas++;
        const e = eq();
        const especial = actual.especial?.tipo;
        if (tipo === 'acierto') {
          sonido.acierto();
          seguidos++;
          const valor = especial === 'doble' ? 2 : 1;
          e.puntos += valor;
          mensaje = { tipo: 'acierto', texto: `✓ ¡Acierto! +${valor} ${valor === 1 ? 'punto' : 'puntos'} para ${e.nombre}` };
          actual.siguiente = seguidos >= MAX_SEGUIDOS ? 'pasar' : 'repetir';
          if (especial === 'robar' && equipos.some((v, i) => i !== turno && v.puntos > 0)) {
            fase = 'robar';
            render();
            return;
          }
        } else if (tipo === 'fallo') {
          sonido.fallo();
          mensaje = { tipo: 'fallo', texto: `✗ Fallo de ${e.nombre}` };
          actual.siguiente = 'pasar';
          if (e.comodines > 0) { fase = 'comodin'; render(); return; }
        } else {
          sonido.pasar();
          mensaje = { tipo: 'pasar', texto: `↻ ${e.nombre} pasa` };
          actual.siguiente = 'pasar';
        }
        fase = 'resultado';
        render();
      }

      function decidirComodin(usar) {
        if (fase !== 'comodin') return;
        if (usar) {
          eq().comodines--;
          seguidos++;
          actual.siguiente = seguidos >= MAX_SEGUIDOS ? 'pasar' : 'repetir';
          mensaje = { tipo: 'acierto', texto: `★ ${eq().nombre} usa su comodín: el fallo no cuenta y sigue jugando` };
        }
        fase = 'resultado';
        render();
      }

      function robarA(indice) {
        if (fase !== 'robar') return;
        const v = equipos[indice];
        if (!v || indice === turno || v.puntos <= 0) return;
        v.puntos--;
        mensaje = { tipo: 'acierto', texto: `✓ ¡Acierto! ${eq().nombre} gana 1 punto y se lo quita a ${v.nombre}` };
        fase = 'resultado';
        render();
      }

      function continuar() {
        if (preguntasHechas >= cfg.totalPreguntas) { terminar(); return; }
        if (actual.siguiente === 'repetir') {
          mensaje = { tipo: 'acierto', texto: `${eq().nombre} vuelve a girar` };
          fase = 'girar';
          render();
        } else {
          pasarTurno();
        }
      }

      function pasarTurno() {
        turno = (turno + 1) % equipos.length;
        seguidos = 0;
        mensaje = null;
        fase = 'girar';
        render();
      }

      function terminar() {
        pararReloj();
        fase = 'fin';
        sonido.fin();
        render();
      }

      function clasificacion() {
        return Preguntas.clasificacion(equipos, [
          el('button', { class: 'btn primario', onclick: jugar }, 'Otra partida'),
          el('button', { class: 'btn', onclick: configurar }, 'Configurar')]);
      }
    }
  }

  function ayudaClase() {
    return el('details', { class: 'ayuda-atajos' },
      el('summary', {}, 'Reglas y atajos de teclado'),
      el('ul', {},
        el('li', {}, el('kbd', {}, 'Espacio'), ' girar / siguiente'),
        el('li', {}, el('kbd', {}, 'A'), ' acierto: +1 punto y el equipo vuelve a girar (como mucho 3 veces seguidas)'),
        el('li', {}, el('kbd', {}, 'F'), ' fallo: el turno pasa al siguiente equipo'),
        el('li', {}, el('kbd', {}, 'P'), ' pasar: sin puntos, el turno pasa al siguiente equipo'),
        el('li', {}, el('kbd', {}, 'C'), ' / ', el('kbd', {}, 'N'), ' usar o no un comodín tras un fallo'),
        el('li', {}, el('kbd', {}, '1'), '–', el('kbd', {}, '6'), ' elegir a qué equipo se le roba'),
        Object.values(ESPECIALES).map((e) => el('li', {}, el('strong', {}, `${e.etiqueta}: `), e.ayuda)),
      ));
  }

  Juegos.ruleta = {
    iniciar(contenedor, ctx) {
      if (ctx.modo === 'clase' && !ctx.scorm) modoClase(contenedor, ctx);
      else modoAlumno(contenedor, ctx);
    },
  };
})();
