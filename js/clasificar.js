/* Clasificar: llevar cada tarjeta a su caja. En el móvil se toca la tarjeta y luego la caja;
   en el ordenador también se puede arrastrar. */
'use strict';

(() => {
  const { el, anunciar, enfocar, sonido, formatearTiempo } = Comun;
  const EN_MANO = 5; // tarjetas visibles a la vez, para que quepan en el móvil

  function cantidades(n) {
    const lista = [8, 15].filter((c) => c < n).map((c) => ({ valor: c, nombre: `${c} tarjetas` }));
    lista.push({ valor: n, nombre: `Todas (${n})` });
    return lista;
  }

  function modoAlumno(contenedor, ctx) {
    const banco = ctx.bancos[0];
    const cajas = banco.cajas || [];
    const elementos = (banco.elementos || []).filter((e) => cajas.includes(e.caja));
    const opcionesCantidad = cantidades(elementos.length);
    let cantidad = opcionesCantidad[0].valor;
    let cronometro = false;

    if (!elementos.length) {
      Comun.reemplazar(contenedor, el('section', { class: 'tarjeta' }, el('h1', {}, banco.titulo), el('p', {}, 'Este tema todavía no tiene tarjetas.')));
      return;
    }
    if (ctx.scorm) empezar(Comun.barajar(elementos).slice(0, Math.min(15, elementos.length)), false, false);
    else pantallaInicio();

    function pantallaInicio() {
      Comun.limpiar();
      const titulo = el('h1', {}, banco.titulo);
      Comun.reemplazar(contenedor, el('section', { class: 'tarjeta pantalla-inicio-juego' },
        titulo,
        el('p', { class: 'subtitulo' }, 'Toca una tarjeta y después la caja donde va. En el ordenador también puedes arrastrarla.'),
        el('ul', { class: 'lista-cajas-previa', 'aria-label': 'Cajas' }, cajas.map((c) => el('li', {}, c))),
        el('fieldset', { class: 'grupo-niveles' }, el('legend', {}, '¿Cuántas tarjetas?'),
          opcionesCantidad.map((o, i) => el('label', { class: 'opcion-nivel', for: `cant-${i}` },
            el('input', { type: 'radio', name: 'cantidad', id: `cant-${i}`, checked: o.valor === cantidad, onchange: () => { cantidad = o.valor; } }),
            el('span', { class: 'opcion-nivel-nombre' }, o.nombre)))),
        el('label', { class: 'casilla', for: 'cronometro' },
          el('input', { type: 'checkbox', id: 'cronometro', checked: cronometro, onchange: (ev) => { cronometro = ev.target.checked; } }),
          ' Con cronómetro (cuenta el tiempo que tardas)'),
        el('div', { class: 'fila-botones' },
          el('button', { class: 'btn primario grande', onclick: () => empezar(Comun.barajar(elementos).slice(0, cantidad), cronometro, false) }, 'Empezar'),
          el('a', { class: 'btn', href: ctx.urlMenu }, 'Cambiar de tema'),
        ),
      ));
      enfocar(titulo);
    }

    function empezar(lista, conCronometro, repaso) {
      Comun.limpiar();
      const tarjetas = lista.map((e, i) => ({ ...e, id: i, estado: 'pendiente', elegida: null }));
      const historial = [];
      let seleccionada = null;
      let arrastrada = null;
      const inicio = performance.now();

      const datoQuedan = el('span', { class: 'dato' });
      const datoAciertos = el('span', { class: 'dato dato-acierto' });
      const datoFallos = el('span', { class: 'dato dato-fallo' });
      const datoTiempo = el('span', { class: 'dato-reloj', hidden: !conCronometro });
      const instruccion = el('p', { class: 'instruccion-clasificar', role: 'status' });
      const mano = el('ul', { class: 'mano-tarjetas', 'aria-label': 'Tarjetas por clasificar' });
      const avisos = el('div', { class: 'aviso-clasificar', 'aria-live': 'polite' });
      const zonaCajas = el('div', { class: 'cajas-clasificar' });
      const nodosCaja = new Map();

      cajas.forEach((nombre) => {
        const lista = el('ul', { class: 'caja-contenido' });
        const contador = el('span', { class: 'caja-contador' });
        const boton = el('button', { class: 'caja-boton', type: 'button', onclick: () => soltarEn(nombre) },
          el('span', { class: 'caja-nombre' }, nombre), contador);
        const caja = el('section', { class: 'caja', 'aria-label': `Caja ${nombre}` }, boton, lista);
        caja.addEventListener('dragover', (ev) => { if (arrastrada != null) { ev.preventDefault(); caja.classList.add('encima'); } });
        caja.addEventListener('dragleave', () => caja.classList.remove('encima'));
        caja.addEventListener('drop', (ev) => {
          ev.preventDefault();
          caja.classList.remove('encima');
          if (arrastrada != null) { seleccionada = arrastrada; arrastrada = null; soltarEn(nombre); }
        });
        nodosCaja.set(nombre, { caja, lista, contador, boton });
        zonaCajas.append(caja);
      });

      Comun.reemplazar(contenedor, el('div', { class: 'juego-clasificar-alumno' },
        el('div', { class: 'barra-juego' },
          ctx.scorm && !Scorm.conMenu() ? null : el('a', { class: 'btn pequeno', href: ctx.urlMenu }, '← Menú'),
          el('h1', { class: 'titulo-juego' }, banco.titulo, repaso ? ' · repaso' : ''),
        ),
        el('div', { class: 'marcador-alumno' }, datoQuedan, datoAciertos, datoFallos, datoTiempo),
        el('section', { class: 'zona-mano', 'aria-label': 'Tarjetas' }, instruccion, mano),
        avisos,
        zonaCajas,
      ));

      if (conCronometro) {
        const id = setInterval(() => { datoTiempo.textContent = `⏱ ${formatearTiempo(performance.now() - inicio)}`; }, 500);
        datoTiempo.textContent = '⏱ 0:00';
        Comun.alSalir(() => clearInterval(id));
      }
      pintar();
      const primera = mano.querySelector('button');
      if (primera) primera.focus({ preventScroll: true });

      function pendientes() { return tarjetas.filter((t) => t.estado === 'pendiente'); }

      function pintar() {
        const quedan = pendientes();
        const ac = tarjetas.filter((t) => t.estado === 'acierto').length;
        const fa = tarjetas.filter((t) => t.estado === 'fallo').length;
        datoQuedan.textContent = `Quedan ${quedan.length}`;
        datoAciertos.textContent = `✓ ${ac}`;
        datoAciertos.setAttribute('aria-label', `${ac} aciertos`);
        datoFallos.textContent = `✗ ${fa}`;
        datoFallos.setAttribute('aria-label', `${fa} fallos`);

        const visibles = quedan.slice(0, EN_MANO);
        if (seleccionada != null && !visibles.some((t) => t.id === seleccionada)) seleccionada = null;
        Comun.reemplazar(mano, visibles.map((t) => el('li', {},
          el('button', {
            class: `tarjeta-clasificar${t.id === seleccionada ? ' seleccionada' : ''}`, type: 'button',
            draggable: 'true', 'aria-pressed': String(t.id === seleccionada),
            onclick: () => { seleccionada = seleccionada === t.id ? null : t.id; pintar(); },
            ondragstart: (ev) => { arrastrada = t.id; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', t.texto); },
            ondragend: () => { arrastrada = null; },
          }, t.texto))));
        const fuera = quedan.length - visibles.length;
        if (fuera > 0) mano.append(el('li', { class: 'mano-resto', 'aria-hidden': 'true' }, `+${fuera}`));

        instruccion.classList.remove('parpadeo');
        instruccion.textContent = seleccionada != null
          ? `Ahora toca la caja de «${tarjetas[seleccionada].texto}».`
          : 'Toca una tarjeta y después su caja.';

        nodosCaja.forEach(({ caja, lista, contador, boton }, nombre) => {
          const dentro = tarjetas.filter((t) => t.estado !== 'pendiente' && t.caja === nombre);
          contador.textContent = dentro.length ? String(dentro.length) : '';
          boton.classList.toggle('esperando', seleccionada != null);
          boton.setAttribute('aria-label', `${nombre}${dentro.length ? `, ${dentro.length} ${dentro.length === 1 ? 'tarjeta' : 'tarjetas'}` : ''}`);
          caja.classList.toggle('esperando', seleccionada != null);
          Comun.reemplazar(lista, dentro.map((t) => el('li', { class: `colocada ${t.estado}` },
            el('span', { 'aria-hidden': 'true' }, t.estado === 'acierto' ? '✓ ' : '✗ '),
            el('span', { class: 'solo-lectores' }, t.estado === 'acierto' ? 'Acierto: ' : 'Corregida: '),
            t.texto)));
        });
      }

      function soltarEn(nombreCaja) {
        if (seleccionada == null) {
          anunciar('Primero toca una tarjeta.');
          instruccion.textContent = 'Primero toca una tarjeta y después la caja.';
          instruccion.classList.remove('parpadeo'); void instruccion.offsetWidth; instruccion.classList.add('parpadeo');
          return;
        }
        const t = tarjetas[seleccionada];
        seleccionada = null;
        t.elegida = nombreCaja;
        const ok = nombreCaja === t.caja;
        t.estado = ok ? 'acierto' : 'fallo';
        historial.push({ item: { enunciado: t.texto, respuesta: t.caja, explicacion: t.explicacion, ejemplo: t.ejemplo }, acierto: ok, dada: nombreCaja, original: t });
        if (ok) {
          sonido.acierto();
          Comun.reemplazar(avisos, el('p', { class: 'resultado-acierto' }, el('span', { 'aria-hidden': 'true' }, '✓ '), `«${t.texto}» → ${t.caja}`));
          anunciar(`Correcto: ${t.caja}.`);
        } else {
          sonido.fallo();
          Comun.reemplazar(avisos, el('div', { class: 'correccion' },
            el('p', { class: 'resultado-fallo' }, el('span', { 'aria-hidden': 'true' }, '✗ '), `«${t.texto}» no va en ${nombreCaja}`),
            Comun.bloqueSolucion({ respuesta: t.caja, explicacion: t.explicacion, ejemplo: t.ejemplo })));
          anunciar(`Fallo. «${t.texto}» va en ${t.caja}.`);
        }
        const nodo = nodosCaja.get(t.caja);
        pintar();
        nodo.caja.classList.remove('destello-acierto', 'destello-fallo');
        void nodo.caja.offsetWidth;
        nodo.caja.classList.add(ok ? 'destello-acierto' : 'destello-fallo');
        if (!pendientes().length) {
          setTimeout(terminar, ok ? 700 : 1800);
          return;
        }
        const siguiente = mano.querySelector('button');
        if (siguiente) siguiente.focus({ preventScroll: true });
      }

      function terminar() {
        const segundos = (performance.now() - inicio) / 1000;
        Preguntas.resumenAlumno(contenedor, historial, {
          juego: 'clasificar', idBanco: banco.id, tituloBanco: banco.titulo, total: tarjetas.length, repaso, ctx,
          extra: conCronometro ? el('p', { class: 'resumen-datos' }, el('span', { class: 'dato' }, `⏱ Tiempo: ${formatearTiempo(segundos * 1000)}`)) : null,
          alRepetir: (fallos) => empezar(fallos.map((f) => f.original), conCronometro, true),
          alOtraVez: () => (ctx.scorm ? empezar(Comun.barajar(elementos).slice(0, Math.min(15, elementos.length)), false, false) : pantallaInicio()),
        });
      }
    }
  }

  Juegos.clasificar = {
    iniciar(contenedor, ctx) {
      if (ctx.modo === 'clase' && !ctx.scorm) {
        // En clase, cada tarjeta se proyecta con todas las cajas como opciones y el equipo responde en voz alta.
        const items = ctx.bancos.flatMap((b) => Preguntas.itemsDeBanco({ ...b, pregunta: b.pregunta || '¿En qué caja va?' }, { maxOpciones: Infinity }));
        Preguntas.partidaClase(contenedor, { ctx, titulo: 'Clasificar', items, clave: 'clase:clasificar', barajar: false,
          ayuda: 'Se proyecta una tarjeta con todas las cajas; el equipo dice en voz alta dónde va.' });
      } else {
        modoAlumno(contenedor, ctx);
      }
    },
  };
})();
