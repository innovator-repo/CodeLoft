const { jestConfig } = require('@salesforce/sfdx-lwc-jest/config');
module.exports = {
  ...jestConfig,
  roots: ['<rootDir>/force-app'],
  moduleNameMapper: {
    ...jestConfig.moduleNameMapper,
    // CSS-only shared module has no JS for the jest resolver
    '^c/codeloftTokens$': '<rootDir>/jest-stubs/empty.js'
  },
  modulePathIgnorePatterns: ['<rootDir>/.localdevserver']
};
