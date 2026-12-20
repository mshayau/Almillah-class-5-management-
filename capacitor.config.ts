import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ng.edu.almillah.class5',
  appName: 'Almillah Class 5 Management',
  webDir: 'dist',
  server: {
    // Serve bundled web assets over https://localhost inside Android WebView
    // while apiClient.ts sends /api/* requests to the hosted backend via VITE_API_BASE_URL.
    androidScheme: 'https',
    cleartext: false
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#FFFFFF'
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1800,
      launchAutoHide: true,
      backgroundColor: '#FFFFFF',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_INSIDE',
      showSpinner: false
    }
  }
};

export default config;
