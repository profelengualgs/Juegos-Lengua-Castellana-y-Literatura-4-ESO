/* Test: preguntas de opción múltiple (y abiertas) con explicación del error. */
'use strict';

(() => {
  const { el, enfocar } = Comun;

  const RELOJES = [
    { id: 'sin', nombre: 'Sin reloj', segundos: 0, detalle: 'Para estudiar con calma' },
    { id: 'normal', nombre: 'Normal', segundos: 30, detalle: '30 s por pregunta' },
    { id: 'reto', nombre: 'Reto', segundos: 15, detalle: '15 s por pregunta' },
  ];

  function cantidades(n) {
    const lista = [10, 20].filter((c) => c < n).map((c) => ({ valor: c, nombre: `${c} preguntas` }));
    lista.push({ valor: n, nombre: `Todas (${n})` });
    return lista;
  }

  function modoAlumno(contenedor, ctx) {
    const banco = ctx.bancos[0];
    const items = Preguntas.itemsDeBanco(banco);
    const opcionesCantidad = cantidades(items.length);
    let cantidad = opcionesCantidad[0].valor;
    let reloj = RELOJES[0];

    if (!items.length) {
      Comun.reemplazar(contenedor, el('section', { class: 'tarjeta' }, el('h1', {}, banco.titulo), el('p', {}, 'Este tema todavía no tiene preguntas de test.')));
      return;
    }
    if (ctx.scorm) empezar(Comun.barajar(items).slice(0, Math.min(20, items.length)), 0, false);
    else pantallaInicio();

    function pantallaInicio() {
      Comun.limpiar();
      const titulo = el('h1', {}, banco.titulo);
      const grupo = (leyenda, nombre, lista, actual, alCambiar, detalle) => el('fieldset', { class: 'grupo-niveles' },
        el('legend', {}, leyenda),
        lista.map((o, i) => el('label', { class: 'opcion-nivel', for: `${nombre}-${i}` },
          el('input', { type: 'radio', name: nombre, id: `${nombre}-${i}`, checked: o === actual || o.valor === actual, onchange: () => alCambiar(o) }),
          el('span', { class: 'opcion-nivel-nombre' }, o.nombre),
          detalle ? el('span', { class: 'opcion-nivel-detalle' }, detalle(o)) : null)));
      Comun.reemplazar(contenedor, el('section', { class: 'tarjeta pantalla-inicio-juego' },
        titulo,
        el('p', { class: 'subtitulo' }, `Test · ${items.length} ${items.length === 1 ? 'pregunta' : 'preguntas'} en este tema. Tras cada fallo verás la explicación.`),
        grupo('¿Cuántas preguntas?', 'cantidad', opcionesCantidad, cantidad, (o) => { cantidad = o.valor; }),
        grupo('Reloj', 'reloj', RELOJES, reloj, (o) => { reloj = o; }, (o) => o.detalle),
        el('div', { class: 'fila-botones' },
          el('button', { class: 'btn primario grande', onclick: () => empezar(Comun.barajar(items).slice(0, cantidad), reloj.segundos, false) }, 'Empezar'),
          el('a', { class: 'btn', href: ctx.urlMenu }, 'Cambiar de tema'),
        ),
      ));
      enfocar(titulo);
    }

    function empezar(lista, segundos, repaso) {
      Comun.limpiar();
      const historial = [];
      let numero = 0;
      const total = lista.length;
      const progreso = el('span', { class: 'dato' });
      const datoAciertos = el('span', { class: 'dato dato-acierto' });
      const relojNodo = el('span', { class: 'dato-reloj', hidden: true });
      const barra = el('div', { class: 'barra-progreso', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(total), 'aria-label': 'Progreso' },
        el('div', { class: 'barra-progreso-relleno' }));
      const zona = el('section', { class: 'panel-pregunta', 'aria-live': 'polite' });

      Comun.reemplazar(contenedor, el('div', { class: 'juego-test-alumno' },
        el('div', { class: 'barra-juego' },
          ctx.scorm && !Scorm.conMenu() ? null : el('a', { class: 'btn pequeno', href: ctx.urlMenu }, '← Menú'),
          el('h1', { class: 'titulo-juego' }, banco.titulo, repaso ? ' · repaso' : ''),
        ),
        el('div', { class: 'marcador-alumno' }, progreso, datoAciertos, relojNodo),
        barra,
        zona,
      ));
      siguiente();

      function actualizar() {
        progreso.textContent = `Pregunta ${Math.min(numero + 1, total)} de ${total}`;
        const ac = historial.filter((h) => h.acierto).length;
        datoAciertos.textContent = `✓ ${ac}`;
        datoAciertos.setAttribute('aria-label', `${ac} aciertos`);
        barra.setAttribute('aria-valuenow', String(historial.length));
        barra.firstChild.style.width = `${(historial.length / total) * 100}%`;
      }

      function siguiente() {
        actualizar();
        const original = lista[numero];
        Preguntas.preguntaAlumno(zona, Preguntas.barajarOpciones(original), {
          segundos,
          relojNodo,
          textoSeguir: numero + 1 >= total ? 'Ver resultado' : 'Siguiente pregunta',
          alResponder: (ok, dada) => { historial.push({ item: original, acierto: ok, dada }); actualizar(); },
          alSeguir: () => {
            numero++;
            if (numero >= total) terminar();
            else siguiente();
          },
        });
      }

      function terminar() {
        Preguntas.resumenAlumno(contenedor, historial, {
          juego: 'test', idBanco: banco.id, tituloBanco: banco.titulo, total, repaso, ctx,
          alRepetir: (fallos) => empezar(fallos.map((f) => f.item), segundos, true),
          alOtraVez: () => (ctx.scorm ? empezar(Comun.barajar(items).slice(0, Math.min(20, items.length)), 0, false) : pantallaInicio()),
        });
      }
    }
  }

  Juegos.test = {
    iniciar(contenedor, ctx) {
      if (ctx.modo === 'clase' && !ctx.scorm) {
        const items = ctx.bancos.flatMap((b) => Preguntas.itemsDeBanco(b));
        Preguntas.partidaClase(contenedor, { ctx, titulo: 'Test', items, clave: 'clase:test' });
      } else {
        modoAlumno(contenedor, ctx);
      }
    },
  };
})();
