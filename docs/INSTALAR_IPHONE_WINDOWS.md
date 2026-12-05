# Instalar Terra Uncovered en iPhone desde Windows

La vía recomendada para el primer iPhone es **EAS Build con el perfil `preview` y distribución Ad Hoc**. Puedes iniciar el proceso desde Windows. El código nativo se compila en un servidor macOS de EAS. Xcode y el simulador oficial de Apple requieren macOS. [Proceso iOS de EAS Build](https://docs.expo.dev/build-reference/ios-builds/) · [Xcode](https://developer.apple.com/xcode/)

## Opciones y costes comprobados el 30 de noviembre de 2026

| Vía | Requisitos e instalación | Vigencia y coste |
| --- | --- | --- |
| **EAS `preview` · Ad Hoc** | Windows, cuenta Expo, equipo activo de Apple Developer, certificado Apple Distribution y perfil con los UDID de los iPhone de prueba. El servidor usa macOS y el teléfono instala mediante el enlace autorizado. Apple permite hasta 100 dispositivos de cada familia por año de cuota del equipo. | Comprueba la fecha de caducidad del perfil generado y del certificado. Apple anuncia 99 USD al año, o el precio local indicado al inscribirse. El plan gratis de Expo ofrece hasta 15 compilaciones iOS en su cuota mensual, en cola de baja prioridad. [Distribución interna de Expo](https://docs.expo.dev/build/internal-distribution/) · [Inscripción de Apple](https://developer.apple.com/help/account/membership/program-enrollment/) · [Cuota de dispositivos](https://developer.apple.com/help/account/devices/devices-overview/) · [Planes de Expo](https://expo.dev/pricing) |
| **TestFlight, más adelante** | Equipo de pago y acceso a App Store Connect. EAS `production` genera la compilación de distribución. Los participantes instalan desde TestFlight. Apple puede pedir revisión de la beta externa. Cada usuario recibe una invitación o un enlace autorizado. | Cada compilación puede probarse hasta 90 días. No exige registrar UDID. Conserva la membresía activa y crea una compilación nueva antes de que caduque la anterior. [TestFlight](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/) |
| **Xcode local con Personal Team** | Mac compatible, cuenta Apple gratuita y dispositivo vinculado. Se compila y firma desde Xcode para la prueba personal. Las capacidades y los dispositivos están limitados. | El perfil personal caduca a los siete días y exige recompilar e instalar de nuevo. [Opciones de cuenta Apple](https://developer.apple.com/help/account/basics/about-your-developer-account/) |
| **Xcode local con equipo de pago** | Mac compatible, Xcode, la cuenta del equipo y el método de firma elegido. Puede compilar Ad Hoc para los dispositivos registrados. | La membresía y la caducidad del perfil se rigen por las reglas de Apple. [Distribución para dispositivos registrados](https://developer.apple.com/documentation/xcode/distributing-your-app-to-registered-devices) |
| **Perfil `ios-simulator`** | EAS puede compilarlo en macOS. El producto se abre en un simulador iOS ejecutado en un Mac. | Puede consumir una compilación de la cuota EAS. Sirve para pruebas de interfaz y compatibilidad del simulador. [Compilaciones para el simulador](https://docs.expo.dev/build-reference/simulators/) |

El precio regional exacto aparece antes de aceptar la inscripción de Apple. La firma empresarial está reservada a los usos autorizados por Apple en organizaciones. Para este proyecto, las vías oficiales relevantes son Ad Hoc para los primeros iPhone y TestFlight si más adelante se autoriza una beta. [Programas y modalidades Apple](https://developer.apple.com/help/account/basics/about-your-developer-account/)

## 1. Preparar el proyecto local

En PowerShell desde la carpeta de Terra Uncovered, con las dependencias instaladas, ejecuta esta comprobación y exportación local.

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy RemoteSigned
.\scripts\prepare-ios.ps1 -Beta -Output dist/ios-fase21
```

Produce el bundle Hermes de la beta para iOS en `dist/ios-fase21`. En la comprobación local se verificaron el identificador `app.terrauncovered.mobile`, la versión 1.0.2, el número de compilación 3, el modo de ubicación y el indicador que habilita el diagnóstico voluntario. [Informe de fase 21](FASE_21_VALIDACION_COMERCIAL.md#comprobaciones-técnicas)

## 2. Autorizar las cuentas y registrar el iPhone

1. Inicia sesión en una cuenta Expo que controle el proyecto y utiliza tu equipo activo de Apple Developer. Si todavía falta la membresía, Apple solicita confirmación de condiciones y precio en su sitio oficial. Introduce credenciales y códigos de verificación solo en los servicios oficiales. [Apple Developer Program](https://developer.apple.com/programs/) · [Preparar EAS](https://docs.expo.dev/build/setup/)
2. En PowerShell, inicia sesión y vincula el proyecto si todavía carece de proyecto EAS. Si ya existe, selecciona el proyecto de tu cuenta y conserva su vínculo.

   ```powershell
   npx.cmd --yes eas-cli@27.11.0 login
   npx.cmd --yes eas-cli@27.11.0 project:init
   npx.cmd --yes eas-cli@27.11.0 device:create
   ```

3. El **UDID** identifica un dispositivo concreto a efectos de aprovisionamiento. Abre el enlace de registro de EAS en Safari del iPhone que vas a probar. Sigue el asistente del navegador y del sistema. Si iOS solicita instalar un perfil temporal para identificar el dispositivo, comprueba que corresponda a tu flujo de Expo. Comprueba en `eas device:list` que está registrado bajo el equipo correcto. Trata el identificador como información del dispositivo. [Registro Ad Hoc en EAS](https://docs.expo.dev/build/internal-distribution/)

## 3. Compilar e instalar

Dentro del plan y de la cuota que hayas autorizado, inicia la compilación `preview`.

```powershell
npx.cmd --yes eas-cli@27.11.0 build --platform ios --profile preview
```

Selecciona el equipo Apple, el identificador existente y el dispositivo autorizado. Usa el certificado válido de tu equipo y el perfil de aprovisionamiento que incluya ese iPhone. EAS puede administrar estas credenciales si autorizas el proceso. Mantén las claves privadas y certificados fuera del repositorio. En los ajustes del proyecto Expo, deshabilita **Unauthenticated access to internal builds** si quieres que solo puedan abrir los enlaces las cuentas autorizadas. [Credenciales EAS](https://docs.expo.dev/app-signing/app-credentials/) · [Acceso a enlaces de distribución interna](https://docs.expo.dev/build/internal-distribution/)

Al terminar, abre el enlace desde Safari del iPhone registrado y pulsa **Install**. Atiende cualquier aviso de iOS, incluido **Modo de desarrollador** si el sistema lo solicita. Abre Terra Uncovered desde su icono. El perfil incorpora el JavaScript y los recursos. Comprueba el arranque con el ordenador apagado y con la app en modo avión. [Modo de desarrollador en Apple](https://developer.apple.com/documentation/xcode/enabling-developer-mode-on-a-device)

Si quieres añadir otro iPhone, regístralo, incluye su UDID en un perfil actualizado y crea una nueva compilación o vuelve a firmar con EAS según corresponda. Para actualizar, conserva el equipo y el Bundle ID, incrementa la versión de compilación y usa un perfil válido. Si cambia el equipo o el identificador, prepara antes una copia portable. [Distribución interna y firma posterior](https://docs.expo.dev/build/internal-distribution/)

## 4. Transferir desde Android

En Android, exporta un `.terra` en **Ajustes → Copias de seguridad** y conserva la clave aparte. Lleva el archivo a **Archivos** del iPhone por el medio que elijas. En Terra Uncovered, abre **Importar progreso**, introduce la clave y comprueba el resumen antes de confirmar el reemplazo. Restaura los mapas guardados por separado si los necesitas. Activa después la captura desde la app y concede los permisos en el nuevo dispositivo. [Formato de copia y protección del GPS](FASE_18_OFFLINE_Y_PERSISTENCIA.md)

## Qué representa cada archivo

| Resultado | Qué permite hacer |
| --- | --- |
| Bundle Hermes | Comprobar que se genera el código y que Metro empaqueta sus recursos. |
| Compilación nativa de simulador | Ejecutar una app para iOS Simulator en macOS y observar sus pantallas. |
| IPA firmado | Instalar por la vía de distribución y en los dispositivos que autoricen la firma y su perfil. |
| Instalación real verificada | Confirmar arranque, ubicación, mapa, SQLite, transferencia y permisos en un iPhone concreto. |

El IPA firmado y las pruebas en iPhone requieren la cuenta y el dispositivo autorizados. El perfil `preview` habilita el diagnóstico voluntario de la beta. El perfil `production` lo desactiva y queda reservado para cuando se autorice el trabajo con TestFlight o App Store Connect. [Perfiles de EAS](https://docs.expo.dev/eas/json/)


## Fase 34 — primera instalación personal (5 de diciembre de 2026)

El perfil `ios-device` hereda `preview` y genera una beta independiente, con el diagnóstico voluntario. No utilizar `development` ni `ios-simulator` para la prueba diaria. La configuración actual desactiva actualizaciones OTA: las nuevas versiones necesitan otra compilación firmada. No cambiar el equipo ni el identificador `app.terrauncovered.mobile`; incrementar el buildNumber y conservar una copia `.terra` fuera del teléfono con su clave aparte antes de actualizar.

Se añade `.easignore` a partir de `.gitignore`, excluyendo las copias de distribución de `catalogs/geography/*.db` y `catalogs/landmarks/*.db`, pero conservando `assets/geography/*.db`, `assets/landmarks/*.db` y sus manifiestos. Los paquetes remotos siguen en GitHub. Antes de consumir una compilación, inspeccionar el archivo de subida con `eas build:inspect --platform ios --stage archive --profile ios-device --output dist/eas-ios-inspect`. Confirmar la presencia de los seis paquetes incorporados, los manifiestos, plugins y recursos Metro; las pruebas locales siguen teniendo acceso a `catalogs/`. Si algún cambio local introduce una dependencia de compilación de esos paquetes, corregir las exclusiones antes de subir. No borrar archivos originales.

Secuencia: integrar las fases locales 22–33, ejecutar `node scripts/check-release.cjs` y `scripts/check-project.ps1` si no existe evidencia del mismo código, preparar el bundle con `scripts/prepare-ios.ps1 -Beta`, revisar las cuentas y cuota, vincular el proyecto EAS existente o crear uno bajo la cuenta autorizada, registrar el dispositivo y ejecutar `eas build --platform ios --profile ios-device` de forma interactiva. No introducir credenciales en el chat ni subir secretos. No aceptar costes ni enviar a TestFlight sin autorización.

Una vez instalado, comprobar arranque con PC apagado, GPS preciso y permiso en segundo plano, mapa offline dentro de la cobertura, una ruta real con pantalla bloqueada, persistencia al reabrir y una copia externa recuperable. La restauración destructiva se prueba con datos sintéticos, no con el único historial personal. Documentar incidencias durante el uso real. No se ha compilado ni firmado un IPA en esta revisión; faltan cuenta, registro del iPhone y pruebas locales.
