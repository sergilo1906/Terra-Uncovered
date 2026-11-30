// Les compilacions independents exposen els enllaços propis de l'aplicació.
module.exports = ({ config }) => {
  if (process.env.TERRA_STANDALONE !== '1') return config;
  return {
    ...config,
    extra: { ...config.extra, betaMetrics: process.env.TERRA_BETA === '1' },
    plugins: config.plugins.map((plugin) => plugin === 'expo-dev-client'
      ? ['expo-dev-client', { addGeneratedScheme: false }] : plugin),
    ios: {
      ...config.ios,
      infoPlist: {
        ...config.ios.infoPlist,
        NSAppTransportSecurity: { NSAllowsArbitraryLoads: false },
      },
    },
  };
};
