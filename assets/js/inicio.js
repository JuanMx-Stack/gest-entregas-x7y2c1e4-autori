// No se carga ningún dato personal antes de completar la autorización Google.
async function iniciarSistemaProtegido() {
  await cargarConfigPublica();
  document.getElementById('ocr-st').textContent = CFG.gem ? 'Clave Gemini disponible solo en esta pestaña.' : 'Para usar Gemini, configúralo en ⚙️. OCR básico disponible.';
  comprobarInternet(); comprobarAppsScript(); actualizarDiagSync();
  await comprobarSheets();
  comprobarGemini();
}
window.addEventListener('DOMContentLoaded', () => {
  GoogleAuth.pantalla(true);
  GoogleAuth.mensaje((CFG.sheet && CFG.clientId)
    ? 'Inicia sesión con tu cuenta de Google para consultar tu hoja privada.'
    : 'Primero configura el ID de tu hoja y el OAuth Client ID desde Configurar acceso.');
  // Recupera el token temporal tras F5, pero valida los permisos antes de mostrar datos.
  GoogleAuth.restaurar();
  // Bloquea automáticamente la vista si el token ya no es válido.
  setInterval(() => {
    if (GoogleAuth.sesionVencida()) GoogleAuth.bloquear('Tu sesión venció. Inicia sesión con Google otra vez.');
  }, 5000);
  // Ya no se consultan rutas públicas de gviz ni Apps Script.
  setInterval(() => {
    if (!GoogleAuth.autorizado()) return;
    comprobarInternet(); comprobarAppsScript(); actualizarDiagSync();
    if (navigator.onLine) { comprobarGemini(); comprobarSheets(); if (leerCola().length) vaciarCola(); }
  },300000);
  setInterval(()=> { if (GoogleAuth.autorizado() && leerCola().length) vaciarCola(); },20000);
});
