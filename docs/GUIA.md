# Instalación y manual

## Windows y Visual Studio Code

Instala Node 22.13 o posterior de la rama 22, JDK 17 y Android Studio con Platform Tools, plataforma Android 37 y Build Tools 37. Abre la carpeta del proyecto en Visual Studio Code y usa el terminal PowerShell integrado. El proyecto incluye un cargador para las herramientas portables que se usaron en el equipo de desarrollo.

    Set-ExecutionPolicy -Scope Process RemoteSigned -Force
    . .\scripts\windows-env.ps1
    npm.cmd ci
    npm.cmd run lint
    npm.cmd run typecheck
    npm.cmd test -- --runInBand

Para probar desde VS Code, conecta el Android por USB con depuración habilitada o abre un emulador. Comprueba que aparece en adb devices y ejecuta npm.cmd run android. Para volver a abrir una development build instalada usa npm.cmd start. Expo Go carece del módulo nativo de MapLibre que usa el proyecto.

## APK Android para un teléfono

En el equipo de la auditoría, usa el APK de pruebas en `dist/Terra-Uncovered-Android.apk`. Incluye arm64-v8a y x86_64. Se firma con la clave de depuración del proyecto Android generado y lleva Hermes integrado. Se puede arrancar sin Metro. Si has clonado el código, compílalo siguiendo los pasos de esta sección.

    adb devices -l
    adb install -r .\dist\Terra-Uncovered-Android.apk

Para reproducir la compilación, desde la carpeta raíz y con el entorno de Windows cargado:

    npx.cmd expo prebuild --platform android
    Push-Location android
    .\gradlew.bat :app:assembleRelease --max-workers 2 '-PreactNativeArchitectures=arm64-v8a,x86_64'
    Pop-Location

El APK queda en android/app/build/outputs/apk/release/app-release.apk. Si el teléfono tiene una versión firmada con otra clave, conserva primero una copia de los datos. Android rechazará la actualización con firma distinta.

## iOS mediante EAS

El perfil `preview` genera una compilación interna independiente para instalar en un iPhone registrado. EAS requiere una cuenta Expo vinculada al proyecto y firma de un equipo Apple Developer. La compilación en EAS transfiere el código al servicio de Expo. Para el simulador se puede usar `ios-simulator` o ejecutar `npm run ios` en macOS con Xcode. [Pasos para la firma, instalación privada y TestFlight](IOS.md)

## Primer viaje

1. Abre el atlas desde la bienvenida. Los controles de la derecha permiten ampliar, centrar, volver al norte, abrir marcadores y usar la pantalla completa. También puedes desplazar, pellizcar o girar con dos dedos.
2. Abre **Ajustes → Seguimiento** desde el icono de la cabecera para elegir el modo de GPS. Pulsa **Iniciar expedición** para pedir ubicación precisa. La captura con la pantalla bloqueada también requiere permiso en segundo plano.
3. Toca el resumen de expedición para ampliar el panel. Allí aparecen la precisión del GPS, las estadísticas y el control para pausar o reanudar la captura. Puedes finalizar desde la vista plegada. Cuando el viaje está pausado puedes cambiar el modo de GPS.
4. Abre **Progreso** para consultar superficie, distancia nueva y distancia registrada. Elige un período y toca una columna del gráfico para leer su valor. Desde esa pestaña puedes entrar al diario, a los logros y al mapa histórico. **Pasaporte** reúne las visitas y los desbloqueos. **Explorar** permite buscar lugares, territorios y marcadores.
5. En **Diario**, toca una expedición para abrir su mapa y editar las notas o el título. Para guardar un lugar, mantén pulsado el mapa o usa la bandera para marcar el centro y elige una categoría.
6. En **Ajustes → Copias de seguridad**, exporta el `.terra` y guarda la clave por separado. En Android usa el selector de carpetas. En iOS guarda el archivo desde el panel de compartir. **Importar progreso** valida la copia, muestra el resumen y sustituye los datos del teléfono tras confirmar. **Ajustes → Datos y almacenamiento** permite liberar caché sin borrar el progreso. Desde **Privacidad y datos** puedes borrar las rutas y descubrimientos o todos los datos personales. Las copias que guardaste fuera permanecen disponibles. [Funcionamiento y pruebas](FASE_18_OFFLINE_Y_PERSISTENCIA.md)

## Comprobación final con teléfono

Recorre una ruta a pie y en un vehículo con la pantalla bloqueada y el modo activo correcto. Repite un tramo en modo avión donde el dispositivo pueda obtener señal GPS. Compara la superficie antes y después, reabre la app, exporta una copia y prueba permisos denegados. Comprueba el consumo con una duración controlada y registra modelo, versión, perfil y condiciones. Un emulador permite comprobar el flujo, las métricas CPU y la persistencia en laboratorio. El consumo de batería y la recepción física necesitan hardware.

Si la app deja de recibir señal, el motor guarda un corte. Si el sistema suspende o fuerza el cierre, abre la app para comprobar el viaje y reactivar el servicio. La vista mundial funciona sin Internet. Los detalles cartográficos vuelven al recuperar la red.
