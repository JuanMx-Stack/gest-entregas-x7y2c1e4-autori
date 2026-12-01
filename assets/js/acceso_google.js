/* Google Identity Services + Google Sheets API.
 * La web de GitHub Pages es pública. Lo privado son los datos de Sheets,
 * protegidos por permisos Google. No guardar tokens de acceso en disco.
 */
const ACCESS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
const GoogleAuth = (() => {
  let token = '', vence = 0, tokenClient = null, iniciando = false;
  // Solo durante la pestaña actual; nunca almacenar el token en GitHub/localStorage.
  const SESSION_KEY = 'acceso_google_temporal_15min_v1';
  const DURACION_MAXIMA_MS = 15 * 60 * 1000;
  try { sessionStorage.removeItem('acceso_google_temporal_v2'); } catch (_) {}
  function limpiarSesionTemporal() {
    try { sessionStorage.removeItem(SESSION_KEY); } catch (_) {}
  }
  function conservarSesionTemporal() {
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({
        token, vence, clientId: CFG.clientId, sheet: CFG.sheet
      }));
    } catch (_) { /* Sin acceso a sessionStorage, se mantiene el modo original. */ }
  }
  async function restaurar() {
    if (iniciando || autorizado() || !CFG.clientId || !CFG.sheet) return;
    let guardada;
    try { guardada = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); }
    catch (_) { limpiarSesionTemporal(); return; }
    if (!guardada) return;
    if (guardada.clientId !== CFG.clientId || guardada.sheet !== CFG.sheet ||
      typeof guardada.token !== 'string' || !guardada.token ||
      !Number.isFinite(guardada.vence) || Date.now() >= guardada.vence) {
      limpiarSesionTemporal();
      mensaje('La autorización anterior caducó. Inicia sesión con Google.');
      return;
    }
    iniciando = true;
    token = guardada.token; vence = guardada.vence;
    mensaje('Recuperando sesión y comprobando permisos de Google Sheets…');
    try {
      await PrivadoSheets.verificarAcceso();
      pantalla(false);
      await iniciarSistemaProtegido();
      iniciando = false;
    } catch(error) {
      bloquear('No se pudo recuperar la sesión: ' + error.message + '. Inicia sesión con Google.');
    }
  }
  function mensaje(texto, error=false) {
    const el = document.getElementById('access-message');
    if (el) {
      el.textContent = texto;
      el.style.color = error ? 'var(--danger)' : 'var(--mu)';
    }
  }
  function autorizado() { return !!token && Date.now() < vence; }
  function sesionVencida() { return !!token && Date.now() >= vence; }
  function pantalla(bloquear) {
    document.getElementById('access-lock').hidden = !bloquear;
    document.getElementById('private-app').hidden = bloquear;
    document.getElementById('logout-button').hidden = bloquear;
    document.title = bloquear ? 'Acceso privado · Gestión de Entregas' : 'Gestión de Entregas';
  }
  function bloquear(texto='Inicia sesión con tu cuenta de Google.') {
    limpiarSesionTemporal();
    token = ''; vence = 0; iniciando = false; tokenClient = null;
    if (typeof L !== 'undefined') L = [];
    if (typeof colaPendiente !== 'undefined') colaPendiente.length = 0;
    if (typeof render === 'function') render();
    pantalla(true); mensaje(texto);
  }
  async function iniciar() {
    if (iniciando) return;
    if (!CFG.clientId || !CFG.sheet) {
      mensaje('Primero pulsa ⚙️ Configurar acceso e introduce el ID OAuth y el ID de Google Sheets.',true);
      return;
    }
    if (!navigator.onLine) { mensaje('No hay conexión a Internet.',true); return; }
    if (!window.google?.accounts?.oauth2) {
      mensaje('Google Identity Services todavía no cargó. Comprueba Internet e inténtalo nuevamente.',true);
      return;
    }
    iniciando = true;
    mensaje('Abriendo el acceso de Google…');
    try {
      tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: CFG.clientId,
        scope: ACCESS_SCOPE,
        callback: async respuesta => {
          if (!respuesta?.access_token || respuesta.error) {
            iniciando = false;
            mensaje('Google no autorizó el acceso: '+String(respuesta?.error || 'sin token'),true);
            return;
          }
          token = respuesta.access_token;
          vence = Date.now() + Math.min(DURACION_MAXIMA_MS, Math.max(0, Number(respuesta.expires_in || 3600) - 90) * 1000);
          mensaje('Comprobando tus permisos sobre Google Sheets…');
          try {
            await PrivadoSheets.verificarAcceso();
            conservarSesionTemporal();
            pantalla(false);
            iniciando = false;
            await iniciarSistemaProtegido();
          } catch (error) {
            bloquear('No se pudo abrir la hoja con esta cuenta: '+error.message);
          }
        }
      });
      tokenClient.requestAccessToken({prompt:'select_account'});
    } catch(error) {
      iniciando = false;
      mensaje('No se pudo abrir Google: '+error.message,true);
    }
  }
  function cerrar() {
    if (typeof leerCola === 'function' && leerCola().length &&
      !confirm('Hay cambios pendientes de guardar. ¿Cerrar de todos modos?')) return;
    const actual = token;
    // Salir retira la clave temporal; la clave recordada voluntariamente queda en este dispositivo.
    try { sessionStorage.removeItem('gem_entregas_privado'); CFG.gem = ''; } catch(_) {}
    bloquear('Sesión cerrada. Los paquetes ya no aparecen en pantalla.');
    // Cerrar sesión no revoca permisos futuros, únicamente el token actual.
    if (actual && window.google?.accounts?.oauth2) {
      google.accounts.oauth2.revoke(actual,()=>{});
    }
  }
  async function solicitar(ruta,opciones={}) {
    if (!autorizado()) {
      bloquear('La sesión de Google venció. Vuelve a iniciar sesión.');
      throw new Error('La sesión de Google no está activa');
    }
    const url = 'https://sheets.googleapis.com/v4/spreadsheets/' +
      encodeURIComponent(CFG.sheet) + ruta;
    const res = await fetch(url, {
      ...opciones,
      cache: 'no-store',
      headers: {
        'Authorization':'Bearer '+token,
        ...(opciones.body ? {'Content-Type':'application/json'} : {}),
        ...(opciones.headers || {})
      }
    });
    if (res.status === 401) {
      bloquear('Google solicitó volver a iniciar sesión.');
      throw new Error('Token vencido');
    }
    const data = await res.json().catch(()=>({}));
    if (!res.ok) throw new Error(data?.error?.message || ('Google Sheets devolvió HTTP '+res.status));
    return data;
  }
  return {iniciar,cerrar,bloquear,restaurar,autorizado,sesionVencida,pantalla,solicitar,mensaje};
})();

