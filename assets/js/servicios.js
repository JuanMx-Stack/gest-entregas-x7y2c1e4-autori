// Traduce errores sin confundir saturación o lentitud con una clave inválida.
function describirErrorGemini(error) {
  if (error && error.name === "AbortError") return "Tiempo de espera agotado; el servicio podría estar lento";
  const codigo = error && error.httpStatus;
  if (codigo === 400) return "Solicitud o modelo no válido (HTTP 400)";
  if (codigo === 401 || codigo === 403) return "Acceso rechazado: revisa la clave, permisos y restricciones (HTTP " + codigo + ")";
  if (codigo === 404) return "Modelo no disponible o nombre incorrecto (HTTP 404)";
  if (codigo === 429) return "Cuota o límite de solicitudes alcanzado (HTTP 429)";
  if (codigo === 500 || codigo === 502 || codigo === 503 || codigo === 504) return "Servidor de Gemini ocupado o no disponible (HTTP " + codigo + ")";
  if (codigo) return "Error del servicio (HTTP " + codigo + ")";
  if (error instanceof TypeError) return "Error de red o bloqueo del navegador";
  return (error && error.message) ? String(error.message).slice(0, 150) : "No se pudo verificar";
}
async function pedirGemini(partes, configuracion, tiempoMs) {
  const modelo = CFG.model || APP_PUBLIC.modeloOCR;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), tiempoMs);
  try {
    const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(modelo) + ":generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": CFG.gem },
      body: JSON.stringify({ contents: [{ parts: partes }], generationConfig: configuracion }),
      signal: controller.signal
    });
    if (!r.ok) {
      const err = new Error("Gemini devolvió HTTP " + r.status);
      err.httpStatus = r.status;
      throw err;
    }
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}
async function comprobarGemini() {
  if (!GoogleAuth.autorizado() || gemCheckRunning) return;
  if (!CFG.gem) { pintarDiag("gem", "Falta configurar la clave", "warn"); return; }
  if (!comprobarInternet()) return;
  gemCheckRunning = true;
  pintarDiag("gem", "Verificando respuesta de Gemini…", "wait");
  try {
    const data = await pedirGemini([{ text: "Responde únicamente: OK" }], { temperature: 0, maxOutputTokens: 16 }, 45000);
    if (!data.candidates?.length) throw new Error("Gemini no devolvió candidatos");
    pintarDiag("gem", "Conectada y verificada ✓", "ok");
  } catch (e) {
    pintarDiag("gem", "No verificada: " + describirErrorGemini(e), "bad");
  } finally {
    gemCheckRunning = false;
    refrescarEstado();
  }
}
async function comprobarSheets() {
  if (!GoogleAuth.autorizado()) return;
  pintarDiag('sheet','Consultando hoja privada…','wait');
  try {
    await cargarDatos();
    pintarDiag('sheet','Privada y accesible ✓','ok');
  } catch (e) {
    pintarDiag('sheet','Acceso a Google Sheets falló: ' + e.message,'bad');
    falloRed = true;
  }
  refrescarEstado();
}
function actualizarDiagSync() {
  const n = colaPendiente.length;
  if (!GoogleAuth.autorizado()) return pintarDiag('sync','Inicia sesión','warn');
  if (!navigator.onLine) return pintarDiag('sync','Sin conexión: no se pueden guardar cambios','warn');
  if (n) return pintarDiag('sync',n + ' cambio(s) pendientes en esta pestaña','warn');
  pintarDiag('sync',ultimaConfirmacionSync ? 'Cambios confirmados ✓' : 'Sin cambios pendientes','ok');
}
function leerCola() { return colaPendiente.slice(); }
function guardarCola(c) { colaPendiente.splice(0,colaPendiente.length,...c); }
function estado(texto, ok) {
  const st=document.getElementById('sync-status');
  st.textContent=texto; st.classList.toggle('off',!ok);
}
function refrescarEstado() {
  if (!GoogleAuth.autorizado()) return estado('Acceso protegido',false);
  if (!navigator.onLine) return estado('Sin conexión',false);
  if (falloRed) return estado('Error de conexión',false);
  if (leerCola().length) return estado('Cambios pendientes: '+leerCola().length,false);
  estado('Sistema Activo',true);
}
async function solicitarLecturaSheets() {
  if (!GoogleAuth.autorizado()) throw new Error('Primero inicia sesión');
  return await PrivadoSheets.listar();
}
async function vaciarCola() {
  if (enviando || !GoogleAuth.autorizado() || !navigator.onLine) return;
  enviando = true;
  try {
    while (colaPendiente.length) {
      const payload = colaPendiente[0];
      await PrivadoSheets.escribir(payload);
      colaPendiente.shift();
      ultimaConfirmacionSync = true;
      falloRed = false;
    }
    await cargarDatos(); // Confirmar la lectura después de escribir.
  } catch(e) {
    falloRed = true;
    pintarDiag('sync','Error de guardado: '+e.message,'bad');
    if (GoogleAuth.autorizado() && navigator.onLine) {
      try { await cargarDatos(); } catch(_) {} // Releer para no mostrar un estado falso.
    }
  } finally {
    enviando=false; refrescarEstado(); actualizarDiagSync();
  }
}
function enviar(payload) {
  if (!GoogleAuth.autorizado()) return alert('Inicia sesión con Google primero.');
  if (!navigator.onLine) return alert('Sin conexión: no se ha guardado el cambio.');
  colaPendiente.push(payload);
  ultimaConfirmacionSync=false;
  refrescarEstado(); actualizarDiagSync();
  vaciarCola();
}
window.addEventListener('online', () => {
  if (!GoogleAuth.autorizado()) return;
  falloRed=false; refrescarEstado(); vaciarCola();
});
window.addEventListener('offline', refrescarEstado);
