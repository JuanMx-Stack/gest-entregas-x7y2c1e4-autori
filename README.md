# Gestión de Entregas — acceso privado con tu Google (GitHub Pages)

Este proyecto conserva la **interfaz de Gestión de Entregas** y el enlace de GitHub Pages, pero **ya no lee Sheets mediante Google Visualization (gviz) ni escribe mediante el Apps Script público anterior**. La hoja se abre directamente con Google Sheets API y la autorización OAuth de tu cuenta. La web y su código HTML/CSS/JS continúan siendo públicos en GitHub; **lo protegido son los datos de Google Sheets**.

> **NO sustituyas el repositorio hasta seguir la preparación y hacer una copia de tu hoja.** Primero realiza pruebas con datos ficticios y no expongas información de clientes sin permiso.

## 1. Antes de instalar (importantísimo)

1. En tu página anterior comprueba que la sincronización indique que no hay cambios pendientes.
2. En Google Sheets crea una **copia de seguridad** de la hoja: Archivo → Hacer una copia. No compartas esa copia públicamente.
3. Conserva tu **clave Gemini** en tu gestor de contraseñas o en un lugar privado: **no la pongas en GitHub**. La nueva versión borra la configuración local antigua y solicita volver a introducirla.
4. Guarda una copia del repositorio anterior antes de reemplazar archivos.

## 2. Configurar Google Cloud (sin necesidad de comprar servicios para un prototipo dentro de cuotas gratuitas)

1. Entra a https://console.cloud.google.com/ y selecciona o crea un proyecto propio.
2. Abre **APIs y servicios → Biblioteca** y habilita **Google Sheets API**.
3. Abre **Google Auth Platform** (Consent / Audience) y configura la pantalla de consentimiento: nombre de la aplicación y correo de soporte. Para pruebas personales, utiliza **External → Testing** y añade **tu única cuenta de Gmail** como usuario de prueba.
4. En **Google Auth Platform → Clients**, crea un cliente OAuth de tipo **Web application**.
5. En **Authorized JavaScript origins** añade exactamente el origen de GitHub Pages, **sin ruta ni barra final**:
   `https://juanmx-stack.github.io`
6. Copia el **Client ID**: tendrá un formato parecido a `123456789-abc123.apps.googleusercontent.com`. **Este ID no es una contraseña**; es seguro usarlo en la configuración local. Nunca publiques un `client secret`.
7. La app utiliza el permiso OAuth `https://www.googleapis.com/auth/spreadsheets` (Google puede mostrar una advertencia de aplicación no verificada, pues es un permiso sensible). En modo **Testing** solo los usuarios de prueba habilitados podrán autorizarla. Es posible que Google te pida autorizarla de nuevo periódicamente.

Referencia: https://developers.google.com/workspace/sheets/api/quickstart/js

## 3. Probar antes de hacer públicos los datos

1. Ve a tu repositorio `JuanMx-Stack/gest-entregas-x7y2c1e4-autori` y sube **todos los archivos de esta carpeta** a la raíz, reemplazando la versión anterior. `index.html` debe quedar en la raíz.
2. Abre tu enlace habitual: `https://juanmx-stack.github.io/gest-entregas-x7y2c1e4-autori/`.
3. Verás **Acceso con Google**, no los registros. Pulsa **⚙️ Configurar acceso**.
4. Introduce el **ID de tu hoja de Sheets**, el **Client ID OAuth** y opcionalmente el nombre exacto de la pestaña que contiene las 10 columnas. Si no introduces nombre, se usa la primera pestaña.
5. Si quieres escanear con Gemini, introduce tu clave **solo en la configuración local de tu navegador**. En esta versión se guarda en `sessionStorage`, y se elimina al salir; tendrás que escribirla otra vez en una nueva sesión. Deja el modelo vacío si quieres usar el de `config.json`.
6. Haz clic en **Iniciar sesión con Google**. Selecciona tu cuenta de Gmail propietaria de la hoja y autoriza el acceso.
7. Comprueba que lees los datos. Prueba añadir, editar y borrar un registro **ficticio**. Verifica los cambios también directamente en Google Sheets.
8. Repite desde una pestaña de incógnito o desde otra cuenta: no deben mostrarse datos si la hoja está restringida y la cuenta no está autorizada.

## 4. CERRAR LAS RUTAS ANTIGUAS (obligatorio para la privacidad)

**Aunque veas la pantalla de acceso, los datos NO estarán protegidos si quedan rutas públicas antiguas.** Haz esto después de confirmar que la nueva versión funciona:

- En **Google Drive → Compartir** tu hoja de cálculo, elige **Acceso general: Restringido** y retira otras cuentas que no deban verla.
- En **Apps Script → Implementar → Gestionar implementaciones**, retira/desactiva el despliegue anterior accesible a **Cualquiera / Anyone** o cambia su acceso a **Solo yo (Only myself)** y verifica que la URL pública antigua ya no permite leer ni modificar registros. Ten presente que puede ser necesario archivar o eliminar el despliegue antiguo si la configuración no permite cerrarlo.
- Si creaste otro endpoint o enlace público al Sheet en aplicaciones antiguas, revoca esos permisos también.
- Si antes compartiste una clave API Gemini mediante URLs, considera **rotar esa clave** y restringirla a la API y al origen adecuados.

**El acceso lo controlan finalmente los permisos de Google Sheets**, no un JavaScript oculto. La pantalla de acceso no es un sistema de cuentas propio ni puede impedir que se vea el código público de GitHub Pages. Una persona que tenga permiso para abrir tu hoja podría acceder a los datos por Google Sheets directamente.

## ¿Qué cambia?

| Función | Nueva versión |
|---|---|
| Enlace GitHub Pages | Se mantiene |
| Diseño, OCR Gemini/Tesseract, buscador, filtros, reportes | Se mantienen |
| Google Sheets | Se lee y escribe desde Sheets API con autorización OAuth |
| Apps Script anterior | No se utiliza; deshabilítalo si era público |
| Acceso de terceros | No pueden leer el Sheet sin los permisos adecuados |
| Datos locales | No se guardan paquetes en `localStorage` nuevo; sin conexión no permite cambios |
| Clave Gemini | Se guarda en `sessionStorage` del navegador, no en GitHub |
| Costos | Sin servicio de pago en este prototipo, sujeto a cuotas gratuitas y políticas del proveedor |

### Notas

- La autenticación requiere conexión a Internet y permisos sobre la hoja. Si el token caduca, vuelve a iniciar sesión.
- Este proyecto solo comprueba la hoja, **no verifica una dirección de correo fija en un servidor**. Para que solo tú puedas ver los datos, la hoja debe seguir **Restringida**, sin compartir con terceros, y tu OAuth debe estar en modo Testing con tu cuenta entre los usuarios de prueba.
- Los navegadores donde hayas usado versiones antiguas pueden contener claves o datos en `localStorage`. Esta versión elimina los datos de caché antiguos al abrirla. No publiques ni envíes capturas con nombres o teléfonos reales.
- Se solicita un permiso OAuth amplio de Sheets; es adecuado considerarlo antes de aceptarlo. Google puede requerir verificación si publicas la aplicación a más usuarios.
- GitHub Pages continúa sirviendo archivos estáticos públicos. No coloques datos ni credenciales en el repositorio.