const PrivadoSheets = (() => {
  let hoja = null;
  const escaparPestana = nombre => "'" + String(nombre).replace(/'/g,"''") + "'";
  const rango = texto => encodeURIComponent(escaparPestana(hoja.title) + '!' + texto);
  const keyId = v => String(v ?? '').trim();
  const valorFecha = v => {
    const s = String(v ?? '').trim();
    let m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s);
    if (m) return m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');
    m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (m) return m[1]+'-'+m[2]+'-'+m[3];
    return s || hoyLocal();
  };
  const valores = p => [String(p.id), String(p.date || p.fecha || ''),
    String(p.n || ''),String(p.t || ''),String(p.a || ''),String(p.g || ''),
    String(p.x || ''),Number(p.att || 0),String(p.st || 'pend'),String(p.w || '')];
  async function verificarAcceso() {
    const info = await GoogleAuth.solicitar('?fields='+encodeURIComponent('sheets(properties(sheetId,title))'));
    const pestañas = (info.sheets || []).map(s=>s.properties).filter(Boolean);
    hoja = CFG.tab ? pestañas.find(s=>s.title===CFG.tab) : pestañas[0];
    if (!hoja) throw new Error('No existe la pestaña indicada en el archivo de Sheets');
    await GoogleAuth.solicitar('/values/'+rango('A1:J2'));
  }
  async function leerFilas() {
    if (!hoja) await verificarAcceso();
    const r = await GoogleAuth.solicitar('/values/'+rango('A1:J')+'?valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING');
    const todas = (r.values || []).map((c,i)=>({c,fila:i+1}));
    const primera = todas[0]?.c || [];
    const cabecera = /^(id|identificador)$/i.test(String(primera[0] || '').trim()) &&
      /fecha|date/i.test(String(primera[1] || ''));
    return todas.slice(cabecera ? 1 : 0).filter(x=>x.c.some(v=>String(v??'').trim()));
  }
  async function listar() {
    return (await leerFilas()).map(({c,fila}) => ({
      id:keyId(c[0] || fila), fecha:valorFecha(c[1]), n:String(c[2] || 'Sin nombre'),
      t:String(c[3] || ''), a:String(c[4] || 'Sin dirección'), g:String(c[5] || ''),
      x:String(c[6] || ''),att:Number.parseInt(c[7],10)||0,
      st:String(c[8] || 'pend'),w:String(c[9] || ''),__fila:fila
    }));
  }
  async function escribir(p) {
    if (!hoja) await verificarAcceso();
    const filas = await leerFilas();
    const encontrado = filas.find(({c})=>keyId(c[0])===keyId(p.id));
    if (p.action==='addPackage') {
      if (encontrado) return; // Reintento seguro.
      await GoogleAuth.solicitar('/values/'+rango('A:J')+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS',{
        method:'POST',body:JSON.stringify({majorDimension:'ROWS',values:[valores(p)]})
      });
    } else if (p.action==='updatePackage') {
      if (!encontrado) throw new Error('El paquete no existe en la hoja; no se modificó.');
      await GoogleAuth.solicitar('/values/'+rango('A'+encontrado.fila+':J'+encontrado.fila)+'?valueInputOption=RAW',{
        method:'PUT',body:JSON.stringify({majorDimension:'ROWS',values:[valores(p)]})
      });
    } else if (p.action==='deletePackage') {
      if (!encontrado) return;
      await GoogleAuth.solicitar(':batchUpdate',{
        method:'POST',body:JSON.stringify({requests:[{deleteDimension:{range:{
          sheetId:hoja.sheetId,dimension:'ROWS',startIndex:encontrado.fila-1,endIndex:encontrado.fila
        }}}]})
      });
    } else {
      throw new Error('Acción no admitida: '+String(p.action));
    }
  }
  return {verificarAcceso,leerFilas,listar,escribir};
})();
