# Have a Bite Mobile 3.0

Cinco juegos integrados localmente en Android e iOS con Capacitor 8: HDP, Virus!, Dobble, The Mind y Alto el Lápiz. Las interfaces, cartas y reglas provienen de los cinco proyectos anteriores. El lobby conserva sus cinco tarjetas y su identidad visual con una presentación móvil más compacta. Los clientes usan Socket.IO sobre WebSocket seguro, no cargan las páginas remotas como interfaz. Se necesita internet para jugar.

## Configuración

Edita `src/config.js` con las URL HTTPS de tus Web Services Render. Las cuatro URL conocidas se conservan; `stop` debe completarse con la URL real de Alto el Lápiz. No añadas `/socket.io` ni `:10000` al final. No necesitas desplegar servidores nuevos si tus servicios actuales ejecutan las versiones compatibles. La aplicación y la web deben conectar a la misma instancia para compartir sala.

Cada servidor incluido conserva su versión web: HDP en `server/`, los otros cuatro en `servers/virus`, `servers/dobble`, `servers/mind`, `servers/stop`. Para desplegar cada uno en Render usa Web Service Node, Root Directory correspondiente, Build Command `npm install`, Start Command `npm start`, Health Check Path `/health`. Todos escuchan en `0.0.0.0` y `process.env.PORT`. HTTPS se termina en Render; Socket.IO usa automáticamente WSS con `transports:['websocket']`. No hace falta otro puerto ni abrir conexiones entrantes en el móvil. Las salas y reglas se mantienen en el servidor; el cliente solo envía acciones y recibe estado.

Los servidores actuales conservan las salas en memoria, por lo que un reinicio o despliegue las elimina. Usa una instancia por juego hasta introducir almacenamiento compartido y gestión de sesiones distribuida. Socket.IO reintenta conexiones; los servidores reservan puestos temporalmente tras una desconexión (60 o 90 segundos según juego). Las sesiones del cliente se almacenan localmente, pero no pueden recuperar salas eliminadas. Las invitaciones comparten la URL pública web con `?room=...`, no localhost. Android App Links e iOS Universal Links todavía no están configurados. El enlace abre la web; dentro de la app se puede entrar con el código.

## Android

Instala Node.js 22+ y Android Studio con SDK y JDK compatibles con Capacitor 8. Consulta https://capacitorjs.com/docs/v8/getting-started/environment-setup.

```bash
npm install
npm test
npm run android:init
npm run android:sync
npm run android:open
```

En Android Studio selecciona un emulador o dispositivo y pulsa Run. Si ya generaste android/, omite android:init. Para actualizar recursos, ejecuta android:sync. Para un APK, utiliza Build > Build Bundle(s) / APK(s). Para distribución firma un AAB. Conserva el appId de la versión anterior si quieres actualizar la misma app.

## iOS

En un Mac con Xcode:

```bash
npm install
npm run ios:init
npm run ios:sync
npm run ios:open
```

Configura Signing & Capabilities. Omite ios:init si ya existe la carpeta iOS.

## Estructura

`src/lobby` mantiene el portal, `src/{hdp,virus,dobble,mind,stop}` contiene las interfaces, `src/bridge.js` concentra la integración con Capacitor, compartir, navegación y conexión. `src/mobile.css` añade ajustes de interacción táctil y áreas seguras. Las categorías de Stop se empaquetan localmente desde su servidor original. `scripts/build.mjs` genera `www/` y minifica los JS; no edites la salida generada. Los servidores son independientes y se conservan para desplegar versiones web compatibles.

## Validación

44 pruebas unitarias superadas (3 de invitaciones, 2 de navegación gestual, 12 HDP, 3 Virus!, 3 Dobble, 11 The Mind, 10 Stop). Se comprobó la sintaxis de los clientes adaptados. No se han instalado dependencias ni compilado APK/iOS en este entorno; faltan pruebas reales de conexión, interfaz y ciclo de vida móvil. No se garantiza compatibilidad con modificaciones de servidores posteriores a los ZIP originales. Antes de publicar comprueba partidas mixtas web/móvil, teclado, reconexión y enlaces, y revisa licencias, privacidad, moderación y clasificación por edad.

## Cambios de interfaz 3.0

Cabeceras compactas persistentes, botón de regreso en los cinco juegos, eliminación de pies de página y bloques promocionales, protección de áreas seguras, controles táctiles y bloqueo del zoom de página. En iOS, el gesto horizontal desde el borde izquierdo es implementado dentro de la aplicación (no es el gesto nativo de UINavigationController); utiliza la misma confirmación de salida que el botón de regreso. En Android se conserva la navegación mediante el botón del sistema. Si hay un campo de texto enfocado, el retroceso lo desenfoca primero. Las reglas, mazos, servidores y protocolos de red no cambian. Las pruebas físicas de gestos, teclado, zoom, áreas seguras y compilación siguen pendientes. No se debe sustituir una URL configurada localmente por el valor vacío de Stop al actualizar.

## Actualización 4.0

Consulta [ACTUALIZACION-V4.md](ACTUALIZACION-V4.md) para conservar tus proyectos nativos, configurar las invitaciones y generar los recursos de Android.
