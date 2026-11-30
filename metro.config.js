// Prepara el paquet JavaScript amb la versió d'H3 que funciona amb Hermes.
const { getDefaultConfig } = require('expo/metro-config');
const path = require('node:path');

const config = getDefaultConfig(__dirname);
const developmentFolder = path.join(__dirname, 'src', 'development') + path.sep;
const standalone = process.env.TERRA_STANDALONE === '1';
if (!config.resolver.assetExts.includes('db')) config.resolver.assetExts.push('db');
const resolveRequest = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  // La versió per a navegador és JavaScript pur i no importa mòduls interns de Node.js.
  const request = moduleName === 'h3-js' ? 'h3-js/dist/browser/h3-js.js' : moduleName;
  const resolution = (resolveRequest ?? context.resolveRequest)(context, request, platform);
  // Les rutes protegides d'Expo Router poden referenciar mòduls de proves fins i tot fora de __DEV__.
  if (standalone && resolution.type === 'sourceFile' && resolution.filePath.startsWith(developmentFolder)) {
    return { type: 'empty' };
  }
  return resolution;
};

module.exports = config;
