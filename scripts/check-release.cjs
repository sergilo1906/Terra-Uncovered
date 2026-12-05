// Valida la configuració de compilació sense generar paquets ni iniciar EAS.
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

function validateRelease(app, pkg, lock, eas) {
  const errors = [];
  const expo = app.expo ?? {};
  const check = (condition, message) => { if (!condition) errors.push(message); };
  check(/^\d+\.\d+\.\d+$/.test(expo.version ?? ''), 'La versión debe tener formato mayor.menor.parche.');
  check(expo.version === pkg.version && expo.version === lock.version && expo.version === lock.packages?.['']?.version,
    'Las versiones de app.json, package.json y package-lock.json deben coincidir.');
  check(expo.android?.package === 'app.terrauncovered.mobile' && expo.ios?.bundleIdentifier === 'app.terrauncovered.mobile',
    'No cambies los identificadores nativos de las instalaciones existentes.');
  check(Number.isSafeInteger(expo.android?.versionCode) && expo.android.versionCode > 0, 'versionCode Android inválido.');
  check(typeof expo.ios?.buildNumber === 'string' && /^[1-9]\d*$/.test(expo.ios.buildNumber), 'buildNumber iOS inválido.');
  check(eas.cli?.appVersionSource === 'local', 'Los perfiles deben respetar las versiones locales.');
  const profiles = eas.build ?? {};
  // Resolem els perfils heretats sense perdre els valors de l'entorn o de cada plataforma.
  function resolve(name, visited = []) {
    if (visited.includes(name) || !profiles[name]) throw Error(`Perfil EAS inválido: ${name}`);
    const own = profiles[name];
    const parent = own.extends ? resolve(own.extends, [...visited, name]) : {};
    return { ...parent, ...own, env: { ...parent.env, ...own.env },
      android: { ...parent.android, ...own.android }, ios: { ...parent.ios, ...own.ios } };
  }
  try {
    const development = resolve('development');
    check(development.developmentClient === true && development.distribution === 'internal' &&
      development.env.TERRA_STANDALONE !== '1' && development.env.TERRA_BETA !== '1',
    'Desarrollo debe usar el cliente de desarrollo sin indicadores de distribución.');
  } catch (error) { errors.push(error.message); }
  for (const [name, distribution, beta] of [
    ['preview','internal','1'], ['android-apk','internal','1'], ['ios-device','internal','1'],
    ['ios-simulator','internal','1'], ['production','store','0'],
  ]) {
    try {
      const profile = resolve(name);
      check(profile.distribution === distribution && !profile.developmentClient &&
        profile.env.TERRA_STANDALONE === '1' && profile.env.TERRA_BETA === beta,
        `Configuración de distribución o beta incorrecta en ${name}.`);
      // Als perfils remots la signatura ha de venir de les credencials d'EAS.
      check(profile.env.TERRA_ANDROID_TEST_SIGNING === '0' && !profile.autoIncrement &&
        !profile.android.autoIncrement && !profile.ios.autoIncrement,
      `La signatura o el versionat local són incorrectes a ${name}.`);
      if (name === 'preview' || name === 'android-apk') check(profile.android.buildType === 'apk', `${name} debe producir APK.`);
      if (name === 'production') check(profile.android.buildType === 'app-bundle', 'Producción debe producir AAB.');
      check(Boolean(profile.ios.simulator) === (name === 'ios-simulator'), `Destino iOS incorrecto en ${name}.`);
    } catch (error) { errors.push(error.message); }
  }
  return errors;
}

if (require.main === module) {
  try {
    const read = (file) => JSON.parse(readFileSync(join(__dirname, '..', file), 'utf8'));
    const errors = validateRelease(read('app.json'), read('package.json'), read('package-lock.json'), read('eas.json'));
    if (errors.length) throw Error(errors.join('\n'));
    console.log('Configuración de versiones y perfiles de distribución correcta.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
module.exports = { validateRelease };
