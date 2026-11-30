// Reserva la clau de prova per a l'APK local. EAS gestiona la signatura de distribució.
const { withAppBuildGradle } = require('expo/config-plugins');

module.exports = (config) => withAppBuildGradle(config, (mod) => {
  const file = mod.modResults;
  if (file.contents.includes('TERRA_ANDROID_TEST_SIGNING')) return mod;
  const defaultRelease = /(\brelease\s*\{\s*(?:\/\/[^\n]*\s+)*)signingConfig signingConfigs\.debug/;
  if (!defaultRelease.test(file.contents)) {
    if (file.contents.includes('signingConfig signingConfigs.release')) return mod;
    throw new Error("No s'ha trobat la signatura de la plantilla Android.");
  }
  file.contents = file.contents.replace(defaultRelease, '$1if (System.getenv("TERRA_ANDROID_TEST_SIGNING") == "1") signingConfig signingConfigs.debug');
  return mod;
});
