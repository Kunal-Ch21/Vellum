import type { CapacitorConfig } from "@capacitor/cli";
const config: CapacitorConfig = {
  appId: "com.kcstudio.vellum",
  appName: "Vellum",
  webDir: "native-web",
  server: { androidScheme: "https" },
  android: { backgroundColor: "#f4f7fa", allowMixedContent: false },
  plugins: { SplashScreen: { launchAutoHide: true } },
};
export default config;
