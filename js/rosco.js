/* Rosco: una definición por letra. Modo alumno (escribiendo) y modo clase (dos equipos). */
'use strict';

(() => {
  const { el, anunciar, enfocar, sonido, Reloj, formatearTiempo, describirDuracion, LETRAS_ROSCO } = Comun;

  const NIVELES = [
    { id: 'tranquilo', nombre: 'Tranquilo', segundos: 12 },
    { id: 'normal', nombre: 'Normal', segundos: 10 },
    { id: 'reto', nombre: 'Reto', segundos: 6 },
  ];
  const ESTADOS = { pendiente: 'pendiente', acierto: 'acierto', fallo: 'fallo' };

  /* ---------- Preparación ---------- */

  /**
   * Devuelve las 25 letras del rosco. Si una letra tiene varias pistas, elige una al azar.
   * soloLetras (Set) limita las letras activas; pistasFijas (Map) repite las mismas pistas.
   */
  function prepararLetras(banco, soloLetras = null, pistasFijas = null) {
    const porLetra = new Map();
    for (const l of banco.letras || []) porLetra.set(String(l.letra).toUpperCase(), l);
    return LETRAS_ROSCO.map((letra) => {
      const datos = porLetra.get(letra);
      const hayPistas = datos && Array.isArray(datos.pistas) && datos.pistas.length > 0;
      if (!hayPistas || (soloLetras && !soloLetras.has(letra))) return { letra, activa: false };
      const pista = (pistasFijas && pistasFijas.get(letra)) || Comun.azar(datos.pistas);
      return { letra, activa: true, tipo: datos.tipo === 'contiene' ? 'contiene' : 'empieza', pista, estado: ESTADOS.pendiente, dada: '' };
    });
  }

  function textoTipo(l) { return l.tipo === 'contiene' ? `Contiene la ${l.letra}` : `Empieza por ${l.letra}`; }

  function siguientePendiente(letras, desde) {
    const n = letras.length;
    for (let k = 1; k <= n; k++) {
      const i = (desde + k) % n;
      if (letras[i].activa && letras[i].estado === ESTADOS.pendiente) return i;
    }
    return -1;
  }

  function contar(letras) {
    const activas = letras.filter((l) => l.activa);
    return {
      total: activas.length,
      aciertos: activas.filter((l) => l.estado === ESTADOS.acierto).length,
      fallos: activas.filter((l) => l.estado === ESTADOS.fallo).length,
      pendientes: activas.filter((l) => l.estado === ESTADOS.pendiente).length,
    };
  }

  /* ---------- Dibujo del círculo ---------- */

  function crearRosco(letras, { color, etiqueta }) {
    const contenedor = el('div', { class: 'rosco', style: `--color-rosco:${color}` });
    const anillo = el('ol', { class: 'rosco-anillo', 'aria-label': etiqueta || 'Letras del rosco' });
    letras.forEach((l, i) => {
      const angulo = -Math.PI / 2 + (i * 2 * Math.PI) / letras.length;
      const x = 50 + 43.5 * Math.cos(angulo);
      const y = 50 + 43.5 * Math.sin(angulo);
      l.nodo = el('li', { class: 'rosco-letra', style: `left:${x.toFixed(2)}%;top:${y.toFixed(2)}%` }, l.letra);
      anillo.append(l.nodo);
    });
    const centro = el('div', { class: 'rosco-centro' });
    contenedor.append(anillo, centro);

    function pintar(actual) {
      letras.forEach((l, i) => {
        const estado = l.activa ? l.estado : 'apagada';
        l.nodo.className = `rosco-letra ${estado}${i === actual ? ' actual' : ''}`;
        const descripcion = { pendiente: 'pendiente', acierto: 'acierto', fallo: 'fallo', apagada: 'sin pregunta' }[estado];
        l.nodo.setAttribute('aria-label', `${l.letra}: ${descripcion}${i === actual ? ', letra actual' : ''}`);
        if (i === actual) l.nodo.setAttribute('aria-current', 'step'); else l.nodo.removeAttribute('aria-current');
      });
    }
    return { nodo: contenedor, centro, pintar };
  }

  /* ======================================================================
     MODO ALUMNO
     ====================================================================== */

  function modoAlumno(contenedor, ctx) {
    const banco = ctx.bancos[0];
    const entrada = ctx.entradas[0];
    const color = Comun.COLORES_BLOQUE[entrada.bloque] || Comun.COLORES_BLOQUE.literatura;
    let nivelElegido = NIVELES[1];
    let sinReloj = false;

    if (ctx.scorm) {
      empezar(NIVELES[1], prepararLetras(banco), false, true);
    } else {
      pantallaNivel();
    }

    function pantallaNivel() {
      Comun.limpiar();
      const activas = prepararLetras(banco).filter((l) => l.activa).length;
      const titulo = el('h1', {}, banco.titulo);
      const opciones = NIVELES.map((n) => {
        const id = `nivel-${n.id}`;
        return el('label', { class: 'opcion-nivel', for: id },
          el('input', { type: 'radio', name: 'nivel', id, value: n.id, checked: n === nivelElegido,
            onchange: () => { nivelElegido = n; } }),
          el('span', { class: 'opcion-nivel-nombre' }, n.nombre, n.id === 'normal' ? ' (recomendado)' : ''),
          el('span', { class: 'opcion-nivel-detalle' }, `${n.segundos} s por letra · ≈ ${describirDuracion(n.segundos * activas)} en total`),
        );
      });
      const casillaSinReloj = el('input', { type: 'checkbox', id: 'sin-reloj', checked: sinReloj, onchange: (ev) => { sinReloj = ev.target.checked; } });
      Comun.reemplazar(contenedor, el('section', { class: 'tarjeta pantalla-inicio-juego' },
        titulo,
        el('p', { class: 'subtitulo' }, `${activas} letras con pregunta. Las que pases volverán en la siguiente vuelta.`),
        el('fieldset', { class: 'grupo-niveles' }, el('legend', {}, 'Elige el nivel'), opciones),
        el('label', { class: 'casilla', for: 'sin-reloj' }, casillaSinReloj, ' Jugar sin reloj (para estudiar con calma)'),
        el('div', { class: 'fila-botones' },
          el('button', { class: 'btn primario grande', onclick: () => empezar(nivelElegido, prepararLetras(banco), sinReloj, true) }, 'Empezar'),
          el('a', { class: 'btn', href: ctx.urlMenu }, 'Cambiar de tema'),
        ),
      ));
      enfocar(titulo);
    }

    /** completo: true si es una partida con todo el banco (para el código y SCORM). */
    function empezar(nivel, letras, sinRelojPartida, completo) {
      Comun.limpiar();
      const nActivas = letras.filter((l) => l.activa).length;
      let actual = letras.findIndex((l) => l.activa);
      let terminado = false;
      let enCorreccion = false;
      let ultimoAcierto = null;

      const rosco = crearRosco(letras, { color });
      const relojNodo = el('span', { class: 'dato-reloj' }, sinRelojPartida ? 'Sin reloj' : '');
      const datoAciertos = el('span', { class: 'dato dato-acierto' });
      const datoFallos = el('span', { class: 'dato dato-fallo' });
      const datoPendientes = el('span', { class: 'dato' });

      const letraCentro = el('span', { class: 'rosco-centro-letra', 'aria-hidden': 'true' });
      const tipoCentro = el('span', { class: 'rosco-centro-tipo', 'aria-hidden': 'true' });
      rosco.centro.append(letraCentro, tipoCentro);

      const avisoPrevio = el('p', { class: 'aviso-previo', 'aria-hidden': 'true' });
      const tipoPregunta = el('p', { class: 'pregunta-tipo' });
      const definicion = el('p', { class: 'pregunta-definicion', id: 'definicion-actual' });
      const campo = el('input', {
        id: 'respuesta-rosco', type: 'text', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off',
        spellcheck: 'false', enterkeyhint: 'send', 'aria-describedby': 'definicion-actual',
      });
      // En el móvil, al abrir el teclado se sube la pregunta para que no quede tapada.
      campo.addEventListener('focus', () => {
        if (matchMedia('(max-width: 819px)').matches) setTimeout(() => panel.scrollIntoView({ block: 'start', behavior: 'smooth' }), 250);
      });
      const mensajeCampo = el('p', { class: 'mensaje-campo', role: 'status' });
      const formulario = el('form', { class: 'formulario-respuesta', onsubmit: (ev) => { ev.preventDefault(); responder(); } },
        el('label', { for: 'respuesta-rosco', class: 'solo-lectores' }, 'Tu respuesta'),
        campo,
        el('div', { class: 'fila-botones' },
          el('button', { type: 'submit', class: 'btn primario' }, 'Responder'),
          el('button', { type: 'button', class: 'btn', onclick: pasar }, 'Pasapalabra'),
        ),
        mensajeCampo,
      );
      const correccion = el('div', { class: 'correccion', hidden: true });
      const panel = el('section', { class: 'panel-pregunta', 'aria-label': 'Pregunta actual' },
        avisoPrevio, tipoPregunta, definicion, formulario, correccion);

      const reloj = sinRelojPartida ? null : new Reloj(nivel.segundos * nActivas * 1000, {
        alTick: (ms) => {
          relojNodo.textContent = `⏱ ${formatearTiempo(ms)}`;
          relojNodo.classList.toggle('poco-tiempo', ms <= 20000);
        },
        alAcabar: () => terminar('tiempo'),
      });

      Comun.reemplazar(contenedor, el('div', { class: 'juego-rosco-alumno' },
        el('div', { class: 'barra-juego' },
          ctx.scorm ? null : el('a', { class: 'btn pequeno', href: ctx.urlMenu }, '← Menú'),
          el('h1', { class: 'titulo-juego' }, banco.titulo, completo ? '' : ' · repaso'),
        ),
        el('div', { class: 'marcador-alumno', 'aria-label': 'Marcador' }, relojNodo, datoAciertos, datoFallos, datoPendientes),
        el('div', { class: 'rosco-y-panel' }, rosco.nodo, panel),
        el('div', { class: 'pie-juego' },
          el('button', { class: 'btn-enlace', onclick: () => { if (confirm('¿Terminar el rosco ahora? Las letras pendientes contarán como no respondidas.')) terminar('abandono'); } }, 'Terminar ahora'),
        ),
      ));

      mostrar();
      reloj?.iniciar();
      Comun.alSalir(() => reloj?.parar());

      function actualizarMarcador() {
        const c = contar(letras);
        datoAciertos.textContent = `✓ ${c.aciertos}`;
        datoAciertos.setAttribute('aria-label', `${c.aciertos} aciertos`);
        datoFallos.textContent = `✗ ${c.fallos}`;
        datoFallos.setAttribute('aria-label', `${c.fallos} fallos`);
        datoPendientes.textContent = `Quedan ${c.pendientes}`;
      }

      function mostrar() {
        const l = letras[actual];
        rosco.pintar(actual);
        actualizarMarcador();
        letraCentro.textContent = l.letra;
        tipoCentro.textContent = l.tipo === 'contiene' ? 'Contiene' : 'Empieza por';
        tipoPregunta.textContent = textoTipo(l);
        definicion.textContent = l.pista.definicion;
        avisoPrevio.textContent = ultimoAcierto ? `✓ ¡Correcto! ${ultimoAcierto}` : '';
        avisoPrevio.hidden = !ultimoAcierto;
        campo.value = '';
        mensajeCampo.textContent = '';
        formulario.hidden = false;
        correccion.hidden = true;
        enCorreccion = false;
        campo.focus({ preventScroll: true });
      }

      function responder() {
        if (terminado || enCorreccion) return;
        const texto = campo.value.trim();
        if (!texto) {
          mensajeCampo.textContent = 'Escribe una respuesta o pulsa «Pasapalabra».';
          campo.focus();
          return;
        }
        const l = letras[actual];
        l.dada = texto;
        if (Comun.esCorrecta(texto, l.pista.respuesta, l.pista.aceptadas)) {
          l.estado = ESTADOS.acierto;
          sonido.acierto();
          ultimoAcierto = `${l.letra}: ${l.pista.respuesta}`;
          anunciar(`Correcto. ${l.pista.respuesta}.`);
          l.nodo.classList.add('animar-acierto');
          avanzar();
        } else {
          l.estado = ESTADOS.fallo;
          sonido.fallo();
          ultimoAcierto = null;
          enCorreccion = true;
          reloj?.parar();
          rosco.pintar(actual);
          actualizarMarcador();
          formulario.hidden = true;
          avisoPrevio.hidden = true;
          const botonSeguir = el('button', { class: 'btn primario', onclick: () => {
            reloj?.iniciar();
            avanzar();
          } }, 'Continuar');
          Comun.reemplazar(correccion,
            el('p', { class: 'resultado-fallo' }, el('span', { 'aria-hidden': 'true' }, '✗ '), 'No es correcto'),
            Comun.bloqueSolucion(l.pista, { dada: texto }),
            el('p', { class: 'nota' }, 'El reloj está parado mientras lees la corrección.'),
            botonSeguir,
          );
          correccion.hidden = false;
          anunciar(`Fallo. La respuesta correcta era ${l.pista.respuesta}.`);
          botonSeguir.focus();
        }
      }

      function pasar() {
        if (terminado || enCorreccion) return;
        sonido.pasar();
        ultimoAcierto = null;
        anunciar('Pasapalabra.');
        avanzar();
      }

      function avanzar() {
        if (terminado) return;
        const siguiente = siguientePendiente(letras, actual);
        if (siguiente < 0) { terminar('completo'); return; }
        actual = siguiente;
        mostrar();
      }

      function terminar(motivo) {
        if (terminado) return;
        terminado = true;
        reloj?.parar();
        const c = contar(letras);
        sonido.fin();
        let record = false;
        if (completo) {
          record = Comun.guardarMejor('rosco', banco.id, c.aciertos, c.total);
          if (ctx.scorm) Scorm.enviarPuntuacion((c.aciertos / c.total) * 100);
        }
        resumen(motivo, c, record);
      }

      function resumen(motivo, c, record) {
        Comun.limpiar();
        const titulos = { completo: '¡Rosco terminado!', tiempo: 'Se acabó el tiempo', abandono: 'Rosco terminado' };
        const titulo = el('h1', {}, titulos[motivo]);
        const fallos = letras.filter((l) => l.activa && l.estado === ESTADOS.fallo);
        const pendientes = letras.filter((l) => l.activa && l.estado === ESTADOS.pendiente);
        const aciertos = letras.filter((l) => l.activa && l.estado === ESTADOS.acierto);
        const porRepasar = [...fallos, ...pendientes];

        const botones = el('div', { class: 'fila-botones' },
          porRepasar.length ? el('button', { class: 'btn primario', onclick: () => {
            const solo = new Set(porRepasar.map((l) => l.letra));
            const fijas = new Map(porRepasar.map((l) => [l.letra, l.pista]));
            empezar(nivel, prepararLetras(banco, solo, fijas), sinRelojPartida, false);
          } }, 'Repetir solo lo que fallé') : null,
          el('button', { class: 'btn', onclick: () => (ctx.scorm ? empezar(NIVELES[1], prepararLetras(banco), false, true) : pantallaNivel()) }, 'Jugar otra vez'),
          ctx.scorm ? null : el('a', { class: 'btn', href: ctx.urlMenu }, 'Menú'),
        );

        const usado = reloj ? ` · Tiempo: ${formatearTiempo(reloj.usado)}` : '';
        const partes = [
          titulo,
          el('p', { class: 'puntuacion-grande' }, el('strong', {}, `${c.aciertos}`), ` / ${c.total} aciertos`),
          el('p', { class: 'resumen-datos' },
            el('span', { class: 'dato dato-acierto' }, `✓ ${c.aciertos} aciertos`),
            el('span', { class: 'dato dato-fallo' }, `✗ ${c.fallos} fallos`),
            el('span', { class: 'dato' }, `○ ${c.pendientes} sin responder`),
            usado ? el('span', { class: 'dato' }, usado.replace(' · ', '')) : null,
          ),
          record && c.aciertos > 0 ? el('p', { class: 'record' }, '★ ¡Tu mejor resultado en este rosco!') : null,
          completo ? null : el('p', { class: 'nota' }, 'Ronda de repaso: no cuenta para el código de resultado.'),
          botones,
        ];

        const listas = el('div', { class: 'listas-resumen' },
          fallos.length ? seccionLista('Fallos', fallos, 'fallo') : null,
          pendientes.length ? seccionLista('Sin responder', pendientes, 'pendiente') : null,
          aciertos.length ? el('details', { class: 'lista-plegable' },
            el('summary', {}, `Aciertos (${aciertos.length})`),
            el('ul', { class: 'lista-letras' }, aciertos.map((l) => itemLista(l, 'acierto'))),
          ) : null,
        );

        let bloqueFinal = null;
        if (completo && ctx.scorm) {
          bloqueFinal = el('p', { class: 'aviso-scorm' }, `Tu nota (${Math.round((c.aciertos / c.total) * 100)} / 100) se ha enviado al Aula Virtual.`);
        } else if (completo) {
          bloqueFinal = Comun.panelCodigo({ juego: 'rosco', banco: banco.id, tituloBanco: banco.titulo, puntuacion: `${c.aciertos}/${c.total}` });
        }

        Comun.reemplazar(contenedor, el('section', { class: 'tarjeta resumen' }, partes, bloqueFinal, listas));
        enfocar(titulo);
        anunciar(`${titulos[motivo]}. ${c.aciertos} aciertos de ${c.total}.`);
      }
    }
  }

  function itemLista(l, estado) {
    const iconos = { acierto: '✓', fallo: '✗', pendiente: '○' };
    return el('li', { class: `item-letra ${estado}` },
      el('span', { class: 'item-letra-chapa', 'aria-hidden': 'true' }, l.letra),
      el('div', {},
        el('p', { class: 'item-letra-def' }, el('span', { class: 'solo-lectores' }, `${l.letra}, `), `${iconos[estado]} ${textoTipo(l)}: ${l.pista.definicion}`),
        Comun.bloqueSolucion(l.pista, { dada: estado === 'fallo' ? l.dada : '' }),
      ),
    );
  }

  function seccionLista(titulo, lista, estado) {
    return el('section', { class: 'seccion-lista' },
      el('h2', {}, `${titulo} (${lista.length})`),
      el('ul', { class: 'lista-letras' }, lista.map((l) => itemLista(l, estado))),
    );
  }

  /* ======================================================================
     MODO CLASE: dos roscos enfrentados
     ====================================================================== */

  function modoClase(contenedor, ctx) {
    const bancosRosco = ctx.catalogo.bancos.filter((b) => b.juego === 'rosco');
    const config = Comun.almacen.leer('clase:rosco', null) || {};
    const cfg = {
      nombres: config.nombres || ['Equipo A', 'Equipo B'],
      colores: config.colores || [Comun.COLORES_EQUIPO[0].valor, Comun.COLORES_EQUIPO[1].valor],
      minutos: config.minutos || 3,
      bancoB: ctx.entradas[0].id,
    };
    configurar();

    function configurar() {
      Comun.limpiar();
      const titulo = el('h1', {}, 'Rosco por equipos');
      const equiposCampos = [0, 1].map((i) => {
        const letra = 'AB'[i];
        return el('fieldset', { class: 'config-equipo' },
          el('legend', {}, `Equipo ${letra}`),
          el('label', { for: `nombre-${i}` }, 'Nombre'),
          el('input', { id: `nombre-${i}`, type: 'text', maxlength: '20', value: cfg.nombres[i],
            oninput: (ev) => { cfg.nombres[i] = ev.target.value; } }),
          selectorColor(`color-${i}`, cfg.colores[i], (v) => { cfg.colores[i] = v; }),
        );
      });
      const selMinutos = el('select', { id: 'minutos', onchange: (ev) => { cfg.minutos = Number(ev.target.value); } },
        [2, 3, 4, 5].map((m) => el('option', { value: m, selected: m === cfg.minutos }, `${m} minutos`)));
      const selBancoB = el('select', { id: 'banco-b', onchange: (ev) => { cfg.bancoB = ev.target.value; } },
        bancosRosco.map((b) => el('option', { value: b.id, selected: b.id === cfg.bancoB }, b.id === ctx.entradas[0].id ? `${b.titulo} (el mismo)` : b.titulo)));
      const error = el('p', { class: 'mensaje-error', role: 'alert' });

      Comun.reemplazar(contenedor, el('section', { class: 'tarjeta config-clase' },
        el('div', { class: 'barra-juego' }, el('a', { class: 'btn pequeno', href: ctx.urlMenu }, '← Menú')),
        titulo,
        el('p', { class: 'subtitulo' }, `Tema del equipo A: ${ctx.bancos[0].titulo}`),
        el('div', { class: 'config-equipos' }, equiposCampos),
        el('div', { class: 'config-fila' },
          el('div', {}, el('label', { for: 'minutos' }, 'Tiempo por equipo'), selMinutos),
          el('div', {}, el('label', { for: 'banco-b' }, 'Tema del equipo B'), selBancoB),
        ),
        el('p', { class: 'nota' }, 'Si los dos equipos usan el mismo tema, cuando una letra tiene varias pistas se elige una al azar para cada equipo.'),
        ayudaAtajos(),
        error,
        el('button', { class: 'btn primario grande', onclick: async () => {
          cfg.nombres = cfg.nombres.map((n, i) => n.trim() || `Equipo ${'AB'[i]}`);
          Comun.almacen.guardar('clase:rosco', { nombres: cfg.nombres, colores: cfg.colores, minutos: cfg.minutos });
          let bancoB = ctx.bancos[0];
          if (cfg.bancoB !== ctx.entradas[0].id) {
            try {
              bancoB = await ctx.cargarBanco(bancosRosco.find((b) => b.id === cfg.bancoB));
            } catch (e) { error.textContent = e.message; return; }
          }
          jugar([ctx.bancos[0], bancoB]);
        } }, 'Empezar'),
      ));
      enfocar(titulo);
    }

    function jugar(bancos) {
      Comun.limpiar();
      const equipos = bancos.map((banco, i) => {
        const letras = prepararLetras(banco);
        const eq = { nombre: cfg.nombres[i], color: cfg.colores[i], banco, letras, actual: letras.findIndex((l) => l.activa), terminado: false };
        eq.terminado = eq.actual < 0;
        eq.reloj = new Reloj(cfg.minutos * 60000, {
          alTick: () => pintarCabecera(eq),
          alAcabar: () => tiempoAgotado(eq),
        });
        return eq;
      });
      let turno = 0;
      let fase = 'espera'; // espera | jugando | correccion | pausa | fin
      let mensaje = null; // { tipo, texto }
      let solucionVisible = false;

      // Estructura fija de la pantalla
      equipos.forEach((eq, i) => {
        eq.rosco = crearRosco(eq.letras, { color: eq.color, etiqueta: `Rosco de ${eq.nombre}` });
        eq.cabReloj = el('span', { class: 'equipo-reloj' });
        eq.cabDatos = el('span', { class: 'equipo-datos' });
        eq.cabTurno = el('span', { class: 'equipo-turno' });
        eq.centroLetra = el('span', { class: 'rosco-centro-letra' });
        eq.rosco.centro.append(eq.centroLetra, eq.cabReloj);
        eq.columna = el('section', { class: 'columna-equipo', style: `--color-equipo:${eq.color}`, 'aria-label': eq.nombre },
          el('header', { class: 'cabecera-equipo' },
            el('h2', {}, eq.nombre), eq.cabTurno, eq.cabDatos),
          eq.rosco.nodo,
        );
        eq.indice = i;
      });
      const centro = el('section', { class: 'centro-clase', 'aria-live': 'polite' });
      const botonPausa = el('button', { class: 'btn pequeno', onclick: alternarPausa }, 'Pausa');
      Comun.reemplazar(contenedor, el('div', { class: 'juego-rosco-clase' },
        el('div', { class: 'barra-juego' },
          el('a', { class: 'btn pequeno', href: ctx.urlMenu }, '← Menú'),
          el('h1', { class: 'titulo-juego' }, 'Rosco por equipos'),
          botonPausa,
        ),
        el('div', { class: 'tablero-rosco-clase' }, equipos[0].columna, centro, equipos[1].columna),
      ));

      Comun.atajosClase({
        a: acierto, f: fallo, p: pasar, espacio: siguiente, s: alternarSolucion, escape: alternarPausa,
      });
      Comun.alSalir(() => equipos.forEach((e) => e.reloj.parar()));
      const eqActual = () => equipos[turno];
      const otro = () => equipos[1 - turno];
      if (equipos[0].terminado) turno = 1;
      render();

      function pintarCabecera(eq) {
        const c = contar(eq.letras);
        eq.cabReloj.textContent = formatearTiempo(eq.reloj.restante);
        eq.cabReloj.classList.toggle('poco-tiempo', eq.reloj.restante <= 20000);
        Comun.reemplazar(eq.cabDatos,
          el('span', { class: 'dato dato-acierto' }, `✓ ${c.aciertos}`),
          el('span', { class: 'dato dato-fallo' }, `✗ ${c.fallos}`),
        );
        const activo = equipos[turno] === eq && fase !== 'fin';
        eq.columna.classList.toggle('activa', activo);
        eq.columna.classList.toggle('terminada', eq.terminado);
        eq.cabTurno.textContent = eq.terminado ? 'Terminado' : activo ? '▶ Su turno' : '';
      }

      function render() {
        equipos.forEach((eq) => {
          eq.rosco.pintar(fase === 'fin' || eq.terminado ? -1 : eq.actual);
          eq.centroLetra.textContent = !eq.terminado && eq.actual >= 0 ? eq.letras[eq.actual].letra : '';
          pintarCabecera(eq);
        });
        botonPausa.textContent = fase === 'pausa' ? 'Reanudar' : 'Pausa';
        botonPausa.disabled = !(fase === 'jugando' || fase === 'pausa');
        Comun.reemplazar(centro, ...contenidoCentro());
      }

      function cajaMensaje() {
        if (!mensaje) return null;
        return el('p', { class: `mensaje-clase ${mensaje.tipo}` }, mensaje.texto);
      }

      function contenidoCentro() {
        const eq = eqActual();
        if (fase === 'fin') return finPartida();
        if (fase === 'pausa') {
          return [el('p', { class: 'estado-grande' }, '⏸ En pausa'), el('button', { class: 'btn primario grande', onclick: alternarPausa }, 'Reanudar (Esc)')];
        }
        if (fase === 'espera') {
          return [
            cajaMensaje(),
            el('p', { class: 'turno-de', style: `--color-equipo:${eq.color}` }, 'Turno de ', el('strong', {}, eq.nombre)),
            el('button', { class: 'btn primario grande', onclick: siguiente }, 'Empezar turno (Espacio)'),
          ];
        }
        const l = eq.letras[eq.actual];
        const cabecera = [
          el('p', { class: 'turno-de', style: `--color-equipo:${eq.color}` }, el('strong', {}, eq.nombre)),
          el('p', { class: 'pregunta-tipo grande' }, textoTipo(l)),
          el('p', { class: 'pregunta-definicion grande' }, l.pista.definicion),
        ];
        if (fase === 'correccion') {
          return [
            ...cabecera,
            el('div', { class: 'correccion visible' },
              el('p', { class: 'resultado-fallo' }, el('span', { 'aria-hidden': 'true' }, '✗ '), 'Fallo'),
              Comun.bloqueSolucion(l.pista)),
            el('button', { class: 'btn primario grande', onclick: siguiente }, `Siguiente: turno de ${otro().terminado ? eq.nombre : otro().nombre} (Espacio)`),
          ];
        }
        return [
          cajaMensaje(),
          ...cabecera,
          solucionVisible ? el('p', { class: 'solucion-profe' }, `Solución: ${l.pista.respuesta}`) : null,
          el('div', { class: 'botones-validar' },
            el('button', { class: 'btn btn-acierto', onclick: acierto }, el('span', { 'aria-hidden': 'true' }, '✓ '), 'Acierto', el('kbd', {}, 'A')),
            el('button', { class: 'btn btn-fallo', onclick: fallo }, el('span', { 'aria-hidden': 'true' }, '✗ '), 'Fallo', el('kbd', {}, 'F')),
            el('button', { class: 'btn btn-pasar', onclick: pasar }, el('span', { 'aria-hidden': 'true' }, '↻ '), 'Pasapalabra', el('kbd', {}, 'P')),
          ),
          el('p', { class: 'nota' }, 'S: ver u ocultar la solución · Esc: pausa'),
        ];
      }

      function acierto() {
        if (fase !== 'jugando') return;
        const eq = eqActual();
        const l = eq.letras[eq.actual];
        l.estado = ESTADOS.acierto;
        sonido.acierto();
        mensaje = { tipo: 'acierto', texto: `✓ ${l.letra}: ${l.pista.respuesta}` };
        solucionVisible = false;
        const s = siguientePendiente(eq.letras, eq.actual);
        if (s < 0) {
          eq.terminado = true;
          eq.reloj.parar();
          cambiarTurno();
        } else {
          eq.actual = s;
          render();
        }
      }

      function fallo() {
        if (fase !== 'jugando') return;
        const eq = eqActual();
        const l = eq.letras[eq.actual];
        l.estado = ESTADOS.fallo;
        eq.reloj.parar();
        sonido.fallo();
        solucionVisible = false;
        fase = 'correccion';
        render();
      }

      function pasar() {
        if (fase !== 'jugando') return;
        const eq = eqActual();
        eq.reloj.parar();
        sonido.pasar();
        mensaje = { tipo: 'pasar', texto: `↻ ${eq.nombre} pasa la ${eq.letras[eq.actual].letra}` };
        solucionVisible = false;
        eq.actual = siguientePendiente(eq.letras, eq.actual);
        cambiarTurno();
      }

      function siguiente() {
        if (fase === 'espera') {
          fase = 'jugando';
          eqActual().reloj.iniciar();
          render();
        } else if (fase === 'correccion') {
          const eq = eqActual();
          const s = siguientePendiente(eq.letras, eq.actual);
          if (s < 0) eq.terminado = true; else eq.actual = s;
          mensaje = null;
          cambiarTurno();
        } else if (fase === 'pausa') {
          alternarPausa();
        }
      }

      /** Da el turno al otro equipo si le queda juego; si no, sigue el mismo. */
      function cambiarTurno() {
        if (!otro().terminado) turno = 1 - turno;
        else if (eqActual().terminado) { terminarPartida(); return; }
        fase = 'jugando';
        eqActual().reloj.iniciar();
        render();
      }

      function tiempoAgotado(eq) {
        eq.terminado = true;
        sonido.tiempo();
        solucionVisible = false;
        if (fase !== 'jugando' || eqActual() !== eq) { render(); return; }
        mensaje = { tipo: 'tiempo', texto: `⏰ Se acabó el tiempo de ${eq.nombre}` };
        if (!otro().terminado) {
          turno = 1 - turno;
          fase = 'espera';
          render();
        } else {
          terminarPartida();
        }
      }

      function alternarPausa() {
        if (fase === 'jugando') { eqActual().reloj.parar(); fase = 'pausa'; render(); }
        else if (fase === 'pausa') { fase = 'jugando'; eqActual().reloj.iniciar(); render(); }
      }

      function alternarSolucion() {
        if (fase !== 'jugando') return;
        solucionVisible = !solucionVisible;
        render();
      }

      function terminarPartida() {
        equipos.forEach((e) => e.reloj.parar());
        fase = 'fin';
        sonido.fin();
        render();
      }

      function finPartida() {
        const [a, b] = equipos.map((e) => ({ eq: e, ...contar(e.letras) }));
        let ganador = null;
        if (a.aciertos !== b.aciertos) ganador = a.aciertos > b.aciertos ? a : b;
        else if (a.fallos !== b.fallos) ganador = a.fallos < b.fallos ? a : b;
        const titular = ganador
          ? el('p', { class: 'ganador', style: `--color-equipo:${ganador.eq.color}` }, '🏆 Gana ', el('strong', {}, ganador.eq.nombre))
          : el('p', { class: 'ganador' }, '¡Empate!');
        anunciar(ganador ? `Gana ${ganador.eq.nombre}` : 'Empate');
        const desempate = ganador && a.aciertos === b.aciertos ? el('p', { class: 'nota' }, 'Mismos aciertos: gana quien menos ha fallado.') : null;
        return [
          titular,
          desempate,
          el('table', { class: 'tabla-resultados' },
            el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Equipo'), el('th', { scope: 'col' }, 'Aciertos'), el('th', { scope: 'col' }, 'Fallos'), el('th', { scope: 'col' }, 'Sin responder'))),
            el('tbody', {}, [a, b].map((r) => el('tr', {},
              el('th', { scope: 'row' }, el('span', { class: 'punto-color', style: `background:${r.eq.color}` }), r.eq.nombre),
              el('td', {}, r.aciertos), el('td', {}, r.fallos), el('td', {}, r.pendientes)))),
          ),
          el('div', { class: 'fila-botones centrada' },
            el('button', { class: 'btn primario', onclick: () => jugar(bancos) }, 'Revancha'),
            el('button', { class: 'btn', onclick: configurar }, 'Configurar'),
          ),
          ...equipos.map((e) => el('details', { class: 'lista-plegable' },
            el('summary', {}, `Respuestas de ${e.nombre}`),
            el('ul', { class: 'lista-letras compacta' }, e.letras.filter((l) => l.activa).map((l) => itemLista(l, l.estado))),
          )),
        ];
      }
    }
  }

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

  function ayudaAtajos() {
    return el('details', { class: 'ayuda-atajos' },
      el('summary', {}, 'Atajos de teclado y reglas'),
      el('ul', {},
        el('li', {}, el('kbd', {}, 'Espacio'), ' empezar turno / siguiente'),
        el('li', {}, el('kbd', {}, 'A'), ' acierto: el equipo sigue con la siguiente letra'),
        el('li', {}, el('kbd', {}, 'F'), ' fallo: se muestra la respuesta y el turno cambia'),
        el('li', {}, el('kbd', {}, 'P'), ' pasapalabra: la letra vuelve en la siguiente vuelta y el turno cambia'),
        el('li', {}, el('kbd', {}, 'S'), ' ver u ocultar la solución (para la profesora)'),
        el('li', {}, el('kbd', {}, 'Esc'), ' pausa'),
        el('li', {}, 'El reloj de cada equipo solo corre durante su turno. Gana quien más acierte; en empate, quien menos falle.'),
      ));
  }

  Juegos.rosco = {
    iniciar(contenedor, ctx) {
      if (ctx.modo === 'clase' && !ctx.scorm) modoClase(contenedor, ctx);
      else modoAlumno(contenedor, ctx);
    },
    selectorColor,
  };
})();
