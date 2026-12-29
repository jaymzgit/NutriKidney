const { withAppBuildGradle } = require("expo/config-plugins");

/**
 * expo-camera bundles Google's barcode scanner, several MB of native code and
 * models. This app only takes photos, and expo-camera checks for the scanner
 * before using it, so it is left out.
 */
module.exports = function withoutBarcodeScanner(config) {
  return withAppBuildGradle(config, (config) => {
    if (!config.modResults.contents.includes("module: 'barcode-scanning'")) {
      config.modResults.contents += `
configurations.configureEach {
    exclude group: 'com.google.mlkit', module: 'barcode-scanning'
}
`;
    }
    return config;
  });
};
