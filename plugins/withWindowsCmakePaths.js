// Aplica rutes curtes a CMake quan es genera el projecte natiu Android a Windows.
const { withSettingsGradle } = require('expo/config-plugins');

const windowsCmakePaths = `
// Escurça les rutes dels objectes de CMake perquè Ninja les pugui obrir a Windows.
if (System.getProperty("os.name").startsWith("Windows")) {
  gradle.beforeProject { subproject ->
    ["com.android.application", "com.android.library"].each { pluginId ->
      subproject.pluginManager.withPlugin(pluginId) {
        def android = subproject.extensions.getByName("android")
        android.defaultConfig.externalNativeBuild.cmake.arguments("-DCMAKE_OBJECT_PATH_MAX=240")
        if (pluginId == "com.android.application") {
          def key = Integer.toHexString(subproject.rootProject.projectDir.absolutePath.hashCode())
          android.externalNativeBuild.cmake.buildStagingDirectory = new File(System.getProperty("user.home"), ".terra-cxx/" + key)
        }
      }
    }
  }
}
`;

module.exports = (config) => withSettingsGradle(config, (config) => {
  if (!config.modResults.contents.includes('-DCMAKE_OBJECT_PATH_MAX=240')) {
    config.modResults.contents += windowsCmakePaths;
  }
  return config;
});
