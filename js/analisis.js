/* Análisis guiado: la oración se divide en palabras (por espacios; la puntuación va pegada a la palabra)
   y se analiza por pasos, solo tocando, sin arrastrar:
     1. tocar el verbo o los verbos;
     2. en las compuestas, tocar la primera y la última palabra de cada proposición, marcar el nexo y elegir el tipo;
     3. tocar la primera y la última palabra de cada constituyente y elegir su etiqueta.
   Al final se dibuja el análisis completo en cajas debajo de la oración: aciertos en verde, fallos en rojo.
   Las etiquetas salen siempre de «etiquetas_validas» del banco. */
'use strict';

(() => {
  const { el, enfocar, anunciar, sonido } = Comun;

  const NOMBRES_NIVEL = { simple: 'Simple', coordinada: 'Coordinadas', yuxtapuesta: 'Yuxtapuestas', sustantiva: 'Sustantivas', adjetiva: 'Adjetivas' };

  /* ---------- Datos ---------- */

  const rango = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const mismoConjunto = (x, y) => x.length === y.length && x.every((v) => y.includes(v));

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
  const claveGrupos = (grupos) => grupos.map((g) => g.join('-'));

  /* ---------- Corrección ---------- */

  /** respuesta: { verbos: [], proposiciones: [{inicio, fin, nexo, tipo}], constituyentes: [{inicio, fin, etiqueta}] } */
  function corregir(or, r) {
    const comprobaciones = [];
    const breve = or.texto.length > 38 ? `${or.texto.slice(0, 36)}…` : or.texto;
    const anota = (que, ok, respuesta, dada, extra = {}) => comprobaciones.push({ que, ok, respuesta, dada, ...extra,
      enunciado: `«${breve}» · ${que}` });

    if (or.verbos.length) {
      anota('Verbos', mismoConjunto(claveGrupos(or.verbos), claveGrupos(r.verbos)), verbosDe(or, or.verbos), verbosDe(or, r.verbos), { clase: 'verbos' });
    }

    const propsAlumno = r.proposiciones.slice().sort((a, b) => a.inicio - b.inicio);
    const propsResultado = or.proposiciones.map((p, k) => {
      const a = propsAlumno[k] || null;
      const lim = !!a && a.inicio === p.inicio && a.fin === p.fin;
      const nexo = !!a && mismoConjunto(p.nexo, a.nexo);
      const tipo = !!a && a.tipo === p.tipo;
      const n = k + 1;
      anota(`Proposición ${n}: límites`, lim, trozo(or, p.inicio, p.fin), a ? trozo(or, a.inicio, a.fin) : 'sin marcar');
      anota(`Proposición ${n}: nexo`, nexo, palabrasDe(or, p.nexo) === '—' ? 'sin nexo' : palabrasDe(or, p.nexo), a ? (a.nexo.length ? palabrasDe(or, a.nexo) : 'sin nexo') : 'sin marcar');
      anota(`Proposición ${n}: tipo`, tipo, p.tipo, a ? a.tipo : 'sin marcar');
      return { esperado: p, alumno: a, lim, nexo, tipo };
    });

    // Constituyentes: se emparejan por sus límites; si hay dos iguales, primero los de la misma etiqueta.
    const libres = r.constituyentes.slice();
    const constResultado = or.constituyentes.map((c) => {
      let j = libres.findIndex((a) => a.inicio === c.inicio && a.fin === c.fin && a.etiqueta === c.etiqueta);
      if (j === -1) j = libres.findIndex((a) => a.inicio === c.inicio && a.fin === c.fin);
      const a = j === -1 ? null : libres.splice(j, 1)[0];
      const ok = !!a && a.etiqueta === c.etiqueta;
      anota(c.etiqueta, ok, `${trozo(or, c.inicio, c.fin)} → ${c.etiqueta}`,
        a ? `${trozo(or, a.inicio, a.fin)} → ${a.etiqueta}` : 'sin marcar');
      return { esperado: c, alumno: a, ok };
    });
    return { comprobaciones, propsResultado, constResultado, sobrantes: libres };
  }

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
      const vs = or.verbos.filter((g) => g[0] >= a && g[g.length - 1] <= b);
      vs.forEach((g) => rejilla.append(el('span', { class: `dibujo-marca-verbo ${estado(verbosOk)}`,
        style: `grid-column: ${g[0] - a + 1} / ${g[g.length - 1] - a + 2}; grid-row: 2` }, icono(verbosOk), 'V')));
      const base = vs.length ? 3 : 2;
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

  /* ---------- Modo alumno ---------- */

  function cantidades(n) {
    const lista = [5].filter((c) => c < n).map((c) => ({ valor: c, nombre: `${c} oraciones` }));
    lista.push({ valor: n, nombre: `Todas (${n})` });
    return lista;
  }

  function modoAlumno(contenedor, ctx) {
    const banco = ctx.bancos[0];
    const oraciones = (banco.oraciones || []).map(prepararOracion);
    const { tipos, constituyentes: etiquetasConst } = repartirEtiquetas(banco);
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
        el('p', { class: 'subtitulo' }, 'Analiza cada oración por pasos, tocando las palabras:'),
        el('ol', { class: 'pasos-analisis' },
          el('li', {}, 'Toca el verbo o los verbos. Los tiempos compuestos y las pasivas («ha llamado», «fue escrita») son un solo verbo.'),
          hayProps ? el('li', {}, 'Toca la primera y la última palabra de cada proposición, marca el nexo y elige el tipo.') : null,
          el('li', {}, 'Toca la primera y la última palabra de cada constituyente y elige su etiqueta.')),
        el('p', { class: 'nota' }, 'Al final verás el análisis completo: lo que aciertes, en verde; lo que falles, en rojo.'),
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
      const zona = el('section', { class: 'panel-analisis' });

      Comun.reemplazar(contenedor, el('div', { class: 'juego-analisis-alumno' },
        el('div', { class: 'barra-juego' },
          ctx.scorm ? null : el('a', { class: 'btn pequeno', href: ctx.urlMenu }, '← Menú'),
          el('h1', { class: 'titulo-juego' }, banco.titulo, repaso ? ' · repaso' : ''),
        ),
        el('div', { class: 'marcador-alumno' }, progreso, datoAciertos),
        zona,
      ));
      analizar(lista[0]);

      function actualizar() {
        progreso.textContent = `Oración ${Math.min(numero + 1, lista.length)} de ${lista.length}`;
        const ac = historial.filter((h) => h.acierto).length;
        datoAciertos.textContent = `✓ ${ac} de ${historial.length}`;
        datoAciertos.setAttribute('aria-label', `${ac} aciertos de ${historial.length} comprobaciones`);
      }

      function analizar(or) {
        actualizar();
        const pasos = [];
        if (or.verbos.length) pasos.push('verbos');
        if (or.proposiciones.length) pasos.push('proposiciones');
        if (or.constituyentes.length) pasos.push('constituyentes');
        const r = { verbos: [], proposiciones: [], constituyentes: [] };
        let paso = 0;
        // Selección en curso: { inicio, fin, nexo: [] }
        let sel = null;
        let verboCompuesto = false; // marcando un verbo de varias palabras (primera y última)

        const titulo = el('h2', { class: 'paso-titulo' });
        const instruccion = el('p', { class: 'instruccion-analisis', role: 'status' });
        const linea = el('div', { class: 'oracion-palabras', role: 'group', 'aria-label': 'Palabras de la oración' });
        const controles = el('div', { class: 'controles-analisis' });
        const marcados = el('ul', { class: 'lista-marcados' });
        Comun.reemplazar(zona, el('div', { class: 'tarjeta' }, titulo, linea, instruccion, controles, marcados));
        pintar();
        enfocar(titulo);

        function nombrePaso() {
          const p = pasos[paso];
          const n = `Paso ${paso + 1} de ${pasos.length}`;
          if (p === 'verbos') return `${n} · Los verbos`;
          if (p === 'proposiciones') return `${n} · Las proposiciones`;
          return `${n} · Los constituyentes`;
        }

        function tocar(i) {
          const p = pasos[paso];
          if (p === 'verbos') {
            if (verboCompuesto && !sel) {
              sel = { inicio: i, fin: null, nexo: [] };
            } else if (verboCompuesto) {
              const g = rango(Math.min(i, sel.inicio), Math.max(i, sel.inicio));
              r.verbos = [...r.verbos.filter((v) => !v.some((k) => g.includes(k))), g].sort((a, b) => a[0] - b[0]);
              anunciar(`Verbo marcado: ${palabrasDe(or, g)}.`);
              sel = null;
              verboCompuesto = false;
            } else {
              const ya = r.verbos.find((v) => v.includes(i));
              r.verbos = ya ? r.verbos.filter((v) => v !== ya) : [...r.verbos, [i]].sort((a, b) => a[0] - b[0]);
            }
          } else if (p === 'proposiciones' && r.proposiciones.length >= or.proposiciones.length && !sel) {
            anunciar('Ya has marcado todas las proposiciones. Quita alguna si quieres cambiarla.');
            return;
          } else if (p === 'constituyentes' && r.constituyentes.length >= or.constituyentes.length && !sel) {
            anunciar('Ya has marcado todos los constituyentes. Quita alguno si quieres cambiarlo.');
            return;
          } else if (!sel) {
            sel = { inicio: i, fin: null, nexo: [] };
          } else if (sel.fin == null) {
            sel.fin = Math.max(i, sel.inicio);
            sel.inicio = Math.min(i, sel.inicio);
          } else if (p === 'proposiciones' && i >= sel.inicio && i <= sel.fin) {
            sel.nexo = sel.nexo.includes(i) ? sel.nexo.filter((v) => v !== i) : [...sel.nexo, i].sort((a, b) => a - b);
          } else {
            sel = { inicio: i, fin: null, nexo: [] };
          }
          pintar();
          const boton = linea.querySelector(`[data-i="${i}"]`);
          if (boton) boton.focus({ preventScroll: true });
        }

        function pintar() {
          const p = pasos[paso];
          titulo.textContent = nombrePaso();
          // Palabras
          Comun.reemplazar(linea, or.palabras.map((w, i) => {
            const enSel = sel && (sel.fin == null ? i === sel.inicio : i >= sel.inicio && i <= sel.fin);
            const clases = ['palabra'];
            if (r.verbos.some((v) => v.includes(i))) clases.push('es-verbo');
            if (enSel) clases.push('en-seleccion');
            if (sel && (i === sel.inicio || i === sel.fin)) clases.push('extremo');
            if (sel && sel.nexo.includes(i)) clases.push('es-nexo');
            const pulsada = p === 'verbos' ? r.verbos.some((v) => v.includes(i)) : (p === 'proposiciones' && sel && sel.fin != null ? sel.nexo.includes(i) : !!enSel);
            return el('button', { class: clases.join(' '), type: 'button', 'data-i': String(i), 'aria-pressed': String(pulsada), onclick: () => tocar(i) }, w);
          }));

          // Instrucción y controles
          let texto = '';
          const botones = [];
          if (p === 'verbos') {
            if (!verboCompuesto) {
              texto = 'Toca el verbo o los verbos de la oración. Vuelve a tocar un verbo para desmarcarlo.';
              botones.push(el('button', { class: 'btn primario', type: 'button', disabled: !r.verbos.length, onclick: avanzar }, 'Hecho'));
              botones.push(el('button', { class: 'btn', type: 'button', onclick: () => { verboCompuesto = true; sel = null; pintar(); } },
                'Marcar un verbo de varias palabras'));
              botones.push(el('p', { class: 'nota' }, 'Por ejemplo, un tiempo compuesto o una pasiva: «ha llamado», «fue escrita».'));
            } else {
              texto = sel ? 'Ahora toca la última palabra del verbo.' : 'Toca la primera palabra del verbo (por ejemplo, «ha» en «ha llamado»).';
              botones.push(el('button', { class: 'btn', type: 'button', onclick: () => { verboCompuesto = false; sel = null; pintar(); } }, 'Cancelar'));
            }
          } else {
            const esProp = p === 'proposiciones';
            const lista = esProp ? r.proposiciones : r.constituyentes;
            const total = esProp ? or.proposiciones.length : or.constituyentes.length;
            const nombre = esProp ? 'proposición' : 'constituyente';
            const plural = esProp ? 'proposiciones' : 'constituyentes';
            if (lista.length >= total && !sel) {
              texto = `Has marcado ${total === 1 ? `la ${nombre}` : `${esProp ? 'las' : 'los'} ${total} ${plural}`}. Puedes quitar ${esProp ? 'alguna' : 'alguno'} para cambiar${esProp ? 'la' : 'lo'} o seguir.`;
              botones.push(el('button', { class: 'btn primario', type: 'button', onclick: avanzar }, paso + 1 >= pasos.length ? 'Corregir' : 'Siguiente paso'));
            } else {
              const cual = `${esProp ? 'la' : 'el'} ${nombre} ${lista.length + 1} de ${total}`;
              if (!sel) texto = `Toca la primera palabra de ${cual}.`;
              else if (sel.fin == null) texto = `Ahora toca la última palabra de ${cual}. Si solo tiene una palabra, vuelve a tocarla.`;
              else {
                texto = esProp
                  ? `Toca la palabra o palabras del nexo (si no tiene, no toques ninguna) y elige el tipo.`
                  : `Elige la etiqueta de «${trozo(or, sel.inicio, sel.fin)}».`;
                const opciones = esProp ? tipos : etiquetasConst;
                const idSelect = `select-${nombre}`;
                const select = el('select', { id: idSelect, class: 'select-etiqueta' },
                  el('option', { value: '' }, esProp ? 'Elige el tipo…' : 'Elige la etiqueta…'),
                  opciones.map((e) => el('option', { value: e, selected: sel.etiqueta === e }, e)));
                const anadir = el('button', { class: 'btn primario', type: 'button', disabled: !sel.etiqueta, onclick: () => {
                  if (esProp) r.proposiciones.push({ inicio: sel.inicio, fin: sel.fin, nexo: sel.nexo.slice(), tipo: sel.etiqueta });
                  else r.constituyentes.push({ inicio: sel.inicio, fin: sel.fin, etiqueta: sel.etiqueta });
                  anunciar(`${esProp ? 'Proposición' : 'Constituyente'} añadido: ${trozo(or, sel.inicio, sel.fin)}, ${sel.etiqueta}.`);
                  sel = null;
                  pintar();
                  const primera = linea.querySelector('button');
                  if (primera) primera.focus({ preventScroll: true });
                } }, esProp ? 'Añadir proposición' : 'Añadir');
                select.addEventListener('change', () => { sel.etiqueta = select.value; anadir.disabled = !select.value; });
                botones.push(el('div', { class: 'campo-etiqueta' }, el('label', { for: idSelect }, esProp ? 'Tipo' : 'Etiqueta'), select));
                if (esProp) botones.push(el('p', { class: 'nota' }, 'Nexo: ', el('strong', {}, sel.nexo.length ? palabrasDe(or, sel.nexo) : 'ninguno')));
                botones.push(anadir);
              }
              if (sel) botones.push(el('button', { class: 'btn', type: 'button', onclick: () => { sel = null; pintar(); } }, 'Empezar de nuevo'));
            }
          }
          instruccion.textContent = texto;
          Comun.reemplazar(controles, el('div', { class: 'fila-botones' }, botones));

          // Lo ya marcado en este paso
          if (p === 'verbos') {
            Comun.reemplazar(marcados, r.verbos.map((g) => el('li', {},
              el('span', { class: 'marcado-trozo' }, `[${palabrasDe(or, g)}]`), ' ', el('span', { class: 'marcado-etiqueta' }, 'Verbo'),
              el('button', { class: 'btn pequeno quitar', type: 'button', 'aria-label': `Quitar ${palabrasDe(or, g)}`, onclick: () => {
                r.verbos = r.verbos.filter((v) => v !== g);
                pintar();
              } }, '✕'))));
            return;
          }
          const lista = p === 'proposiciones' ? r.proposiciones : r.constituyentes;
          Comun.reemplazar(marcados, lista.map((m, k) => el('li', {},
            el('span', { class: 'marcado-trozo' }, `[${trozo(or, m.inicio, m.fin)}]`), ' ',
            el('span', { class: 'marcado-etiqueta' }, m.tipo || m.etiqueta),
            m.nexo && m.nexo.length ? el('span', { class: 'nota' }, ` · nexo: ${palabrasDe(or, m.nexo)}`) : null,
            el('button', { class: 'btn pequeno quitar', type: 'button', 'aria-label': `Quitar ${trozo(or, m.inicio, m.fin)}`, onclick: () => {
              lista.splice(k, 1);
              pintar();
            } }, '✕'))));
        }

        function avanzar() {
          sel = null;
          verboCompuesto = false;
          paso++;
          if (paso >= pasos.length) { resolver(); return; }
          pintar();
          enfocar(titulo);
        }

        function resolver() {
          const corr = corregir(or, r);
          corr.comprobaciones.forEach((c) => historial.push({
            item: { enunciado: c.enunciado, respuesta: c.respuesta }, acierto: c.ok, dada: c.dada, original: or }));
          actualizar();
          const ac = corr.comprobaciones.filter((c) => c.ok).length;
          const tot = corr.comprobaciones.length;
          if (ac === tot) sonido.acierto(); else sonido.fallo();
          const seguir = el('button', { class: 'btn primario grande', type: 'button', onclick: () => {
            numero++;
            if (numero >= lista.length) terminar(); else analizar(lista[numero]);
          } }, numero + 1 >= lista.length ? 'Ver resultado' : 'Siguiente oración');
          const tituloRes = el('h2', { class: 'paso-titulo' }, 'Tu análisis');
          Comun.reemplazar(zona, el('div', { class: 'tarjeta' },
            tituloRes,
            el('p', { class: ac === tot ? 'resultado-acierto' : 'resultado-fallo' },
              el('span', { 'aria-hidden': 'true' }, ac === tot ? '✓ ' : '✗ '), `${ac} de ${tot} aciertos en esta oración`),
            dibujarAnalisis(or, corr),
            el('p', { class: 'nota leyenda-dibujo' },
              el('span', { class: 'muestra acierto' }, '✓ acierto'), ' ', el('span', { class: 'muestra fallo' }, '✗ fallo'),
              ' · Entre paréntesis, lo que marcaste tú.'),
            corr.sobrantes.length ? el('p', { class: 'nota' }, `También marcaste: ${corr.sobrantes.map((s) => `[${trozo(or, s.inicio, s.fin)}] ${s.etiqueta}`).join(', ')}.`) : null,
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

  function itemsClase(banco) {
    return (banco.oraciones || []).map(prepararOracion).map((or) => ({
      tipo: 'abierta',
      previo: or.proposiciones.length ? 'Verbos, proposiciones (nexo y tipo) y constituyentes' : 'Verbos y constituyentes',
      enunciado: or.texto,
      respuesta: 'Análisis en pantalla',
      dibujar: () => el('p', { class: 'oracion-clase' }, or.texto),
      dibujarSolucion: () => dibujarAnalisis(or, null),
    }));
  }

  Juegos.analisis = {
    iniciar(contenedor, ctx) {
      if (ctx.modo === 'clase' && !ctx.scorm) {
        const items = ctx.bancos.flatMap(itemsClase);
        Preguntas.partidaClase(contenedor, { ctx, titulo: 'Análisis guiado', items, clave: 'clase:analisis',
          cabecera: selectorNivel(ctx, ctx.bancos[0].id),
          ayuda: 'Se proyecta una oración; el equipo la analiza en voz alta. Con «Acierto», «Fallo» o «Pasar» aparece el análisis completo.' });
      } else {
        modoAlumno(contenedor, ctx);
      }
    },
  };

  // Para pruebas
  window.Analisis = { prepararOracion, corregir, repartirEtiquetas, NOMBRES_NIVEL };
})();
