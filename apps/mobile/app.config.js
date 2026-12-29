import 'dotenv/config';

const IS_DRIVER = process.env.APP_VARIANT === 'driver';

export default {
  expo: {
    name: IS_DRIVER ? "TaxiLibre Driver" : "TaxiLibre",
    slug: IS_DRIVER ? "taxilibre-driver" : "taxilibre-passenger",
    version: "1.0.0",
    orientation: "portrait",
    icon: IS_DRIVER ? "./assets/images/driver-icon.png" : "./assets/images/icon.png",
    userInterfaceStyle: "automatic",
    splash: {
      image: "./assets/images/splash.png",
      resizeMode: "contain",
      backgroundColor: "#ffffff"
    },
    assetBundlePatterns: ["**/*"],
    ios: {
      supportsTablet: true,
      bundleIdentifier: IS_DRIVER ? "com.taxilibre.driver" : "com.taxilibre.passenger",
      buildNumber: "1.0.0",
      infoPlist: {
        NSLocationWhenInUseUsageDescription: "Cette application nécessite l'accès à votre position pour les services de course.",
        NSLocationAlwaysAndWhenInUseUsageDescription: "Cette application nécessite l'accès à votre position pour les services de course.",
        NSCameraUsageDescription: "Accès à la caméra pour les photos de profil et documents.",
        NSPhotoLibraryUsageDescription: "Accès à la galerie pour les photos de profil."
      }
    },
    android: {
      adaptiveIcon: {
        foregroundImage: IS_DRIVER ? "./assets/images/driver-adaptive-icon.png" : "./assets/images/adaptive-icon.png",
        backgroundColor: "#ffffff"
      },
      package: IS_DRIVER ? "com.taxilibre.driver" : "com.taxilibre.passenger",
      versionCode: 1,
      permissions: [
        "ACCESS_FINE_LOCATION",
        "ACCESS_COARSE_LOCATION",
        "CAMERA",
        "READ_EXTERNAL_STORAGE",
        "WRITE_EXTERNAL_STORAGE"
      ]
    },
    web: {
      favicon: "./assets/images/favicon.png",
      bundler: "metro"
    },
    plugins: [
      ["expo-camera", { "cameraPermission": "Allow $(PRODUCT_NAME) to access your camera" }],
      ["expo-location", { "locationAlwaysAndWhenInUsePermission": "Allow $(PRODUCT_NAME) to use your location." }],
      ["expo-notifications", {
        "icon": "./assets/images/notification-icon.png",
        "color": "#000000",
        "sounds": ["./assets/sounds/notification.wav"]
      }],
      ["@react-native-firebase/app"],
      ["@react-native-firebase/messaging"],
      ["@stripe/stripe-react-native"]
    ],
    extra: {
      eas: {
        projectId: "taxilibre-mobile"
      },
      variant: process.env.APP_VARIANT || 'passenger'
    },
    runtimeVersion: {
      policy: "sdkVersion"
    },
    updates: {
      url: "https://u.expo.dev/taxilibre-mobile"
    }
  }
};
