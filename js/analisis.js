/* Análisis guiado: la oración se divide en palabras (por espacios; la puntuación va pegada a la palabra).
   Se resalta un sintagma o una proposición y el alumno elige, tocando un botón, su función sintáctica
   o el tipo de oración (coordinada, yuxtapuesta, subordinada…). Al terminar cada oración se dibuja
   el análisis completo en cajas debajo de ella: aciertos en verde, fallos en rojo.
   Las opciones salen siempre de «etiquetas_validas» del banco. */
'use strict';

(() => {
  const { el, enfocar, anunciar, sonido } = Comun;

  /* ---------- Datos ---------- */

  const rango = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

  /** Separa las etiquetas del banco en tipos de proposición y etiquetas de constituyente. */
  function repartirEtiquetas(banco) {
    const etiquetas = banco.etiquetas_validas || [];
    const oraciones = banco.oraciones || [];
    const tiposUsados = new Set(oraciones.flatMap((o) => (o.proposiciones || []).map((p) => p.tipo)).filter(Boolean));
    const enConstituyentes = new Set(oraciones.flatMap((o) => (o.constituyentes || []).map((c) => c.etiqueta)));
    const tipos = etiquetas.filter((e) => tiposUsados.has(e) || (!enConstituyentes.has(e) && /^(coordinada|yuxtapuesta|sub\.|subordinada|proposici)/i.test(e)));
    tiposUsados.forEach((t) => { if (!tipos.includes(t)) tipos.push(t); });
    return { tipos, constituyentes: etiquetas.filter((e) => !tipos.includes(e)) };
  }

  function prepararOracion(o, indice) {
    const palabras = String(o.texto).trim().split(/\s+/);
    const constituyentes = (o.constituyentes || []).slice().sort((a, b) => a.inicio - b.inicio || b.fin - a.fin);
    // Cada verbo es un grupo de palabras: «ha llamado» o «fue escrita» cuentan como un solo verbo.
    const verbos = (Array.isArray(o.verbos)
      ? o.verbos.map((v) => (Array.isArray(v) ? v.slice().sort((a, b) => a - b) : [v]))
      : constituyentes.filter((c) => c.etiqueta === 'NV').map((c) => rango(c.inicio, c.fin)))
      .sort((a, b) => a[0] - b[0]);
    const proposiciones = (o.proposiciones || []).slice().sort((a, b) => a.inicio - b.inicio)
      .map((p) => ({ ...p, nexo: (p.nexo || []).slice().sort((a, b) => a - b) }));
    return { indice, texto: o.texto, palabras, verbos, palabrasVerbo: verbos.flat(), constituyentes, proposiciones, original: o };
  }

  const trozo = (or, a, b) => or.palabras.slice(a, b + 1).join(' ');
  const palabrasDe = (or, lista) => (lista.length ? lista.map((i) => or.palabras[i]).join(' ') : '—');
  const verbosDe = (or, grupos) => (grupos.length ? grupos.map((g) => palabrasDe(or, g)).join(', ') : '—');

  /* ---------- Dibujo del análisis en cajas ---------- */

  /** Coloca las cajas en filas sin que se pisen: las más cortas, más cerca de las palabras. */
  function repartirFilas(cajas) {
    const filas = [];
    cajas.slice().sort((a, b) => (a.fin - a.inicio) - (b.fin - b.inicio) || a.inicio - b.inicio).forEach((c) => {
      let f = filas.findIndex((fila) => fila.every((o) => c.fin < o.inicio || c.inicio > o.fin));
      if (f === -1) { filas.push([]); f = filas.length - 1; }
      filas[f].push(c);
      c.fila = f;
    });
    return filas.length;
  }

  /**
   * Dibuja la oración con sus cajas debajo.
   * Si `correccion` es null, dibuja la solución en neutro (modo clase).
   */
  function dibujarAnalisis(or, correccion) {
    const n = or.palabras.length;
    const verbosOk = correccion ? (correccion.comprobaciones.find((c) => c.clase === 'verbos') || {}).ok : null;
    const estado = (ok) => (ok == null ? 'neutro' : ok ? 'acierto' : 'fallo');
    const icono = (ok) => (ok == null ? null : el('span', { class: 'icono-estado', 'aria-hidden': 'true' }, ok ? '✓' : '✗'));
    const nexos = new Set(or.proposiciones.flatMap((p) => p.nexo));

    const cajasConst = or.constituyentes.map((c, i) => {
      const res = correccion ? correccion.constResultado[i] : null;
      return { inicio: c.inicio, fin: c.fin, tipo: 'const', ok: res ? res.ok : null,
        etiqueta: c.etiqueta,
        detalle: res && !res.ok ? (res.alumno ? `tú: ${res.alumno.etiqueta}` : 'no lo marcaste') : null };
    });
    const cajasProp = or.proposiciones.map((p, k) => {
      const res = correccion ? correccion.propsResultado[k] : null;
      const ok = res ? res.lim && res.nexo && res.tipo : null;
      const detalles = [];
      if (res && !res.lim) detalles.push(res.alumno ? `tus límites: «${trozo(or, res.alumno.inicio, res.alumno.fin)}»` : 'no la marcaste');
      if (res && res.alumno && !res.nexo) detalles.push(`tu nexo: ${res.alumno.nexo.length ? palabrasDe(or, res.alumno.nexo) : 'ninguno'}`);
      if (res && res.alumno && !res.tipo) detalles.push(`tú: ${res.alumno.tipo}`);
      return { inicio: p.inicio, fin: p.fin, tipo: 'prop', ok,
        etiqueta: `${p.tipo}${p.nexo.length ? ` · nexo: ${palabrasDe(or, p.nexo)}` : ''}`,
        detalle: detalles.join(' · ') || null };
    });
    const todas = [...cajasConst, ...cajasProp];

    // En pantallas estrechas, la oración se parte en tramos por donde no corte ninguna caja
    // (por ejemplo, entre dos proposiciones), para que se vea entera sin desplazarse de lado.
    const enClase = document.body.classList.contains('modo-clase');
    const presupuesto = Math.max(22, Math.floor((window.innerWidth || 375) / (enClase ? 24 : 13)));
    const cortes = [];
    for (let k = 1; k < n; k++) if (!todas.some((c) => c.inicio < k && k <= c.fin)) cortes.push(k);
    const tramos = [];
    let desde = 0;
    let largo = 0;
    for (let i = 0; i < n; i++) {
      largo += or.palabras[i].length + 1;
      if (i + 1 === n) { tramos.push([desde, i]); break; }
      if (cortes.includes(i + 1)) {
        // ¿Cabe también el trozo hasta el siguiente corte? Si no, cortamos aquí.
        const hasta = (cortes.find((k) => k > i + 1) || n) - 1;
        const extra = or.palabras.slice(i + 1, hasta + 1).join(' ').length + 1;
        if (largo + extra > presupuesto) { tramos.push([desde, i]); desde = i + 1; largo = 0; }
      }
    }

    const rejillas = tramos.map(([a, b]) => {
      const dentro = (c) => c.inicio >= a && c.fin <= b;
      const cc = cajasConst.filter(dentro).map((c) => ({ ...c }));
      const cp = cajasProp.filter(dentro).map((c) => ({ ...c }));
      const filasConst = repartirFilas(cc);
      repartirFilas(cp);
      const rejilla = el('div', { class: 'analisis-dibujo', style: `grid-template-columns: repeat(${b - a + 1}, auto)`, 'aria-hidden': 'true' });
      for (let i = a; i <= b; i++) {
        const esVerbo = or.palabrasVerbo.includes(i);
        rejilla.append(el('span', {
          class: `dibujo-palabra${esVerbo ? ` verbo ${estado(verbosOk)}` : ''}${nexos.has(i) ? ' nexo' : ''}`,
          style: `grid-column: ${i - a + 1}; grid-row: 1`,
        }, or.palabras[i]));
      }
      const base = 2;
      [...cc, ...cp].forEach((c) => {
        const fila = base + (c.tipo === 'prop' ? filasConst + c.fila : c.fila);
        rejilla.append(el('span', {
          class: `dibujo-caja ${c.tipo} ${estado(c.ok)}`,
          style: `grid-column: ${c.inicio - a + 1} / ${c.fin - a + 2}; grid-row: ${fila}`,
        }, icono(c.ok), el('span', { class: 'dibujo-etiqueta' }, c.etiqueta), c.detalle ? el('small', {}, ` (${c.detalle})`) : null));
      });
      return rejilla;
    });

    // Lista en texto para lectores de pantalla y para quien no distinga colores.
    const lista = el('ul', { class: 'solo-lectores' },
      or.verbos.length ? el('li', {}, `Verbos: ${verbosDe(or, or.verbos)}${verbosOk == null ? '' : verbosOk ? ', acierto' : ', fallo'}`) : null,
      [...cajasConst, ...cajasProp].map((c) => el('li', {}, `${trozo(or, c.inicio, c.fin)}: ${c.etiqueta}${c.ok == null ? '' : c.ok ? ', acierto' : `, fallo${c.detalle ? ` (${c.detalle})` : ''}`}`)));
    return el('div', { class: 'analisis-dibujo-marco', role: 'group', 'aria-label': `Análisis de «${or.texto}»` }, rejillas, lista);
  }

  /* ---------- Selector de nivel ---------- */

  function selectorNivel(ctx, idActual) {
    if (ctx.scorm) return null;
    const entradas = ctx.catalogo.bancos.filter((b) => b.juego === 'analisis');
    if (entradas.length < 2) return null;
    const url = (id) => {
      const q = Comun.params();
      q.set('banco', id);
      return `?${q.toString()}`;
    };
    return el('nav', { class: 'selector-nivel', 'aria-label': 'Nivel' },
      el('span', { class: 'selector-nivel-titulo' }, 'Nivel:'),
      el('ul', {}, entradas.map((e) => el('li', {},
        el('a', { class: `chapa-nivel${e.id === idActual ? ' actual' : ''}`, href: url(e.id), 'aria-current': e.id === idActual ? 'page' : null },
          e.corto || e.titulo)))));
  }

  /* ---------- Preguntas ---------- */

  /** La oración con las palabras de inicio a fin dentro de <mark>. */
  function oracionResaltada(or, inicio, fin, clase = 'oracion-resaltada') {
    return el('p', { class: clase },
      or.palabras.slice(0, inicio).join(' '), inicio ? ' ' : '',
      el('mark', { class: 'segmento' }, trozo(or, inicio, fin)),
      fin < or.palabras.length - 1 ? ' ' : '', or.palabras.slice(fin + 1).join(' '));
  }

  /**
   * Preguntas de una oración: primero el tipo de cada proposición, después la función de cada sintagma.
   * Cada una es una pregunta de test con la respuesta y otras opciones del banco.
   */
  function preguntasDeOracion(or, { tipos, constituyentes: etiquetas }) {
    const opcionesCon = (correcta, todas) => {
      const otras = Comun.barajar(todas.filter((e) => e !== correcta)).slice(0, 3);
      return [correcta, ...otras];
    };
    const deProp = or.proposiciones.map((p, k) => {
      const opciones = tipos.length <= 6 ? tipos.slice() : [p.tipo, ...Comun.barajar(tipos.filter((e) => e !== p.tipo)).slice(0, 4)];
      if (!opciones.includes(p.tipo)) opciones.push(p.tipo);
      return { tipo: 'test', clase: 'prop', k, inicio: p.inicio, fin: p.fin,
        enunciado: '¿Qué tipo de oración es la parte resaltada?',
        segmento: `«${trozo(or, p.inicio, p.fin)}»`,
        opciones, correcta: opciones.indexOf(p.tipo), respuesta: p.tipo,
        explicacion: p.nexo.length ? `Nexo: ${palabrasDe(or, p.nexo)}.` : null };
    });
    const deConst = or.constituyentes.map((c, k) => {
      const opciones = opcionesCon(c.etiqueta, etiquetas);
      return { tipo: 'test', clase: 'const', k, inicio: c.inicio, fin: c.fin,
        enunciado: '¿Qué función cumple la parte resaltada?',
        segmento: `«${trozo(or, c.inicio, c.fin)}»`,
        opciones, correcta: 0, respuesta: c.etiqueta };
    });
    return [...deProp, ...deConst].map((q) => ({ ...q, oracion: or }));
  }

  /** Corrección en el formato que entiende dibujarAnalisis. */
  function correccionDibujo(or, respuestas) {
    return {
      comprobaciones: [],
      propsResultado: or.proposiciones.map((p, k) => {
        const r = respuestas.find((x) => x.clase === 'prop' && x.k === k);
        const ok = !!r && r.ok;
        return { lim: true, nexo: true, tipo: ok, alumno: { ...p, tipo: r ? r.dada : 'sin responder' } };
      }),
      constResultado: or.constituyentes.map((c, k) => {
        const r = respuestas.find((x) => x.clase === 'const' && x.k === k);
        return { ok: !!r && r.ok, alumno: r ? { ...c, etiqueta: r.dada } : null };
      }),
    };
  }

  /* ---------- Modo alumno ---------- */

  function cantidades(n) {
    const lista = [5].filter((c) => c < n).map((c) => ({ valor: c, nombre: `${c} oraciones` }));
    lista.push({ valor: n, nombre: `Todas (${n})` });
    return lista;
  }

  function modoAlumno(contenedor, ctx, etiquetas) {
    const banco = ctx.bancos[0];
    const oraciones = (banco.oraciones || []).map(prepararOracion).filter((o) => o.proposiciones.length || o.constituyentes.length);
    const opcionesCantidad = cantidades(oraciones.length);
    let cantidad = opcionesCantidad[0].valor;

    if (!oraciones.length) {
      Comun.reemplazar(contenedor, el('section', { class: 'tarjeta' }, selectorNivel(ctx, banco.id), el('h1', {}, banco.titulo), el('p', {}, 'Este nivel todavía no tiene oraciones.')));
      return;
    }
    if (ctx.scorm) empezar(Comun.barajar(oraciones).slice(0, Math.min(5, oraciones.length)), false);
    else pantallaInicio();

    function pantallaInicio() {
      Comun.limpiar();
      const titulo = el('h1', {}, `Análisis guiado · ${banco.titulo}`);
      const hayProps = oraciones.some((o) => o.proposiciones.length);
      Comun.reemplazar(contenedor, el('section', { class: 'tarjeta pantalla-inicio-juego' },
        selectorNivel(ctx, banco.id),
        titulo,
        el('p', { class: 'subtitulo' }, hayProps
          ? 'En cada oración se resalta una parte: elige qué tipo de oración es o qué función cumple.'
          : 'En cada oración se resalta un sintagma: elige qué función cumple.'),
        el('p', { class: 'nota' }, 'Al terminar cada oración verás su análisis completo: lo que aciertes, en verde; lo que falles, en rojo.'),
        el('fieldset', { class: 'grupo-niveles' }, el('legend', {}, '¿Cuántas oraciones?'),
          opcionesCantidad.map((o, i) => el('label', { class: 'opcion-nivel', for: `cant-${i}` },
            el('input', { type: 'radio', name: 'cantidad', id: `cant-${i}`, checked: o.valor === cantidad, onchange: () => { cantidad = o.valor; } }),
            el('span', { class: 'opcion-nivel-nombre' }, o.nombre)))),
        el('div', { class: 'fila-botones' },
          el('button', { class: 'btn primario grande', onclick: () => empezar(Comun.barajar(oraciones).slice(0, cantidad), false) }, 'Empezar'),
          el('a', { class: 'btn', href: ctx.urlMenu }, 'Cambiar de tema'),
        ),
      ));
      enfocar(titulo);
    }

    function empezar(lista, repaso) {
      Comun.limpiar();
      const historial = [];
      let numero = 0;
      const progreso = el('span', { class: 'dato' });
      const datoAciertos = el('span', { class: 'dato dato-acierto' });
      const zona = el('section', { class: 'panel-pregunta' });

      Comun.reemplazar(contenedor, el('div', { class: 'juego-analisis-alumno' },
        el('div', { class: 'barra-juego' },
          ctx.scorm && !Scorm.conMenu() ? null : el('a', { class: 'btn pequeno', href: ctx.urlMenu }, '← Menú'),
          el('h1', { class: 'titulo-juego' }, banco.titulo, repaso ? ' · repaso' : ''),
        ),
        el('div', { class: 'marcador-alumno' }, progreso, datoAciertos),
        zona,
      ));
      oracion(lista[0]);

      function actualizar() {
        progreso.textContent = `Oración ${Math.min(numero + 1, lista.length)} de ${lista.length}`;
        const ac = historial.filter((h) => h.acierto).length;
        datoAciertos.textContent = `✓ ${ac} de ${historial.length}`;
        datoAciertos.setAttribute('aria-label', `${ac} aciertos de ${historial.length} preguntas`);
      }

      function oracion(or) {
        const preguntas = preguntasDeOracion(or, etiquetas);
        const respuestas = [];
        let q = 0;
        siguiente();

        function siguiente() {
          actualizar();
          const item = Preguntas.barajarOpciones(preguntas[q]);
          Preguntas.preguntaAlumno(zona, item, {
            cabecera: [
              el('p', { class: 'nota' }, `Pregunta ${q + 1} de ${preguntas.length} de esta oración`),
              oracionResaltada(or, item.inicio, item.fin),
            ],
            textoSeguir: q + 1 >= preguntas.length ? 'Ver el análisis' : 'Siguiente',
            alResponder: (ok, dada) => {
              respuestas.push({ clase: item.clase, k: item.k, ok, dada });
              historial.push({ item: { ...item, enunciado: `${or.texto} → ${item.segmento}` }, acierto: ok, dada, original: or });
              actualizar();
            },
            alSeguir: () => { q++; if (q >= preguntas.length) final(); else siguiente(); },
          });
        }

        function final() {
          const ac = respuestas.filter((r) => r.ok).length;
          const tot = respuestas.length;
          const seguir = el('button', { class: 'btn primario grande', type: 'button', onclick: () => {
            numero++;
            if (numero >= lista.length) terminar(); else oracion(lista[numero]);
          } }, numero + 1 >= lista.length ? 'Ver resultado' : 'Siguiente oración');
          const tituloRes = el('h2', { class: 'paso-titulo' }, 'El análisis completo');
          Comun.reemplazar(zona, el('div', {},
            tituloRes,
            el('p', { class: ac === tot ? 'resultado-acierto' : 'resultado-fallo' },
              el('span', { 'aria-hidden': 'true' }, ac === tot ? '✓ ' : '✗ '), `${ac} de ${tot} aciertos en esta oración`),
            dibujarAnalisis(or, correccionDibujo(or, respuestas)),
            el('p', { class: 'nota leyenda-dibujo' },
              el('span', { class: 'muestra acierto' }, '✓ acierto'), ' ', el('span', { class: 'muestra fallo' }, '✗ fallo'),
              ' · Entre paréntesis, lo que elegiste tú.'),
            or.original.explicacion ? el('p', { class: 'explicacion' }, or.original.explicacion) : null,
            el('div', { class: 'fila-botones' }, seguir)));
          anunciar(`${ac} de ${tot} aciertos en esta oración.`);
          enfocar(tituloRes);
        }
      }

      function terminar() {
        Preguntas.resumenAlumno(contenedor, historial, {
          juego: 'analisis', idBanco: banco.id, tituloBanco: banco.titulo, total: historial.length, repaso, ctx,
          alRepetir: (fallos) => empezar([...new Set(fallos.map((f) => f.original))], true),
          alOtraVez: () => (ctx.scorm ? empezar(Comun.barajar(oraciones).slice(0, Math.min(5, oraciones.length)), false) : pantallaInicio()),
        });
      }
    }
  }

  /* ---------- Modo clase ---------- */

  function itemsClase(banco, etiquetas) {
    return (banco.oraciones || []).map(prepararOracion).flatMap((or) => preguntasDeOracion(or, etiquetas).map((q) => ({
      ...q,
      enunciado: `${or.texto} → ${q.segmento}`,
      previo: q.enunciado,
      dibujar: () => oracionResaltada(or, q.inicio, q.fin, 'oracion-resaltada oracion-clase'),
    })));
  }

  /**
   * Opciones del banco elegido. Para el tipo de oración se juntan además los tipos de los demás niveles
   * (si se pueden cargar), para que en «Yuxtapuestas» también haya coordinadas o subordinadas entre las opciones.
   */
  async function etiquetasDe(ctx) {
    const propias = repartirEtiquetas(ctx.bancos[0]);
    const otros = ctx.catalogo.bancos.filter((b) => b.juego === 'analisis' && b.id !== ctx.bancos[0].id);
    const cargados = await Promise.all(otros.map((e) => ctx.cargarBanco(e).catch(() => null)));
    const tipos = propias.tipos.slice();
    cargados.filter(Boolean).forEach((b) => repartirEtiquetas(b).tipos.forEach((t) => { if (!tipos.includes(t)) tipos.push(t); }));
    return { tipos, constituyentes: propias.constituyentes };
  }

  Juegos.analisis = {
    async iniciar(contenedor, ctx) {
      const ruta = location.search;
      const etiquetas = await etiquetasDe(ctx);
      if (location.search !== ruta) return; // ya se ha cambiado de pantalla
      if (ctx.modo === 'clase' && !ctx.scorm) {
        const items = ctx.bancos.flatMap((b) => itemsClase(b, etiquetas));
        Preguntas.partidaClase(contenedor, { ctx, titulo: 'Análisis guiado', items, clave: 'clase:analisis',
          cabecera: selectorNivel(ctx, ctx.bancos[0].id),
          ayuda: 'Se proyecta una oración con una parte resaltada; el equipo dice en voz alta su función o el tipo de oración.' });
      } else {
        modoAlumno(contenedor, ctx, etiquetas);
      }
    },
  };
})();
