// Solo opciones públicas. Nunca guardes claves, números ni datos de clientes en config.json.
const APP_PUBLIC = { modeloOCR: "gemini-2.5-flash" };
async function cargarConfigPublica() {
  try {
    const r = await fetch("./config.json", {cache: "no-store"});
    if (!r.ok) return;
    const cfg = await r.json();
    if (typeof cfg.modeloOCR === "string" && /^[a-zA-Z0-9._-]{2,80}$/.test(cfg.modeloOCR)) {
      APP_PUBLIC.modeloOCR = cfg.modeloOCR;
    }
  } catch (_) { /* Vista previa file://: se conserva el valor predeterminado. */ }
}

// Conservamos solo parámetros no secretos en localStorage; la clave Gemini queda en sessionStorage.
const PRIVATE_CONFIG_KEY = 'cfg_entregas_privado_v1';
const CFG = (() => {
  let cfg={};
  try { cfg=JSON.parse(localStorage.getItem(PRIVATE_CONFIG_KEY)||'{}'); } catch(_) {}
  cfg.gem = sessionStorage.getItem('gem_entregas_privado') || localStorage.getItem('gem_entregas_recordada_v1') || '';
  return cfg;
})();
const SPREADSHEET_ID = CFG.sheet || '';
// La versión protegida no admite Apps Script público ni consulta Google Visualization.
const API_URL = '';
// Limpia cachés de datos personales que dejaron versiones anteriores en este origen.
try {
  localStorage.removeItem('cache_entregas');
  localStorage.removeItem('cola_entregas');
  localStorage.removeItem('cfg_entregas');
} catch(_) {}
const E = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function isoLocal(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
function hoyLocal(){return isoLocal(new Date());}
function fechaSheet(v){
  if(!v) return hoyLocal();
  const m=/^Date\((\d+),(\d+),(\d+)/.exec(v);
  if(m) return m[1]+"-"+String(+m[2]+1).padStart(2,"0")+"-"+String(+m[3]).padStart(2,"0");
  return String(v).split("T")[0];
}
function paquete(p,action){return {action,id:p.id,date:p.fecha,n:p.n,t:p.t,a:p.a,g:p.g,x:p.x||"",att:p.att,st:p.st,w:p.w};}
let falloRed = false, enviando = false;
const diagnostico = { net: 'wait', gem: 'wait', api: 'wait', sheet: 'wait', sync: 'wait' };
let gemCheckRunning = false;
let ultimaConfirmacionSync = false;
const colaPendiente = [];
function pintarDiag(clave, texto, tipo) {
  diagnostico[clave] = tipo;
  const el = document.getElementById("diag-" + clave);
  if (el) { el.textContent = texto; el.className = tipo === "ok" ? "diag-ok" : tipo === "bad" ? "diag-bad" : tipo === "warn" ? "diag-warn" : "diag-wait"; }
  const up = document.getElementById("diag-updated");
  if (up) up.textContent = "Última actualización: " + new Date().toLocaleTimeString();
}
function comprobarInternet() {
  const ok = navigator.onLine;
  pintarDiag("net", ok ? "Conectado" : "Sin conexión", ok ? "ok" : "bad");
  if (!ok) {
    pintarDiag("gem", "En espera de Internet", "warn");
    pintarDiag("api", "En espera de Internet", "warn");
    pintarDiag("sheet", "En espera de Internet", "warn");
  }
  refrescarEstado();
  return ok;
}
function comprobarAppsScript() {
  pintarDiag('api', GoogleAuth.autorizado() ? 'Google OAuth autorizado ✓' : 'Inicio de sesión requerido',
    GoogleAuth.autorizado() ? 'ok' : 'warn');
}
