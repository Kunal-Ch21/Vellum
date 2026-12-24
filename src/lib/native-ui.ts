/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { isAndroidApp } from "./android-storage";

/** Electron preload, not viewport or user-agent guessing. The website stays unchanged. */
export const isDesktopApp = () => typeof window !== "undefined" && !!window.vellumWindow;
export const hasNativeUI = () => isAndroidApp() || isDesktopApp();
