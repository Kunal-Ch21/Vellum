import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowUpRight,
  ArrowDownToLine,
  Menu,
  X,
  Sun,
  Moon,
  Monitor,
  MoveUpRight,
} from "lucide-react";
export function Brand() {
  return (
    <a className="site-brand" href="/" aria-label="Vellum home">
      <img src="/mark.svg" width="34" height="34" alt="" />
      <span>
        vellum<span className="brand-dot">.</span>
      </span>
    </a>
  );
}
export function SiteShell({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState(() => {
      try {
        return localStorage.getItem("vellum-site-theme") || "light";
      } catch {
        return "light";
      }
    }),
    [menu, setMenu] = useState(false);
  useEffect(() => {
    document.documentElement.dataset["siteTheme"] = theme;
    document.documentElement.classList.remove("dark", "midnight", "has-bg-image");
    document.documentElement.style.removeProperty("--app-bg-image");
    try {
      localStorage.setItem("vellum-site-theme", theme);
    } catch {}
    return () => {
      delete document.documentElement.dataset["siteTheme"];
    };
  }, [theme]);
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  return (
    <div className="vellum-site">
      <a className="site-skip" href="#main-content">
        Skip to content
      </a>
      <header className="site-header">
        <Brand />
        <nav aria-label="Main navigation" className={menu ? "is-open" : ""}>
          <a href="/#explore" onClick={() => setMenu(false)}>
            Explore
          </a>
          <a href="/#playground" onClick={() => setMenu(false)}>
            Playground
          </a>
          <a href="/#details" onClick={() => setMenu(false)}>
            The details
          </a>
        </nav>
        <div className="site-nav-actions">
          <button
            className="site-theme"
            aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
            onClick={() => setTheme(theme === "light" ? "dark" : "light")}
          >
            {theme === "light" ? <Sun size={15} /> : <Moon size={15} />}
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
          <a href="/#download">
            Downloads <ArrowDownToLine size={12} />
          </a>
          <a href="https://github.com/Kunal-Ch21/public" target="_blank" rel="noreferrer">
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
    </div>
  );
}
export { Monitor };
