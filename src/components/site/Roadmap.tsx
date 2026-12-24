import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { SiteShell } from "./SiteShell";
import { RELEASES, VERSION, type Release } from "@/lib/version";
import "./roadmap.css";

/** The releases as chapters of a notebook, first one first. */
const CHAPTERS = [...RELEASES].reverse();
const day = (date: string) =>
  new Date(date + "T00:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

export function Roadmap() {
  return (
    <SiteShell>
      <Notebook />
    </SiteShell>
  );
}

function Cover({ release, chapter }: { release: Release; chapter: number }) {
  return (
    <div className="nbk-page nbk-cover" data-ink={chapter % 5}>
      <span className="nbk-chapter">
        Chapter {chapter + 1} of {CHAPTERS.length}
      </span>
      <strong>{release.version}</strong>
      <h2>{release.title}</h2>
      <p>{release.summary}</p>
      <span className="nbk-stamp">
        {release.version === VERSION ? "you are here" : release.kind}
      </span>
      <time dateTime={release.date}>{day(release.date)}</time>
    </div>
  );
}

function Changes({ release }: { release: Release }) {
  return (
    <div className="nbk-page nbk-changes">
      <h3>What changed</h3>
      <ul>
        {release.changes.map(([type, text]) => (
          <li key={text}>
            <mark data-type={type}>{type}</mark> {text}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Notebook() {
  const [page, setPage] = useState({ at: CHAPTERS.length - 1, from: null as number | null });
  const { at, from } = page;
  const swipe = useRef<number | null>(null);
  const go = useCallback(
    (to: number) =>
      setPage((p) => {
        if (to === p.at || to < 0 || to >= CHAPTERS.length) return p;
        const still =
          typeof matchMedia === "function" &&
          matchMedia("(prefers-reduced-motion: reduce)").matches;
        return { at: to, from: still ? null : p.at };
      }),
    [],
  );
  useEffect(() => {
    document.title = "Vellum — Roadmap";
  }, []);
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") go(at - 1);
      if (e.key === "ArrowRight") go(at + 1);
    };
    addEventListener("keydown", keys);
    return () => removeEventListener("keydown", keys);
  }, [at, go]);
  // A turn that never reports its end (hidden tab) still settles.
  useEffect(() => {
    if (from === null) return;
    const timer = setTimeout(() => setPage((p) => ({ ...p, from: null })), 1100);
    return () => clearTimeout(timer);
  }, [at, from]);

  const forward = from !== null && at > from;
  const back = from !== null && at < from;
  const left = forward ? from : at;
  const right = back ? from : at;
  return (
    <main id="main-content" className="nbk">
      <header>
        <p className="site-eyebrow">ROADMAP</p>
        <h1>
          The story, <em>page by page.</em>
        </h1>
        <p>Turn the pages with the arrows, your keyboard or a swipe.</p>
      </header>
      <nav className="nbk-tabs" aria-label="Versions">
        {CHAPTERS.map((r, i) => (
          <button
            key={r.version}
            type="button"
            data-ink={i % 5}
            aria-current={i === at ? "page" : undefined}
            onClick={() => go(i)}
          >
            v{r.version}
          </button>
        ))}
      </nav>
      <div
        className="nbk-book"
        onPointerDown={(e) => (swipe.current = e.clientX)}
        onPointerUp={(e) => {
          const dx = swipe.current === null ? 0 : e.clientX - swipe.current;
          swipe.current = null;
          if (Math.abs(dx) > 50) go(at + (dx < 0 ? 1 : -1));
        }}
      >
        <div className="nbk-spread" key={`spread-${at}`}>
          <Cover release={CHAPTERS[left]!} chapter={left} />
          <Changes release={CHAPTERS[right]!} />
        </div>
        {from !== null && (
          <div
            key={`leaf-${from}-${at}`}
            className="nbk-leaf"
            data-turn={forward ? "forward" : "back"}
            aria-hidden="true"
            onAnimationEnd={() => setPage((p) => ({ ...p, from: null }))}
          >
            <div>
              {forward ? (
                <Changes release={CHAPTERS[from]!} />
              ) : (
                <Cover release={CHAPTERS[from]!} chapter={from} />
              )}
            </div>
            <div>
              {forward ? (
                <Cover release={CHAPTERS[at]!} chapter={at} />
              ) : (
                <Changes release={CHAPTERS[at]!} />
              )}
            </div>
          </div>
        )}
      </div>
      <div className="nbk-turn">
        <button type="button" onClick={() => go(at - 1)} disabled={at === 0}>
          <ArrowLeft size={18} /> Earlier
        </button>
        <span aria-live="polite">v{CHAPTERS[at]!.version}</span>
        <button type="button" onClick={() => go(at + 1)} disabled={at === CHAPTERS.length - 1}>
          Newer <ArrowRight size={18} />
        </button>
      </div>
    </main>
  );
}
