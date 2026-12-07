/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useId } from "react";
/** One disc becomes a crescent; the rays retract instead of swapping two icons. */
export function ThemeGlyph({ dark }: { dark: boolean }) {
  const id = `moon-cut-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg
      className={`theme-glyph ${dark ? "is-moon" : "is-sun"}`}
      viewBox="0 0 28 28"
      width="21"
      height="21"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <mask id={id}>
          <rect width="28" height="28" fill="white" />
          <circle className="theme-crater" cx="19" cy="8" r="6" fill="black" />
        </mask>
      </defs>
      <g className="theme-rays" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
        <path d="M14 2v2m0 20v2M2 14h2m20 0h2M5.5 5.5 7 7m14 14 1.5 1.5M5.5 22.5 7 21M21 7l1.5-1.5" />
      </g>
      <circle
        className="theme-disc"
        cx="14"
        cy="14"
        r="6.5"
        fill="currentColor"
        mask={`url(#${id})`}
      />
      <circle className="theme-star star-one" cx="22" cy="6" r="1" fill="currentColor" />
      <path
        className="theme-star star-two"
        d="M6 4v4M4 6h4"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.2"
      />
    </svg>
  );
}
