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

eas.json incluye el perfil interno ios-device, el perfil ios-simulator y una development build. Para compilar en EAS hace falta iniciar sesión, vincular el proyecto a la cuenta de Expo y, para un iPhone, disponer de Apple Developer, firma y un dispositivo registrado. La compilación en EAS transfiere el código al servicio de Expo. [Compilar para un iPhone](https://docs.expo.dev/tutorial/eas/ios-development-build-for-devices/) · [Distribución interna](https://docs.expo.dev/build/internal-distribution/)

    npx.cmd eas-cli login
    npx.cmd eas-cli build:configure
    npx.cmd eas-cli device:create
    npx.cmd eas-cli build --platform ios --profile ios-device

Instala desde el enlace de la compilación interna en el iPhone registrado y habilita el modo de desarrollo si el sistema lo solicita. iOS Simulator requiere macOS para ejecutarse y usa el perfil ios-simulator. También se puede usar npm run ios en macOS con Xcode para una development build local. [Compilar para iOS Simulator](https://docs.expo.dev/build-reference/simulators/)

## Primer viaje

1. Abre el atlas desde la bienvenida. Los controles de la derecha permiten ampliar, centrar, volver al norte, abrir marcadores y usar la pantalla completa. También puedes desplazar, pellizcar o girar con dos dedos.
2. Selecciona el perfil de GPS en Ajustes. Inicia un viaje y concede ubicación precisa. Para el bolsillo o la pantalla bloqueada, concede también permiso permanente y comprueba que el sistema mantiene el servicio.
3. Pausa o termina el viaje desde el mapa. Mientras esté pausado se puede cambiar de perfil en Ajustes.
4. Abre Datos para consultar superficie, distancia, tiempo, países y períodos. Ahí puedes crear objetivos diarios o semanales. En Logros puedes filtrar por categoría y estado.
5. En Diario abre una ruta, consulta su recorrido y edita sus notas o el título. Para guardar un lugar, mantén pulsado el mapa o usa la bandera para marcar el centro y elige una categoría.
6. Exporta una copia desde Ajustes. En Android usa el selector de carpetas. En iOS guarda el archivo desde el panel de compartir. Borrar progreso elimina las rutas y descubrimientos y conserva los marcadores, objetivos y preferencias. Borrar todos los datos personales vuelve a la bienvenida y limpia los registros propios. Las copias que guardaste fuera permanecen disponibles.

## Comprobación final con teléfono

Recorre una ruta a pie y en un vehículo con la pantalla bloqueada y el modo activo correcto. Repite un tramo en modo avión donde el dispositivo pueda obtener señal GPS. Compara la superficie antes y después, reabre la app, exporta una copia y prueba permisos denegados. Comprueba el consumo con una duración controlada y registra modelo, versión, perfil y condiciones. Un emulador permite comprobar el flujo, las métricas CPU y la persistencia en laboratorio. El consumo de batería y la recepción física necesitan hardware.

Si la app deja de recibir señal, el motor guarda un corte. Si el sistema suspende o fuerza el cierre, abre la app para comprobar el viaje y reactivar el servicio. La vista mundial funciona sin Internet. Los detalles cartográficos vuelven al recuperar la red.
