# Instalar Terra Uncovered en Android

La beta 1.0.2 usa `app.terrauncovered.mobile` y el código de versión 3. El APK contiene Hermes, MapLibre, SQLite, el atlas mundial y los catálogos incluidos. Una vez instalado, puedes abrirlo directamente desde el icono. [APK local para la prueba personal](../dist/Terra-Uncovered-Android-1.0.2-beta.apk)

## Preparar y compilar desde Windows

1. Abre la carpeta Terra Uncovered en Visual Studio Code. Instala Git, Node.js 22 en una versión admitida por `package.json`, npm, JDK 17 y Android Studio con las herramientas SDK del proyecto. La compilación de esta fase usó la plataforma SDK 37, Build Tools 37.0.0, NDK 27.1.12297006 y CMake 3.22.1. El wrapper ejecuta Gradle 9.4.1. Configura `JAVA_HOME` y `ANDROID_HOME`. Si ya instalaste el entorno local de Terra Uncovered, los scripts detectan esas herramientas. [VS Code y entorno local](GUIA.md)
2. En el terminal PowerShell de la carpeta del proyecto instala las dependencias fijadas y ejecuta las comprobaciones.

   ```powershell
   Set-ExecutionPolicy -Scope Process -ExecutionPolicy RemoteSigned
   . .\scripts\windows-env.ps1
   npm.cmd ci
   .\scripts\check-project.ps1 -Benchmarks
   ```

3. Compila el APK y comprueba que su certificado coincida con el APK de la fase anterior.

   ```powershell
   .\scripts\build-android.ps1 -Target Apk -Beta -PreviousApk .\dist\Terra-Uncovered-Android-1.0.1.apk
   ```

   El script compila con la clave local de pruebas y genera `dist/Terra-Uncovered-Android-1.0.2-beta.apk`. Si vas a actualizar desde otra versión, indica la ruta de ese APK en `-PreviousApk`. Para una primera instalación sin APK previo puedes omitir ese parámetro. Usa `-Offline` cuando Gradle ya tenga sus dependencias en caché.

4. Si necesitas validar el empaquetado de tienda, usa `-Target Aab` o pide ambos con `-Target Both`. El AAB local de validación carece de firma de distribución. Play exige las credenciales y la configuración de Play App Signing correspondientes a una futura subida. [Formato AAB y bundletool](https://developer.android.com/studio/command-line/bundletool) · [Firma Android](https://developer.android.com/studio/publish/app-signing)

## Instalar en el teléfono

1. Transfiere `Terra-Uncovered-Android-1.0.2-beta.apk` al móvil por USB o mediante tu proveedor de archivos. Puedes comprobar el SHA-256 con `Get-FileHash -Algorithm SHA256 -LiteralPath .\dist\Terra-Uncovered-Android-1.0.2-beta.apk`. El informe de la fase 21 contiene el hash del archivo probado. [Informe](FASE_21_VALIDACION_COMERCIAL.md#comprobaciones-técnicas)
2. Ábrelo con Archivos. Si Android lo pide, autoriza temporalmente la instalación desde esa aplicación. Confirma **Instalar**. Puedes retirar ese permiso del sistema después.
3. Si utilizas ADB y ya autorizaste la depuración USB en tu propio teléfono, puedes instalarlo desde Windows con `adb install -r .\dist\Terra-Uncovered-Android-1.0.2-beta.apk`. Cuando haya varios dispositivos, especifica el serial del que quieres usar con `adb -s`. La depuración USB es opcional para el uso diario.
4. Abre Terra Uncovered desde su icono. Completa o salta la introducción. Abre el atlas en modo avión para comprobar el arranque y la vista mundial. Las calles sin conexión estarán disponibles donde hayas guardado una región.

## Permisos y primera expedición

Activa **Exploración automática** en **Ajustes → Exploración** o inicia una expedición desde el mapa. Android solicita la ubicación durante el uso. Elige **Ubicación precisa** para que se puedan guardar huellas. Si quieres registrar con la pantalla bloqueada o usando otras aplicaciones, sigue el aviso de Terra Uncovered y autoriza **Permitir siempre** cuando Android abra los ajustes de la app. Activa los avisos locales de descubrimientos si quieres recibirlos. El servicio de captura puede mostrar una notificación distinta. [Permisos Android](https://developer.android.com/develop/sensors-and-location/location/permissions) · [Expo Location 58](https://docs.expo.dev/versions/v58.0.0/sdk/location/)

Camina unos minutos al aire libre. Comprueba que aumenten la distancia y el terreno nuevo en **Progreso** y que aparezca la expedición en el **Diario**. Vuelve a abrirla después de bloquear el teléfono. Pausa desde el mapa o desde Ajustes cuando quieras detener la captura. Android puede suspender o detener el proceso. Después de un cierre forzado, vuelve a abrir la app antes de confiar en el seguimiento.

## Actualizar y conservar los datos

1. En **Ajustes → Copias de seguridad**, exporta un archivo `.terra`. Guarda la clave aparte. Conserva ambos fuera del teléfono si vas a cambiar de dispositivo.
2. Instala la actualización sobre Terra Uncovered. Android exige el mismo identificador, un código de versión compatible y la misma firma. La beta local conserva el certificado del APK 1.0.1 de la fase 19.
3. Abre la app y comprueba mapa, diario, pasaporte y preferencias. En un teléfono nuevo, usa **Importar progreso**, escribe la clave y revisa el resumen. El GPS permanece pausado hasta que decidas activarlo. Los mapas regionales y catálogos descargables se pueden recuperar por separado.

Si Android avisa de certificados distintos, conserva la instalación que contiene el progreso. La vía de traslado es exportar primero desde ella y usar una copia verificada. La clave de pruebas pertenece a este entorno. Para una beta distribuida o una publicación futura, conserva una clave privada de distribución separada. [Continuidad del progreso y transferencia](FASE_18_OFFLINE_Y_PERSISTENCIA.md)

## Resultados de esta fase

[Prueba personal de la beta](BETA_PRIVADA.md) · [Firma, pruebas y limitaciones](FASE_21_VALIDACION_COMERCIAL.md#comprobaciones-técnicas) · [Instalación en iPhone desde Windows](INSTALAR_IPHONE_WINDOWS.md)
