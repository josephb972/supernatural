module.exports = {
  preset: 'jest-expo',
  // First render of a large screen under coverage can exceed Jest's 5s default on a slow CI runner.
  testTimeout: 20000,
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  testPathIgnorePatterns: ['/node_modules/', '/dist/'],
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/index.ts',
    '!src/db/expo.ts', // expo-sqlite adapter: thin, exercised on device
    '!src/db/testing/seed.ts',
    '!src/features/plan/testing.ts',
    '!src/lib/calendar/testing.ts',
    '!src/lib/platform/testing.ts',
    '!src/features/reminders/testing.ts',
    '!src/ui/auditTree.ts',
    '!src/lib/files/testing.ts',
  ],
  // Prompt 2.2: 90%+ coverage on the data layer.
  coverageThreshold: {
    './src/db/': { statements: 90, branches: 90, functions: 90, lines: 90 },
  },
};
