# Have a Bite Mobile 4.0

Actualización de la base fuente v3. No sustituir los directorios nativos de tu repositorio: este ZIP no contiene los directorios `android/`, `ios/`, el `package-lock.json` ni los workflows originales de GitHub. Se han consultado la configuración, `bridge.js`, `SceneDelegate.swift`, `AppDelegate.swift`, el manifiesto Android y los metadatos de los recursos de iOS de la rama master, pero no se ha podido clonar la rama ni recuperar sus imágenes binarias. Los cinco servidores de la base v3 permanecen sin cambios.

## Actualizar el repositorio existente

1. Haz una copia o crea una rama Git nueva. Copia `src/`, `scripts/`, `test/`, `link-site/`, `package.json` y `capacitor.config.json` desde el ZIP. Conserva tus directorios nativos, recursos de firma y workflows. Si habías personalizado otros archivos fuente, compara el diff antes de reemplazarlos.
2. Ejecuta `npm install` (actualiza el lockfile), `npm test`.
3. Ejecuta `npm run android:sync` y, en Mac, `npm run ios:sync`. Los scripts aplican la configuración de enlaces y generan los recursos Android utilizando el icono y splash de iOS de tu repositorio si están presentes. Si no existen, generan una alternativa basada en el triángulo verde. Conserva ambos directorios nativos en la misma copia del proyecto para poder reutilizar las imágenes. El icono animado también reutiliza la imagen de iOS si está disponible al compilar.
4. Abre Android Studio o Xcode con `npm run android:open` / `npm run ios:open`. Comprueba cambios de los recursos nativos antes de hacer commit. En una instalación sin proyectos nativos, usa primero `npm run android:init` / `npm run ios:init`.

## Arranque y navegación

La pantalla de lanzamiento nativa tiene auto-ocultación de seguridad (1,2 s); el plugin Splash Screen la retira cuando aparece la vista de marca animada. Esta vista dura aproximadamente 850 ms y solo se muestra al iniciar una nueva sesión de WebView, no al navegar entre juegos. Respeta la preferencia de movimiento reducido. El arranque del sistema es estático por diseño, especialmente en iOS. Android 12+ muestra el icono central conforme a su API de splash. En iOS conserva tu LaunchScreen.storyboard original.

El gesto desde el borde izquierdo desplaza la vista siguiendo el dedo, se cancela si es vertical o insuficiente y ejecuta la lógica de retroceso existente si se completa. La salida confirmada anima la transición al lobby. No es el gesto de un UINavigationController nativo; el sistema Android puede interceptar el borde para su propio gesto de atrás. Se conservan las confirmaciones de salida y la navegación del teclado. Los cambios táctiles no alteran las reglas de los juegos.

## Activar App Links y Universal Links

Se utiliza un único dominio: `https://have-a-bite.onrender.com`. Las invitaciones nuevas serán `https://have-a-bite.onrender.com/invite.html?game=hdp&room=ABC234`. Si no se abre la aplicación, la página redirige al servidor web del juego correspondiente. Las invitaciones originales permanecen activas por defecto para no romper el uso actual mientras configuras la asociación. El parser acepta ambos formatos; los enlaces originales de los dominios de juegos no están registrados como App Links del sistema.

- Android: obtén las huellas SHA-256 de los certificados de firma (en Android Studio, Gradle `signingReport`; para Google Play usa el certificado de firma de aplicaciones, no solo el certificado de subida).
- iOS: necesitas el Team ID de Apple Developer y la capacidad Associated Domains. Comprueba en Xcode, Signing & Capabilities, que figure `applinks:have-a-bite.onrender.com`, que el perfil de aprovisionamiento incluya el entitlement y que el identificador de aplicación coincida con `com.haveabite.games`. El script añade el entitlement a configuraciones que tengan ese bundle ID; si usas una configuración distinta, configúrala manualmente.
- Ejecuta el generador con tus datos reales. Ejemplo PowerShell (sustituye los valores):

```powershell
$env:APPLE_TEAM_ID='TU_TEAM_ID'
$env:ANDROID_SHA256='TU_HUELLA_SHA256'
npm run links:prepare
```

En macOS/Linux: `APPLE_TEAM_ID=... ANDROID_SHA256=... npm run links:prepare`. Puedes introducir varias huellas separadas por comas. No incluyas certificados privados ni contraseñas.

- Copia **el contenido** de `link-site/` a la raíz del sitio estático del lobby, sin reemplazar el index, CSS ni configuración original. Incluye la carpeta oculta `.well-known`. Publica los dos archivos de asociación con HTTP 200, HTTPS, sin redirecciones y Content-Type `application/json`, especialmente `apple-app-site-association` (sin extensión). Configura el encabezado en Render si es necesario. Evita rewrites que devuelvan index.html para estos archivos.
- Comprueba que `/invite.html?game=hdp&room=ABC234` abre la versión web, y verifica las dos URL `/.well-known/assetlinks.json` y `/.well-known/apple-app-site-association`.
- Cambia `window.HAB_NATIVE_INVITES = true` en `src/config.js`, sincroniza y recompila las apps. No hace falta modificar ni redesplegar los cinco servidores de juego; solo el sitio estático del lobby.
- Prueba en un dispositivo real con una instalación firmada. Android: `adb shell pm verify-app-links --re-verify com.haveabite.games` y `adb shell pm get-app-links com.haveabite.games`. iOS: abre el enlace desde Mensajes o Notas; abrirlo desde la barra de Safari no siempre inicia la app. La verificación del sistema depende de la firma, el hosting y la caché de asociaciones de Apple/Android.

Si llega una invitación mientras estás en otra partida, se pide confirmación antes de navegar. Al abandonar una sesión por invitación, la desconexión se procesa según las reglas de reconexión del servidor original; no se promete una salida inmediata. Las conexiones de juego siguen usando Socket.IO sobre WSS.

## Verificación

Las pruebas unitarias, sintaxis JS y comparación de servidores se realizan sobre la base v3 disponible. La compilación de Capacitor, los recursos de firma, las asociaciones públicas, las animaciones reales de WebView y las partidas multijugador entre dispositivos requieren validación en los SDK y dispositivos reales. No se ha modificado GitHub directamente.
