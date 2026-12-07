/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useEffect, useState } from "react";
import { Minus, Square, Copy, X } from "lucide-react";
import { LogoMark } from "@/components/site/LogoMark";
declare global {
  interface Window {
    vellumWindow?: {
      minimize: () => Promise<void>;
      maximize: () => Promise<void>;
      close: () => Promise<void>;
      isMaximized: () => Promise<boolean>;
      onState: (fn: (maximized: boolean) => void) => () => void;
    };
    vellumFlush?: () => Promise<void>;
  }
}
export function DesktopTitleBar() {
  const api = typeof window !== "undefined" ? window.vellumWindow : undefined;
  const [maximized, setMaximized] = useState(false);
  useEffect(() => {
    if (!api) return;
    document.documentElement.dataset["desktop"] = "true";
    void api.isMaximized().then(setMaximized);
    const remove = api.onState(setMaximized);
    return () => {
      remove();
      delete document.documentElement.dataset["desktop"];
    };
  }, [api]);
  if (!api) return null;
  return (
    <header className="desktop-titlebar" onDoubleClick={() => void api.maximize()}>
      <div className="desktop-titlebar-brand">
        <LogoMark />
        vellum.<span>A little room for your ideas</span>
      </div>
      <div className="desktop-window-controls" onDoubleClick={(e) => e.stopPropagation()}>
        <button aria-label="Minimize window" onClick={() => void api.minimize()}>
          <Minus size={15} />
        </button>
        <button
          aria-label={maximized ? "Restore window" : "Maximize window"}
          onClick={() => void api.maximize()}
        >
          {maximized ? <Copy size={13} /> : <Square size={13} />}
        </button>
        <button aria-label="Close window" onClick={() => void api.close()}>
          <X size={17} />
        </button>
      </div>
    </header>
  );
}
