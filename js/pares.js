/* Pares mínimos: dos oraciones casi iguales, una encima de otra, con el segmento resaltado.
   El alumno elige la función sintáctica del segmento en A y en B. */
'use strict';

const Pares = (() => {
  const { el, enfocar, anunciar, sonido } = Comun;

  /** Devuelve la oración con el segmento dentro de <mark>. Prefiere una coincidencia de palabra completa. */
  function resaltar(texto, segmento) {
    const t = String(texto);
    const s = String(segmento || '');
    let i = -1;
    if (s) {
      const limite = (c) => c === undefined || !/[\p{L}\p{N}]/u.test(c);
      let desde = 0;
      while ((desde = t.indexOf(s, desde)) !== -1) {
        if (limite(t[desde - 1]) && limite(t[desde + s.length])) { i = desde; break; }
        desde++;
      }
      if (i === -1) i = t.indexOf(s);
    }
    if (i === -1) return [t];
    return [t.slice(0, i), el('mark', { class: 'segmento' }, s), t.slice(i + s.length)];
  }

  /** Bloque con las dos oraciones, una encima de otra. */
  function dibujarPar(par, { grande = false } = {}) {
    return el('div', { class: `par-oraciones${grande ? ' grande' : ''}` },
      ['a', 'b'].map((lado) => el('p', { class: 'par-oracion' },
        el('span', { class: 'par-letra', 'aria-hidden': 'true' }, lado.toUpperCase()),
        el('span', { class: 'solo-lectores' }, `Oración ${lado.toUpperCase()}: `),
        el('span', { class: 'par-texto' }, resaltar(par[lado], par[`segmento_${lado}`])))));
  }

  /** Funciones que cuentan como correctas en un lado: la principal y las de «aceptadas_a» / «aceptadas_b». */
  const validas = (p, lado) => [p[`funcion_${lado}`], ...(p[`aceptadas_${lado}`] || [])];
  /** «C. predicativo (o C. régimen)» */
  const textoFuncion = (p, lado) => {
    const otras = p[`aceptadas_${lado}`] || [];
    return otras.length ? `${p[`funcion_${lado}`]} (o ${otras.join(' o ')})` : p[`funcion_${lado}`];
  };

  function itemDePar(p) {
    return {
      ...p,
      tipo: 'abierta',
      previo: '¿Qué función cumple el segmento resaltado en cada oración?',
      enunciado: `A: ${p.a} («${p.segmento_a}») · B: ${p.b} («${p.segmento_b}»)`,
      respuesta: `A: ${textoFuncion(p, 'a')} · B: ${textoFuncion(p, 'b')}`,
      aceptadas: [],
      dibujar: () => [
        dibujarPar(p, { grande: true }),
        el('ul', { class: 'par-opciones-clase', 'aria-label': 'Opciones' }, (p.opciones || []).map((o) => el('li', {}, o))),
      ],
    };
  }

  function itemsDeBanco(banco) {
    return (banco.pares || []).filter((p) => (p.opciones || []).includes(p.funcion_a) && (p.opciones || []).includes(p.funcion_b)).map(itemDePar);
  }

  function cantidades(n) {
    const lista = [5, 10].filter((c) => c < n).map((c) => ({ valor: c, nombre: `${c} pares` }));
    lista.push({ valor: n, nombre: `Todos (${n})` });
    return lista;
  }

  function modoAlumno(contenedor, ctx) {
    const banco = ctx.bancos[0];
    const items = itemsDeBanco(banco);
    const opcionesCantidad = cantidades(items.length);
    let cantidad = opcionesCantidad[opcionesCantidad.length > 1 ? 1 : 0].valor;

    if (!items.length) {
      Comun.reemplazar(contenedor, el('section', { class: 'tarjeta' }, el('h1', {}, banco.titulo), el('p', {}, 'Este tema todavía no tiene pares.')));
      return;
    }
    if (ctx.scorm) empezar(Comun.barajar(items).slice(0, Math.min(10, items.length)), false);
    else pantallaInicio();

    function pantallaInicio() {
      Comun.limpiar();
      const titulo = el('h1', {}, banco.titulo);
      Comun.reemplazar(contenedor, el('section', { class: 'tarjeta pantalla-inicio-juego' },
        titulo,
        el('p', { class: 'subtitulo' }, 'Verás dos oraciones casi iguales. Elige la función del segmento resaltado en la oración A y en la B. Si fallas, verás la explicación.'),
        el('fieldset', { class: 'grupo-niveles' }, el('legend', {}, '¿Cuántos pares?'),
          opcionesCantidad.map((o, i) => el('label', { class: 'opcion-nivel', for: `cant-${i}` },
            el('input', { type: 'radio', name: 'cantidad', id: `cant-${i}`, checked: o.valor === cantidad, onchange: () => { cantidad = o.valor; } }),
            el('span', { class: 'opcion-nivel-nombre' }, o.nombre)))),
        el('div', { class: 'fila-botones' },
          el('button', { class: 'btn primario grande', onclick: () => empezar(Comun.barajar(items).slice(0, cantidad), false) }, 'Empezar'),
          el('a', { class: 'btn', href: ctx.urlMenu }, 'Cambiar de tema'),
        ),
      ));
      enfocar(titulo);
    }

    function empezar(lista, repaso) {
      Comun.limpiar();
      const historial = [];
      const total = lista.length;
      let numero = 0;
      const progreso = el('span', { class: 'dato' });
      const datoAciertos = el('span', { class: 'dato dato-acierto' });
      const barra = el('div', { class: 'barra-progreso', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(total), 'aria-label': 'Progreso' },
        el('div', { class: 'barra-progreso-relleno' }));
      const zona = el('section', { class: 'panel-pregunta' });

      Comun.reemplazar(contenedor, el('div', { class: 'juego-pares-alumno' },
        el('div', { class: 'barra-juego' },
          ctx.scorm && !Scorm.conMenu() ? null : el('a', { class: 'btn pequeno', href: ctx.urlMenu }, '← Menú'),
          el('h1', { class: 'titulo-juego' }, banco.titulo, repaso ? ' · repaso' : ''),
        ),
        el('div', { class: 'marcador-alumno' }, progreso, datoAciertos),
        barra,
        zona,
      ));
      mostrar();

      function actualizar() {
        progreso.textContent = `Par ${Math.min(numero + 1, total)} de ${total}`;
        const ac = historial.filter((h) => h.acierto).length;
        datoAciertos.textContent = `✓ ${ac}`;
        datoAciertos.setAttribute('aria-label', `${ac} aciertos`);
        barra.setAttribute('aria-valuenow', String(historial.length));
        barra.firstChild.style.width = `${(historial.length / total) * 100}%`;
      }

      function mostrar() {
        actualizar();
        const item = lista[numero];
        const opciones = Comun.barajar(item.opciones);
        const elegida = { a: null, b: null };
        let corregido = false;
        const botones = { a: [], b: [] };
        const comprobar = el('button', { class: 'btn primario grande', type: 'button', disabled: true, onclick: corregir }, 'Comprobar');
        const resultado = el('div', { class: 'correccion', hidden: true, 'aria-live': 'polite' });

        const bloqueLado = (lado) => {
          const idLeyenda = `leyenda-${lado}-${numero}`;
          botones[lado] = opciones.map((op) => el('button', {
            class: 'btn opcion-par', type: 'button', 'aria-pressed': 'false',
            onclick: () => {
              if (corregido) return;
              elegida[lado] = op;
              botones[lado].forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.valor === op)));
              comprobar.disabled = !(elegida.a && elegida.b);
            },
          }, op));
          botones[lado].forEach((b, i) => { b.dataset.valor = opciones[i]; });
          return el('div', { class: 'par-bloque' },
            el('p', { class: 'par-oracion' },
              el('span', { class: 'par-letra', 'aria-hidden': 'true' }, lado.toUpperCase()),
              el('span', { class: 'par-texto', id: idLeyenda }, el('span', { class: 'solo-lectores' }, `Oración ${lado.toUpperCase()}: `), resaltar(item[lado], item[`segmento_${lado}`]))),
            el('p', { class: 'par-pregunta' }, `¿Qué función cumple «${item[`segmento_${lado}`]}»?`),
            el('div', { class: 'opciones-par', role: 'group', 'aria-labelledby': idLeyenda }, botones[lado]));
        };

        Comun.reemplazar(zona, bloqueLado('a'), bloqueLado('b'), el('div', { class: 'fila-botones' }, comprobar), resultado);
        zona.scrollIntoView({ block: 'start', behavior: 'smooth' });
        botones.a[0].focus({ preventScroll: true });

        function corregir() {
          if (corregido || !elegida.a || !elegida.b) return;
          corregido = true;
          comprobar.hidden = true;
          const okA = validas(item, 'a').includes(elegida.a);
          const okB = validas(item, 'b').includes(elegida.b);
          const ok = okA && okB;
          ['a', 'b'].forEach((lado) => botones[lado].forEach((b) => {
            b.disabled = true;
            const v = b.dataset.valor;
            if (v === elegida[lado] && validas(item, lado).includes(v)) { b.classList.add('correcta'); b.prepend(el('span', { 'aria-hidden': 'true' }, '✓ ')); }
            else if (v === item[`funcion_${lado}`] && !validas(item, lado).includes(elegida[lado])) { b.classList.add('correcta'); b.prepend(el('span', { 'aria-hidden': 'true' }, '✓ ')); }
            else if (v === elegida[lado]) { b.classList.add('incorrecta'); b.prepend(el('span', { 'aria-hidden': 'true' }, '✗ ')); }
          }));
          historial.push({ item, acierto: ok, dada: `A: ${elegida.a} · B: ${elegida.b}`, original: item });
          actualizar();
          const seguir = el('button', { class: 'btn primario', type: 'button', onclick: () => { numero++; if (numero >= total) terminar(); else mostrar(); } },
            numero + 1 >= total ? 'Ver resultado' : 'Siguiente par');
          if (ok) {
            sonido.acierto();
            const dobleLectura = (item.aceptadas_a || []).length || (item.aceptadas_b || []).length;
            Comun.reemplazar(resultado, el('p', { class: 'resultado-acierto' }, el('span', { 'aria-hidden': 'true' }, '✓ '), '¡Correcto!'),
              dobleLectura && item.explicacion ? el('p', { class: 'explicacion' }, item.explicacion) : null, seguir);
            anunciar(`Correcto. A: ${elegida.a}. B: ${elegida.b}.`);
          } else {
            sonido.fallo();
            const fallos = [!okA ? 'A' : null, !okB ? 'B' : null].filter(Boolean).join(' y la ');
            Comun.reemplazar(resultado,
              el('p', { class: 'resultado-fallo' }, el('span', { 'aria-hidden': 'true' }, '✗ '), `Revisa la ${fallos}`),
              el('div', { class: 'solucion' },
                el('p', {}, el('span', { class: 'etiqueta-suave' }, 'A: '), el('strong', {}, textoFuncion(item, 'a')), ' · ', el('span', { class: 'etiqueta-suave' }, 'B: '), el('strong', {}, textoFuncion(item, 'b'))),
                item.explicacion ? el('p', { class: 'explicacion' }, item.explicacion) : null),
              seguir);
            anunciar(`Fallo. A: ${textoFuncion(item, 'a')}. B: ${textoFuncion(item, 'b')}. ${item.explicacion || ''}`);
          }
          resultado.hidden = false;
          seguir.focus({ preventScroll: true });
          resultado.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
      }

      function terminar() {
        Preguntas.resumenAlumno(contenedor, historial, {
          juego: 'pares', idBanco: banco.id, tituloBanco: banco.titulo, total, repaso, ctx,
          alRepetir: (fallos) => empezar(fallos.map((f) => f.original), true),
          alOtraVez: () => (ctx.scorm ? empezar(Comun.barajar(items).slice(0, Math.min(10, items.length)), false) : pantallaInicio()),
        });
      }
    }
  }

  Juegos.pares = {
    iniciar(contenedor, ctx) {
      if (ctx.modo === 'clase' && !ctx.scorm) {
        const items = ctx.bancos.flatMap(itemsDeBanco);
        Preguntas.partidaClase(contenedor, { ctx, titulo: 'Pares mínimos', items, clave: 'clase:pares',
          ayuda: 'Se proyectan las dos oraciones; el equipo dice en voz alta la función del segmento resaltado en A y en B.' });
      } else {
        modoAlumno(contenedor, ctx);
      }
    },
  };

  return { resaltar, dibujarPar };
})();
