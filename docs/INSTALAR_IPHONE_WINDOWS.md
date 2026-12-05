# Instalar Terra Uncovered en iPhone desde Windows

La vía recomendada para el primer iPhone es **EAS Build con el perfil `ios-device` y distribución Ad Hoc**. El perfil hereda la configuración de `preview`. Puedes iniciar el proceso desde Windows. El código nativo se compila en un servidor macOS de EAS. Xcode y el simulador oficial de Apple requieren macOS. [Proceso iOS de EAS Build](https://docs.expo.dev/build-reference/ios-builds/) · [Xcode](https://developer.apple.com/xcode/)

## Opciones y costes comprobados el 5 de diciembre de 2026

| Vía | Requisitos e instalación | Vigencia y coste |
| --- | --- | --- |
| **EAS `ios-device` · Ad Hoc** | Windows, cuenta Expo, equipo activo de Apple Developer, certificado Apple Distribution y perfil con los UDID de los iPhone de prueba. El servidor usa macOS y el teléfono instala mediante el enlace autorizado. Apple permite hasta 100 dispositivos de cada familia por año de cuota del equipo. | Comprueba la fecha de caducidad del perfil generado y del certificado. Apple anuncia 99 USD al año, o el precio local indicado al inscribirse. El plan gratis de Expo ofrece hasta 15 compilaciones iOS en su cuota mensual, en cola de baja prioridad. [Distribución interna de Expo](https://docs.expo.dev/build/internal-distribution/) · [Inscripción de Apple](https://developer.apple.com/help/account/membership/program-enrollment/) · [Cuota de dispositivos](https://developer.apple.com/help/account/devices/devices-overview/) · [Planes de Expo](https://expo.dev/pricing) |
| **TestFlight, más adelante** | Equipo de pago y acceso a App Store Connect. EAS `production` genera la compilación de distribución. Los participantes instalan desde TestFlight. Apple puede pedir revisión de la beta externa. Cada usuario recibe una invitación o un enlace autorizado. | Cada compilación puede probarse hasta 90 días. No exige registrar UDID. Conserva la membresía activa y crea una compilación nueva antes de que caduque la anterior. [TestFlight](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/) |
| **Xcode local con Personal Team** | Mac compatible, cuenta Apple gratuita y dispositivo vinculado. Se compila y firma desde Xcode para la prueba personal. Las capacidades y los dispositivos están limitados. | El perfil personal caduca a los siete días y exige recompilar e instalar de nuevo. [Opciones de cuenta Apple](https://developer.apple.com/help/account/basics/about-your-developer-account/) |
| **Xcode local con equipo de pago** | Mac compatible, Xcode, la cuenta del equipo y el método de firma elegido. Puede compilar Ad Hoc para los dispositivos registrados. | La membresía y la caducidad del perfil se rigen por las reglas de Apple. [Distribución para dispositivos registrados](https://developer.apple.com/documentation/xcode/distributing-your-app-to-registered-devices) |
| **Perfil `ios-simulator`** | EAS puede compilarlo en macOS. El producto se abre en un simulador iOS ejecutado en un Mac. | Puede consumir una compilación de la cuota EAS. Sirve para pruebas de interfaz y compatibilidad del simulador. [Compilaciones para el simulador](https://docs.expo.dev/build-reference/simulators/) |

El precio regional exacto aparece antes de aceptar la inscripción de Apple. La firma empresarial está reservada a los usos autorizados por Apple en organizaciones. Para este proyecto, las vías oficiales relevantes son Ad Hoc para los primeros iPhone y TestFlight si más adelante se autoriza una beta. [Programas y modalidades Apple](https://developer.apple.com/help/account/basics/about-your-developer-account/)

## 1. Preparar el proyecto local

La beta **1.1.1**, build iOS **5**, conserva `app.terrauncovered.mobile`. El código coincide con el de la auditoría de fase 33. Se comprobó el SHA-256 del bundle Hermes y se reutilizaron las 301 pruebas Jest, TypeScript, ESLint y Expo Doctor 20/20. La auditoría recoge las comprobaciones de MapLibre, SQLite, ubicación en segundo plano y restauración en Android. Expo SDK 58 admite iOS 16.4 o posterior y requiere Xcode 26.4 o posterior. [Informe de fase 33](FASE_33_AUDITORIA_INTEGRAL.md) · [Compatibilidad Expo](https://docs.expo.dev/versions/v58.0.0/)

Abre PowerShell desde Terra Uncovered y carga las herramientas del proyecto.

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy RemoteSigned
. .\scripts\windows-env.ps1
node scripts/check-release.cjs
```

Si cambia el código, ejecuta `.\scripts\check-project.ps1`. Repite `.\scripts\prepare-ios.ps1 -Beta -Output dist/ios-1.1.1-beta` cuando el bundle local ya no corresponda al código o a la configuración que vas a validar.

## 2. Iniciar sesión y vincular el proyecto

1. Inicia sesión con tu cuenta de Expo en el navegador oficial.

   ```powershell
   npx.cmd --yes eas-cli@latest login
   npx.cmd --yes eas-cli@latest whoami
   ```

2. Busca `terra-uncovered` en la cuenta u organización autorizada. Enlaza un proyecto existente con `npx.cmd --yes eas-cli@latest project:init --id ID_DEL_PROYECTO`. Si confirmas que aún no existe, usa `project:init --account NOMBRE_DE_TU_CUENTA` y revisa el nombre y el titular antes de crearlo. Si EAS pide editar la configuración dinámica, guarda el ID real en `expo.extra.eas.projectId` en `app.json`. Comprueba la vinculación con `npx.cmd --yes eas-cli@latest project:info`. [Proyectos EAS](https://docs.expo.dev/eas/cli/#eas-projectinit)

3. Comprueba el archivo de subida antes de consumir una compilación.

   ```powershell
   npx.cmd --yes eas-cli@latest build:inspect --platform ios --stage archive --profile ios-device --output dist/QA-Fase34/eas-ios-inspect
   ```

   Comprueba código, plugins, recursos, manifiestos, `package.json`, `package-lock.json` y las seis bases de `assets/geography` y `assets/landmarks`. EAS instalará las dependencias declaradas. [Inspección y exclusiones](https://docs.expo.dev/build-reference/easignore/)

## 3. Registrar el iPhone, compilar e instalar

1. Confirma la membresía activa de Apple Developer Program y qué equipo controla el Bundle ID. Comprueba en Expo la cuota gratuita restante de iOS de esa cuenta. Usa un certificado Apple Distribution del equipo y un perfil Ad Hoc válido que incluya el iPhone. Introduce las credenciales y los códigos solo en los servicios oficiales. [Membresía Apple](https://developer.apple.com/help/account/membership/program-enrollment/) · [Firma Ad Hoc](https://developer.apple.com/help/account/provisioning-profiles/create-an-ad-hoc-provisioning-profile) · [Cuota EAS](https://docs.expo.dev/billing/plans/)

2. Si el iPhone aún no está registrado, ejecuta `device:create` y elige **Website**. En cuanto EAS muestre el enlace, ábrelo en Safari **en el iPhone que vas a instalar** y completa el registro desde el navegador y Ajustes. Vuelve a PowerShell y comprueba el dispositivo en el equipo correcto.

   ```powershell
   npx.cmd --yes eas-cli@latest device:create
   npx.cmd --yes eas-cli@latest device:list --apple-team-id ID_DEL_EQUIPO_APPLE
   ```

3. Revisa el historial de compilaciones iOS del proyecto. Usa el build 5 si sigue siendo la primera compilación iOS. Si ese número ya se usó, incrementa `ios.buildNumber` a partir del último binario firmado. Con las cuentas, el iPhone, la firma y la cuota confirmados, inicia una compilación para distribución interna.

   ```powershell
   npx.cmd --yes eas-cli@latest build --platform ios --profile ios-device
   ```

   Selecciona el equipo, el identificador y el dispositivo verificados. Puedes restringir el acceso al enlace desde **Unauthenticated access to internal builds** en los ajustes del proyecto. [Credenciales EAS](https://docs.expo.dev/app-signing/app-credentials/) · [Enlaces de distribución interna](https://docs.expo.dev/build/internal-distribution/)

4. Cuando la compilación termine, abre su enlace de instalación en Safari en el iPhone registrado y pulsa **Install**. Abre Terra Uncovered desde su icono. Si aparece el aviso de **Modo de desarrollador**, ve a **Ajustes → Privacidad y seguridad → Modo de desarrollador**, actívalo, reinicia y confirma al desbloquear. La app incorpora el JavaScript y los recursos para iniciar con el PC apagado. [Modo de desarrollador en iOS](https://docs.expo.dev/guides/ios-developer-mode/)

## 4. Transferir desde Android

En Android, exporta un `.terra` en **Ajustes → Copias de seguridad** y conserva la clave aparte. Lleva el archivo a **Archivos** del iPhone por el medio que elijas. En Terra Uncovered, abre **Importar progreso**, introduce la clave y comprueba el resumen antes de confirmar el reemplazo. Restaura los mapas guardados por separado si los necesitas. Activa después la captura desde la app y concede los permisos en el nuevo dispositivo. [Formato de copia y protección del GPS](FASE_18_OFFLINE_Y_PERSISTENCIA.md)

## Qué representa cada archivo

| Resultado | Qué permite hacer |
| --- | --- |
| Bundle Hermes | Comprobar que se genera el código y que Metro empaqueta sus recursos. |
| Compilación nativa de simulador | Ejecutar una app para iOS Simulator en macOS y observar sus pantallas. |
| IPA firmado | Instalar por la vía de distribución y en los dispositivos que autoricen la firma y su perfil. |
| Instalación real verificada | Confirmar arranque, ubicación, mapa, SQLite, transferencia y permisos en un iPhone concreto. |

El IPA firmado y las pruebas en iPhone requieren la cuenta y el dispositivo autorizados. El perfil `ios-device` habilita el diagnóstico voluntario de la beta. El perfil `production` lo desactiva y queda reservado para cuando se autorice el trabajo con TestFlight o App Store Connect. [Perfiles de EAS](https://docs.expo.dev/eas/json/)

## Fase 34 · Primera instalación personal

`.easignore` excluye del archivo de subida las 518 bases de distribución de `catalogs/` y los metadatos de `.git`. La prueba local usó la copia y la compresión de EAS CLI 28.1.1. El archivo comprimido pasó de **155,8 a 61,5 MB** al excluir la copia de `.git`. Coincidieron por SHA-256 los 309 archivos de código, configuración y recursos examinados, incluidas las seis bases incorporadas y sus manifiestos. Los catálogos de distribución siguen disponibles desde su revisión publicada. [Medición inicial](../dist/QA-Fase34/remoto.json) · [Medición optimizada](../dist/QA-Fase34/optimizado.json)

La configuración local de `ios-device` confirmó distribución interna para iPhone, `TERRA_STANDALONE=1`, `TERRA_BETA=1`, permisos de ubicación y el modo de fondo `location`. El icono y el recurso de splash están en el archivo. EAS respondió `Not logged in`, y la configuración local carece de `extra.eas.projectId`. El comando `build:inspect` solicitó acceso antes de preparar su salida oficial. El proceso continúa en el paso 2, con el acceso a la cuenta Expo autorizada. [Configuración local comprobada](../dist/QA-Fase34/ios-preflight.json)

Esta beta usa `ios-device` y actualizaciones OTA deshabilitadas. Para actualizar, conserva el equipo Apple y `app.terrauncovered.mobile`, incrementa `ios.buildNumber` a partir del último binario firmado y guarda antes una copia `.terra` fuera del iPhone con la clave por separado.

En la primera apertura, comprueba el arranque en modo avión con el PC apagado. Después prueba una ruta real con ubicación precisa y pantalla bloqueada y confirma el progreso al reabrir. Guarda una copia externa recuperable y utiliza una instalación de prueba con datos sintéticos para ensayar el reemplazo mediante restauración. [Protocolo de la beta personal](BETA_PRIVADA.md)
