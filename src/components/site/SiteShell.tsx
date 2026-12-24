/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { SoundToggle } from "./SoundToggle";
import { useLiquidTheme } from "./useLiquidTheme";
import { ThemeGlyph } from "./ThemeGlyph";
import { LogoMark } from "./LogoMark";
import { useMotion } from "./useMotion";
import { AmbientField } from "./AmbientField";
import { createContext, useEffect, useState, type ReactNode } from "react";
import { ArrowUpRight, ArrowDownToLine, Menu, X, Monitor, MoveUpRight } from "lucide-react";
export const SiteThemeContext = createContext<"light" | "dark">("light");
export function Brand() {
  return (
    <a className="site-brand" href="/" aria-label="Vellum home">
      <LogoMark />
      <span>
        vellum<span className="brand-dot">.</span>
      </span>
    </a>
  );
}
export function SiteShell({ children }: { children: ReactNode }) {
  const { theme, toggle, switching } = useLiquidTheme();
  const [menu, setMenu] = useState(false);
  const [progress, setProgress] = useState(0);
  const [active, setActive] = useState("");
  useMotion();
  useEffect(() => {
    const scroll = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      setProgress(max > 0 ? scrollY / max : 0);
      const ids = ["ai", "explore", "playground", "details", "download"];
      setActive(
        ids
          .filter(
            (id) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < 200,
          )
          .at(-1) ?? "",
      );
    };
    scroll();
    addEventListener("scroll", scroll, { passive: true });
    return () => removeEventListener("scroll", scroll);
  }, []);
  useEffect(() => {
    // Only our named playground frame is restricted. External preview/hosting frames
    // must still be able to render the actual product website.
    if (window.name === "vellum-guided-demo") window.location.replace("/demo");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const tilt = (e: PointerEvent) => {
      if (reduced.matches || e.pointerType !== "mouse") return;
      const el = (e.target as Element).closest<HTMLElement>(
        ".site-features article,.download-card,.hero-art",
      );
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
      el.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
    };
    document.addEventListener("pointermove", tilt, { passive: true });
    return () => document.removeEventListener("pointermove", tilt);
  }, []);
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  return (
    <SiteThemeContext.Provider value={theme}>
      <div className="vellum-site">
        <AmbientField />
        <div
          className="reading-progress"
          style={{ transform: `scaleX(${progress})` }}
          aria-hidden="true"
        />
        <a className="site-skip" href="#main-content">
          Skip to content
        </a>
        <header className="site-header">
          <Brand />
          <nav aria-label="Main navigation" className={menu ? "is-open" : ""}>
            <a
              href="/#ai"
              aria-current={active === "ai" ? "location" : undefined}
              onClick={() => setMenu(false)}
            >
              AI
            </a>
            <a
              href="/#explore"
              aria-current={active === "explore" ? "location" : undefined}
              onClick={() => setMenu(false)}
            >
              Explore
            </a>
            <a
              href="/#playground"
              aria-current={active === "playground" ? "location" : undefined}
              onClick={() => setMenu(false)}
            >
              Playground
            </a>
            <a
              href="/#details"
              aria-current={active === "details" ? "location" : undefined}
              onClick={() => setMenu(false)}
            >
              The details
            </a>
            <a href="/roadmap" aria-current={location.pathname === "/roadmap" ? "page" : undefined}>
              Roadmap
            </a>
          </nav>
          <div className="site-nav-actions">
            <SoundToggle />
            <button
              className="site-theme"
              aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
              onClick={toggle}
              disabled={switching}
              aria-busy={switching}
              title={theme === "light" ? "Pour into night" : "Pour into daylight"}
            >
              <ThemeGlyph dark={theme === "dark"} />
            </button>
            <a className="site-nav-download" href="/#download">
              Get Vellum <ArrowUpRight size={15} />
            </a>
            <button
              className="site-mobile-menu"
              aria-expanded={menu}
              aria-label="Toggle navigation"
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </header>
        {children}
        <footer className="site-footer">
          <div>
            <Brand />
            <p>
              A little room for big ideas.
              <br />
              Built by Kunal Cherala.
            </p>
          </div>
          <div className="site-footer-links">
            <a href="/#playground">
              Try the demo <MoveUpRight size={12} />
            </a>
            <a href="/roadmap">Roadmap</a>
            <a href="/#download">
              Downloads <ArrowDownToLine size={12} />
            </a>
            <a href="https://github.com/Kunal-Ch21/Vellum" target="_blank" rel="noreferrer">
              Source origin <ArrowUpRight size={12} />
            </a>
            <a href="https://kccubes.vercel.app/" target="_blank" rel="noreferrer">
              KCCubes <ArrowUpRight size={12} />
            </a>
          </div>
          <small>
            Made for your next idea. <span>© {new Date().getFullYear()} Vellum</span>
          </small>
        </footer>
        {progress > 0.13 && (
          <button
            className="back-to-top"
            onClick={() =>
              window.scrollTo({
                top: 0,
                behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
                  ? "instant"
                  : "smooth",
              })
            }
            aria-label="Back to top"
          >
            ↑<span>BACK TO TOP</span>
          </button>
        )}
      </div>
    </SiteThemeContext.Provider>
  );
}
export { Monitor };
