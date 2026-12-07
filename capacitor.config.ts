/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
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
