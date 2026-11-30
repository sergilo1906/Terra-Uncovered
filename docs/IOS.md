# Terra Uncovered en iPhone

Consulta la guía de la fase 19 para usar los perfiles y las versiones de compilación actuales. [Instalar en iPhone desde Windows](INSTALAR_IPHONE_WINDOWS.md)

Terra Uncovered es una app nativa de React Native con Expo SDK 58 y Hermes. Android e iOS comparten el mapa MapLibre, el motor H3, la niebla, la base SQLite y las pantallas. La compilación iOS de distribución interna incluye el código y los recursos de la app. Se abre de forma independiente tras instalarla.

## Instalarla desde Windows con EAS

1. Instala Node.js conforme a `package.json`, abre la carpeta del proyecto en Visual Studio Code y ejecuta `npm ci`.
2. Inicia sesión en tu cuenta de Expo en la terminal con `npx eas-cli@latest login`. La primera vez, vincula el proyecto a tu cuenta con `npx eas-cli@latest init`. EAS añade el identificador real del proyecto a la configuración. [Configuración de EAS Build](https://docs.expo.dev/build/setup/)
3. Entra en una cuenta de Apple que pertenezca a un equipo con Apple Developer Program activo. Acepta los acuerdos de Apple y completa la verificación en dos pasos desde tu dispositivo de confianza. El equipo debe poder registrar el identificador `app.terrauncovered.mobile`. Si ya está registrado por otra organización, el titular debe autorizar su uso o habrá que asignar un identificador iOS que controle tu equipo. [Apple Developer Program](https://developer.apple.com/programs/enroll/)
4. Registra el iPhone con `npx eas-cli@latest device:create`. Abre en Safari el enlace de registro que te da EAS y completa el registro del dispositivo. El perfil ad hoc incluirá su UDID. Añadir un iPhone después requiere una compilación o una nueva firma que incluya ese UDID. [Distribución interna de EAS](https://docs.expo.dev/build/internal-distribution/)
5. Ejecuta `npx eas-cli@latest build --platform ios --profile preview`. Cuando EAS pida el equipo, el certificado de distribución y el perfil ad hoc, selecciona el equipo correcto y decide si EAS gestionará las credenciales. Los perfiles de firma se vinculan a tu equipo. Introduce la contraseña y los códigos solo en los diálogos oficiales. La compilación se hace en un equipo macOS de EAS.
6. Abre el enlace privado de la compilación en el iPhone registrado e instala la app. Conserva el enlace para tus dispositivos de prueba y revisa la visibilidad de las compilaciones en Expo. Este perfil incorpora el bundle de producción. Si iOS muestra un requisito de Modo de desarrollador para esa instalación, sigue el aviso del sistema. [Instalar una compilación interna](https://docs.expo.dev/build/internal-distribution/)

Los comandos se ejecutan desde Windows. Para compilar o ejecutar el simulador localmente hace falta macOS con Xcode. [EAS Build para iOS](https://docs.expo.dev/build/setup/)

| Perfil | Uso |
| --- | --- |
| `development` | Cliente de desarrollo nativo, con Metro para editar y depurar. |
| `preview` | APK de Android o app iOS independiente de distribución interna. |
| `ios-device` | Alias del perfil interno para iPhone. |
| `ios-simulator` | Binario para el simulador de Xcode. |
| `production` | AAB para Google Play o compilación firmada para App Store Connect. |
| `android-apk` | APK distribuible internamente. |

También puedes generar el APK local para Android desde Windows. El APK de pruebas lleva el certificado Android Debug de este entorno y mantiene el identificador `app.terrauncovered.mobile`. Android permite actualizar la instalación cuando ambas compilaciones comparten certificado. Si vas a cambiar de certificado, por ejemplo al pasar a una clave de EAS, guarda primero una copia desde la app. [Comando local y arquitecturas](GUIA.md)

## TestFlight y futura publicación

- Crea en App Store Connect el registro de la app con el mismo identificador, selecciona el equipo y completa los acuerdos pendientes. Incrementa `ios.buildNumber` para cada nueva compilación que envíes.
- Compila con `npx eas-cli@latest build --platform ios --profile production`. Cuando decidas enviar esa compilación a App Store Connect, usa `npx eas-cli@latest submit --platform ios --profile production`. Si eliges credenciales por API, tu equipo debe generar y custodiar la clave de App Store Connect y facilitar su Key ID e Issuer ID al asistente de EAS. Puedes usar el flujo interactivo que EAS ofrezca para tu equipo. [Envío iOS con EAS](https://docs.expo.dev/submit/ios/)
- Tras el procesamiento en App Store Connect, añade tu Apple ID a un grupo interno de TestFlight e instala desde TestFlight. Para probadores externos puede ser necesaria la revisión beta de Apple. Más adelante, revisa las declaraciones de privacidad de la app y de los proveedores de cartografía, prepara la ficha y las capturas, y presenta la versión a revisión para publicarla. [TestFlight](https://developer.apple.com/testflight/)

## Trasladar el progreso de Android a iPhone

1. En Android, abre **Ajustes → Copias de seguridad → Exportar copia cifrada**. Guarda la clave de recuperación y elige dónde guardar el archivo `.terra`.
2. Pasa el archivo al iPhone mediante un método que controles y déjalo accesible desde Archivos. Conserva la clave por separado.
3. En el iPhone, abre **Ajustes → Copias de seguridad → Importar progreso**. Selecciona el archivo en Archivos e introduce la clave. La app verifica la autenticidad, el esquema de SQLite, las referencias, la geometría y los totales antes de mostrar el resumen.
4. Confirma **Reemplazar progreso**. La app conserva una copia de recuperación del estado anterior durante el reemplazo. La copia conserva territorio, fechas, visitas, expediciones, fotos, estadísticas, logros, marcadores y preferencias. La ubicación queda pausada. Si quieres conservar por separado el progreso que ya tenías en el iPhone, expórtalo antes de importar.

El mismo procedimiento permite ir de iPhone a Android. También puedes importar exportaciones SQLite compatibles de v6 a v13. Si tu instalación usa un esquema anterior, actualízala con su certificado original y vuelve a exportar. Archivos puede mostrar los proveedores que hayas habilitado. Los mapas y catálogos descargados se instalan por separado. Las copias programadas se crean localmente cuando se abre la app. [Pruebas de la fase 18](FASE_18_OFFLINE_Y_PERSISTENCIA.md) · [Expo DocumentPicker SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/document-picker/) · [Expo SQLite SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/)

## Ubicación, interfaz y privacidad

- La app solicita la ubicación durante el uso al centrar el mapa o iniciar una expedición. Si iOS concede ubicación aproximada, los descubrimientos esperan a que actives **Ubicación exacta** en Ajustes. El permiso **Siempre** se pide al elegir registrar en segundo plano. Tras conceder **Permitir una vez**, puede ser necesario terminar ese flujo desde Ajustes de iOS.
- Equilibrado y Ahorro usan el gestor de ubicación nativo con `UIBackgroundModes=location`. iOS muestra su indicador de ubicación. Android muestra la notificación del servicio de ubicación en primer plano. Los avisos de la app y la respuesta háptica usan las interfaces nativas y las preferencias del dispositivo.
- La barra de estado, los márgenes de cámara, la navegación, los modales y el panel inferior usan las áreas seguras. Los formularios y el editor de marcadores ajustan el desplazamiento al teclado en iOS. El icono iOS conserva el diseño y se empaqueta como PNG opaco de 1.024 × 1.024.
- El manifiesto iOS declara los motivos para preferencias y metadatos de archivos en el contenedor de la app. Las rutas se guardan localmente. Los servidores cartográficos pueden recibir peticiones de las imágenes y teselas que ves. [Expo Location SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/location/) · [Manifiestos de privacidad en Expo](https://docs.expo.dev/guides/apple-privacy/)

## Verificación por plataforma

Antes de introducir las copias cifradas, se importó desde el selector nativo Android una base v6 con 1.000 celdas, 2.457.031,64 m², una expedición y 240 puntos. La aplicación migró la copia a v7 y pudo volver a exportarla con los mismos recuentos y superficie. Otra copia conservó un marcador, notas, una fila de fotografía, un logro y la preferencia de vibración. Las pruebas de la versión actual se detallan en la auditoría. [Seguridad, privacidad y estabilidad](SEGURIDAD-Y-PRIVACIDAD.md)

Expo generó la configuración iOS, incluidas las cadenas de permisos en español e inglés, y exportó el bundle Hermes de iOS. El binario firmado, la instalación y el arranque en iPhone quedan pendientes. Windows carece de Xcode y en este entorno no hay un simulador, un iPhone conectado ni firma de un equipo Apple.

## Pruebas pendientes en iPhone

Prueba una compilación con firma real en un iPhone pequeño y otro con Dynamic Island. Comprueba barra de estado, indicador de inicio, teclado, gestos, rotación, tipografía, papel y nitidez del mapa. Repite con texto ampliado, reducción de movimiento y GPS exacto y aproximado.

Registra una expedición física con pantalla bloqueada, modo de bajo consumo, cambio de app, pérdida de GPS y recuperación. Revoca **Siempre** mientras hay una expedición abierta y comprueba los mensajes al volver. Fuerza el cierre y comprueba que el registro se reanuda únicamente cuando iOS vuelve a entregar posiciones. Importa una copia de Android y compara celdas, superficie, expediciones, historial, fotos y preferencias antes y después. Prueba también guardar una copia en Archivos, adjuntar una foto y exportar un recorrido desde iOS.
