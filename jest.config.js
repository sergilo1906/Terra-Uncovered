// Configura Jest perquè les proves facin servir la mateixa versió d'H3 que el mòbil.
module.exports = {
  preset: 'jest-expo',
  testMatch: ['<rootDir>/tests/**/*.test.ts'],
  moduleNameMapper: { '^h3-js$': '<rootDir>/node_modules/h3-js/dist/browser/h3-js.js' },
};
