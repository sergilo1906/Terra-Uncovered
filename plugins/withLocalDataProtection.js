// Exclou les dades GPS de les còpies automàtiques del sistema i restringeix el transport.
const fs = require('node:fs/promises');
const path = require('node:path');
const { AndroidConfig, withAndroidManifest, withAppDelegate, withDangerousMod } = require('expo/config-plugins');

const localFiles = `    // Terra Uncovered: SQLite privat, disponible després del primer desbloqueig.
    do {
      let manager = FileManager.default
      var directory = try manager.url(for: .documentDirectory, in: .userDomainMask,
        appropriateFor: nil, create: true).appendingPathComponent("SQLite", isDirectory: true)
      try manager.createDirectory(at: directory, withIntermediateDirectories: true)
      var values = URLResourceValues()
      values.isExcludedFromBackup = true
      try directory.setResourceValues(values)
      let protection: [FileAttributeKey: Any] = [.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication]
      try manager.setAttributes(protection, ofItemAtPath: directory.path)
      for file in try manager.contentsOfDirectory(at: directory, includingPropertiesForKeys: nil)
        where file.lastPathComponent.hasPrefix("terra-uncovered") {
        try manager.setAttributes(protection, ofItemAtPath: file.path)
      }
    } catch {
      // Si el sistema no pot aplicar la protecció, conservem els fitxers originals.
    }
`;

function protectSQLiteOnIOS(source) {
  if (source.includes('Terra Uncovered: SQLite privat')) return source;
  const anchor = '    let delegate =';
  if (!source.includes(anchor)) throw new Error("No s'ha trobat el punt d'inici del delegat iOS.");
  return 'import Foundation\n' + source.replace(anchor, localFiles + '\n' + anchor);
}

module.exports = (config) => {
  config = withAppDelegate(config, (mod) => {
    if (mod.modResults.language !== 'swift') throw new Error('Cal el delegat Swift de la plantilla Expo.');
    mod.modResults.contents = protectSQLiteOnIOS(mod.modResults.contents);
    return mod;
  });
  config = withAndroidManifest(config, (mod) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    application.$['android:usesCleartextTraffic'] = 'false';
    application.$['android:dataExtractionRules'] = '@xml/terra_data_extraction';
    return mod;
  });
  return withDangerousMod(config, ['android', async (mod) => {
    const target = path.join(mod.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res', 'xml');
    // Alguns fabricants permeten transferir dades entre dispositius tot i allowBackup=false.
    const exclusions = ['root', 'file', 'database', 'sharedpref', 'external', 'device_root', 'device_file',
      'device_database', 'device_sharedpref'].map((domain) => `    <exclude domain="${domain}" path="." />`).join('\n');
    await fs.mkdir(target, { recursive: true });
    await fs.writeFile(path.join(target, 'terra_data_extraction.xml'), `<data-extraction-rules>
  <cloud-backup>
${exclusions}
  </cloud-backup>
  <device-transfer>
${exclusions}
  </device-transfer>
</data-extraction-rules>
`);
    return mod;
  }]);
};

module.exports.protectSQLiteOnIOS = protectSQLiteOnIOS;
