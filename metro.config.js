// Prepara el paquet JavaScript amb la versió d'H3 que funciona amb Hermes.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
if (!config.resolver.assetExts.includes('db')) config.resolver.assetExts.push('db');
const resolveRequest = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  // La versió per a navegador és JavaScript pur i no importa mòduls interns de Node.js.
  const request = moduleName === 'h3-js' ? 'h3-js/dist/browser/h3-js.js' : moduleName;
  return (resolveRequest ?? context.resolveRequest)(context, request, platform);
};

module.exports = config;
