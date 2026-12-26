const fs = require('node:fs');

module.exports = ({ config }) => {
  const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID || config.extra?.eas?.projectId;
  const googleFile = process.env.GOOGLE_SERVICES_JSON || (fs.existsSync('./google-services.json') ? './google-services.json' : null);
  return {
    ...config,
    extra: { ...config.extra, ...(projectId ? { eas: { ...config.extra?.eas, projectId } } : {}) },
    android: {
      ...config.android,
      ...(process.env.MOTOKA_ANDROID_PACKAGE ? { package: process.env.MOTOKA_ANDROID_PACKAGE } : {}),
      ...(googleFile ? { googleServicesFile: googleFile } : {}),
    },
    ios: {
      ...config.ios,
      ...(process.env.MOTOKA_IOS_BUNDLE_ID ? { bundleIdentifier: process.env.MOTOKA_IOS_BUNDLE_ID } : {}),
    },
  };
};
