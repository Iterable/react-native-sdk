module.exports = {
  preset: '@react-native/jest-preset',
  testMatch: ['<rootDir>/src/**/*.(test|spec).[jt]s?(x)'],
  transformIgnorePatterns: [
    'node_modules/(?!(react-native|@react-native|@react-navigation|react-native-screens|react-native-safe-area-context|react-native-gesture-handler|react-native-webview)/)',
  ],
  moduleNameMapper: {
    '^react$': '<rootDir>/../node_modules/react',
    '^react-test-renderer$': '<rootDir>/../node_modules/react-test-renderer',
  },
};
