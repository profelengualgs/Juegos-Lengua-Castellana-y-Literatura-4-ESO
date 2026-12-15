/* Envoltorio SCORM 1.2 para el Aula Virtual de EducaMadrid (Moodle).
   Solo se activa si encuentra la API del LMS; si no, no hace nada. */
'use strict';

const Scorm = (() => {
  let api = null;
  let inicio = Date.now();
  let terminado = false;

  function buscarEn(ventana) {
    let intentos = 0;
    let w = ventana;
    while (w && intentos < 12) {
      try {
        if (w.API) return w.API;
      } catch { /* otra procedencia: no se puede mirar */ }
      if (!w.parent || w.parent === w) break;
      w = w.parent;
      intentos++;
    }
    return null;
  }

  function iniciar() {
    if (api) return true;
    try {
      api = buscarEn(window) || (window.opener ? buscarEn(window.opener) : null);
    } catch { api = null; }
    if (!api) return false;
    try {
      api.LMSInitialize('');
      const estado = api.LMSGetValue('cmi.core.lesson_status');
      if (!estado || estado === 'not attempted') api.LMSSetValue('cmi.core.lesson_status', 'incomplete');
      api.LMSCommit('');
    } catch (e) { console.warn('SCORM: error al iniciar', e); }
    inicio = Date.now();
    window.addEventListener('pagehide', finalizar);
    window.addEventListener('beforeunload', finalizar);
    return true;
  }

  function activo() { return !!api; }

  /** porcentaje: 0–100 */
  function enviarPuntuacion(porcentaje) {
    if (!api) return;
    const nota = Math.max(0, Math.min(100, Math.round(porcentaje)));
    try {
      api.LMSSetValue('cmi.core.score.min', '0');
      api.LMSSetValue('cmi.core.score.max', '100');
      api.LMSSetValue('cmi.core.score.raw', String(nota));
      api.LMSSetValue('cmi.core.lesson_status', nota >= 50 ? 'passed' : 'failed');
      api.LMSCommit('');
    } catch (e) { console.warn('SCORM: no se pudo enviar la nota', e); }
  }

  function tiempoSesion() {
    const s = Math.floor((Date.now() - inicio) / 1000);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const seg = s % 60;
    return `${String(h).padStart(4, '0')}:${String(m).padStart(2, '0')}:${String(seg).padStart(2, '0')}.00`;
  }

  function finalizar() {
    if (!api || terminado) return;
    terminado = true;
    try {
      api.LMSSetValue('cmi.core.session_time', tiempoSesion());
      api.LMSCommit('');
      api.LMSFinish('');
    } catch (e) { console.warn('SCORM: error al cerrar', e); }
  }

  return { iniciar, activo, enviarPuntuacion, finalizar };
})();
