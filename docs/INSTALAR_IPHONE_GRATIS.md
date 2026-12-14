# Instalación personal gratuita en iPhone desde Windows

Ruta experimental para el propietario: GitHub Actions (macOS estándar, repositorio público) + firma personal con Sideloadly. No requiere EAS ni una membresía de pago. No usar para distribuir a terceros.

1. Integrar y subir los cambios locales auditados de las fases anteriores. La compilación utiliza el commit seleccionado de GitHub, no archivos de Windows sin subir.
2. En Actions, abrir **iOS - IPA personal gratuito** y comprobar que la ejecución corresponde al commit validado del [hito](HITO_08_V2.md#compilación-ios). Descargar el artefacto Terra-Uncovered-iOS-unsigned desde esa ejecución. Si se necesita lanzar una versión autorizada, elegir la rama que contiene exactamente su commit y evitar repetir una ejecución idéntica.
3. Extraer Terra-Uncovered.ipa. El ZIP de Actions contiene también SHA256SUMS.txt. El archivo IPA aún no tiene firma válida para instalarse.
4. Instalar Sideloadly desde https://sideloadly.io/ y los componentes de Apple para Windows que recomienda su web. Conectar iPhone por USB, desbloquear y confiar en el ordenador.
5. Cargar el IPA en Sideloadly, elegir el dispositivo, usar una cuenta Apple gratuita propia e iniciar la firma e instalación. No introducir contraseñas ni certificados en GitHub. No activar inyección de código ni modificar permisos o capacidades sin necesidad.
6. Si iOS lo pide, confiar en el perfil de desarrollador y activar Modo de desarrollador en Ajustes > Privacidad y seguridad, reiniciar y confirmar. Abrir la aplicación con el PC apagado. Probar ubicación precisa y captura con pantalla bloqueada.
7. Renovar la firma antes de siete días con la misma cuenta y el mismo identificador efectivo. Antes de actualizar, exportar una copia .terra y guardar su clave por separado. No desinstalar para renovar. Registrar el identificador efectivo si Sideloadly lo modifica.

La compilación Release verifica la plataforma iPhoneOS, ARM64, modo location y bundle JS incorporado. No prueba el GPS ni la compatibilidad de firma: esas verificaciones requieren un iPhone real. Se utiliza un runner estándar y un artefacto de retención corta. Revisar límites de almacenamiento; no aceptar costes ni configurar servicios de pago. Si falla el build, conservar el registro y corregir el error antes de repetir. El IPA del hito 08 está compilado y verificado. La instalación firmada en iPhone sigue pendiente. [Resultado y descarga](HITO_08_V2.md#compilación-ios).

Referencias: https://docs.github.com/en/actions/concepts/billing-and-usage ; https://developer.apple.com/help/account/basics/about-your-developer-account/ ; https://sideloadly.io/faq.html .

## Incidencia de la primera compilación

La ejecución #1 falló antes de Xcode: npm 11.19.1 notificó EUSAGE por dependencias transitivas ausentes del lockfile (glob 7.2.3 y otras cinco). La #2 fue cancelada. El workflow ahora normaliza el lockfile en el entorno temporal con `npm install --package-lock-only --ignore-scripts` antes de `npm ci`, manteniendo la validación TypeScript. No se modifica el lockfile del repositorio ni se garantiza que la siguiente compilación termine. Revisar y consolidar el lockfile local después de una instalación limpia. Se serializan ejecuciones de la misma rama.
