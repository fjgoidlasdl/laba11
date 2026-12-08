export default {
  testEnvironment: 'node',
  transform: {},
  testTimeout: 60000,
  collectCoverageFrom: ['src/**/*.js', '!src/server.js'],
  coverageThreshold: { global: { lines: 80 } },
  coverageReporters: ['text', 'lcov']
};
