/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useId } from "react";
/** Three folded leaves form a V: a notebook opening into a connected canvas. */
export function LogoMark({ className = "" }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      className={`vellum-mark ${className}`}
      viewBox="0 0 64 64"
      width="36"
      height="36"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={`${id}-bg`}
          x1="6"
          y1="4"
          x2="60"
          y2="64"
          gradientUnits="userSpaceOnUse"
        >
          <stop className="logo-theme-start" stopColor="#248974" />
          <stop className="logo-theme-end" offset="1" stopColor="#103f3b" />
        </linearGradient>
        <linearGradient
          id={`${id}-leaf`}
          x1="33"
          y1="14"
          x2="44"
          y2="48"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#e3f4db" />
          <stop offset="1" stopColor="#86c7ad" />
        </linearGradient>
      </defs>
      <g className="mark-body">
        <rect x="1" y="1" width="62" height="62" rx="18" fill={`url(#${id}-bg)`} />
        <rect x="2" y="2" width="60" height="60" rx="17" stroke="white" strokeOpacity=".18" />
        <path className="mark-leaf back" d="m12 18 12-4 14 31-10 5Z" fill="#75b49f" />
        <path className="mark-leaf left" d="m14 17 12 2 12 27-10 4Z" fill="#fbfff1" />
        <path
          className="mark-leaf right"
          d="m32 48-7-15 12-18 15-2-15 34Z"
          fill={`url(#${id}-leaf)`}
        />
        <path className="mark-fold-edge" d="m32 48 5-1 15-34-11 8Z" fill="#b9e5cc" />
        <path
          className="mark-thread"
          d="M17 54h24"
          stroke="#dca274"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle className="mark-seed" cx="48" cy="46" r="3" fill="#efb17d" />
        <path
          className="mark-glint"
          d="M12 9 7 34m9-26-5 25"
          stroke="white"
          strokeWidth="2"
          strokeLinecap="round"
          opacity=".22"
        />
      </g>
    </svg>
  );
}
