// Deixa marge a la brúixola monocroma perquè el llançador Android no en talli les puntes.
const fs = require('node:fs/promises');
const path = require('node:path');
const { withFinalizedMod } = require('expo/config-plugins');

module.exports = (config) => withFinalizedMod(config, ['android', async (mod) => {
  const resources = path.join(mod.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res');
  const drawable = path.join(resources, 'drawable');
  const original = '<monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>';
  const padded = '<monochrome android:drawable="@drawable/atlas_launcher_monochrome"/>';
  await fs.mkdir(drawable, { recursive: true });
  await fs.writeFile(path.join(drawable, 'atlas_launcher_monochrome.xml'),
    '<inset xmlns:android="http://schemas.android.com/apk/res/android"\n' +
    '    android:drawable="@mipmap/ic_launcher_monochrome" android:inset="20%" />\n');

  for (const name of ['ic_launcher.xml', 'ic_launcher_round.xml']) {
    const file = path.join(resources, 'mipmap-anydpi-v26', name);
    const xml = await fs.readFile(file, 'utf8');
    if (xml.includes(padded)) continue;
    if (!xml.includes(original)) throw new Error("No s'ha trobat la capa monocroma de l'atles.");
    await fs.writeFile(file, xml.replace(original, padded));
  }
  return mod;
}]);
