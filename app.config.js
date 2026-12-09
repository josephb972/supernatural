/**
 * Expo config (replaces app.json). Everything is static except one rule: the Android INTERNET
 * permission is blocked in PRODUCTION builds only. Lumen makes no network calls of its own, but the
 * development client and preview builds need INTERNET to reach Metro and the dev tools.
 * EAS sets EAS_BUILD_PROFILE on the build server; locally it is unset, so INTERNET stays allowed.
 */
const INTERNET = 'android.permission.INTERNET';

const baseConfig = {
  name: 'Lumen',
  slug: 'lumen',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'lumen',
  userInterfaceStyle: 'automatic',
  android: {
    adaptiveIcon: {
      backgroundColor: '#1F5F63',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: true,
    allowBackup: false,
    blockedPermissions: [
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.RECORD_AUDIO',
      'android.permission.READ_MEDIA_IMAGES',
      'android.permission.READ_MEDIA_VIDEO',
    ],
    package: 'com.example.lumen',
    versionCode: 1,
  },
  web: {
    output: 'static',
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    'expo-router',
    [
      'expo-sqlite',
      {
        useSQLCipher: true,
      },
    ],
    [
      'expo-notifications',
      {
        color: '#1F5F63',
      },
    ],
    [
      'expo-local-authentication',
      {
        faceIDPermission: 'Lumen uses Face ID to keep your medical passport private.',
      },
    ],
    [
      'expo-calendar',
      {
        calendarPermission:
          'Lumen reads the titles and times of your events to plan your day. It never changes your own events.',
      },
    ],
    [
      'expo-splash-screen',
      {
        backgroundColor: '#F7F2EA',
        image: './assets/images/splash-icon.png',
        imageWidth: 76,
      },
    ],
    'expo-dev-client',
  ],
  experiments: {
    typedRoutes: true,
  },
  ios: {
    bundleIdentifier: 'com.example.lumen',
    buildNumber: '1',
    supportsTablet: false,
  },
  description: 'A calm daily companion for pain, energy and mood. Not a medical device.',
  extra: {
    eas: {
      projectId: 'c8265a60-3dfc-4655-aa03-8b0f90c7e9c4',
    },
  },
};

module.exports = () => {
  const blocked = [...baseConfig.android.blockedPermissions];
  if (process.env.EAS_BUILD_PROFILE === 'production' && !blocked.includes(INTERNET)) {
    blocked.push(INTERNET);
  }
  return { ...baseConfig, android: { ...baseConfig.android, blockedPermissions: blocked } };
};
