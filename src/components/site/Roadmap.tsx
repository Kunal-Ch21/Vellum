import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowDownUp, ChevronDown, Layers } from "lucide-react";
import { SiteShell } from "./SiteShell";
import { RELEASES, VERSION } from "@/lib/version";
import "./roadmap.css";

const day = (date: string) =>
  new Date(date + "T00:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export function Roadmap() {
  return (
    <SiteShell>
      <Timeline />
    </SiteShell>
  );
}

function Timeline() {
  const [newestFirst, setNewestFirst] = useState(true);
  const [open, setOpen] = useState<Set<string>>(() => new Set([VERSION]));
  const list = newestFirst ? RELEASES : [...RELEASES].reverse();
  const track = useRef<HTMLOListElement>(null);
  const path = useRef<SVGPathElement>(null);
  const light = useRef<SVGCircleElement>(null);
  const [wave, setWave] = useState({ d: "", width: 0, height: 0, dots: [] as [number, number][] });
  const [current, setCurrent] = useState(VERSION);

  // The line is drawn through a point beside every card, so it follows cards as they open.
  const draw = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const width = el.clientWidth;
    const narrow = width < 700;
    const middle = narrow ? 18 : width / 2;
    const swing = narrow ? 9 : 58;
    const dots = [...el.children].map(
      (item, i) =>
        [middle + (i % 2 ? swing : -swing), (item as HTMLElement).offsetTop + 56] as [
          number,
          number,
        ],
    );
    const points: [number, number][] = [[middle, 0], ...dots, [middle, el.scrollHeight]];
    const d = points.reduce((all, [x, y], i) => {
      if (!i) return `M${x},${y}`;
      const [px, py] = points[i - 1]!;
      const half = (y - py) / 2;
      return `${all} C${px},${py + half} ${x},${y - half} ${x},${y}`;
    }, "");
    setWave({ d, width, height: el.scrollHeight, dots });
  }, []);

  useLayoutEffect(() => {
    draw();
    const el = track.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(draw);
    observer.observe(el);
    [...el.children].forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [draw, newestFirst]);

  // A small light travels along the line, level with the middle of the window.
  useEffect(() => {
    const move = () => {
      const line = path.current;
      const el = track.current;
      if (!line?.getAttribute("d") || !line.getTotalLength || !el || !light.current) return;
      const target = Math.min(
        Math.max(innerHeight / 2 - el.getBoundingClientRect().top, 0),
        el.scrollHeight,
      );
      let low = 0;
      let high = line.getTotalLength();
      for (let i = 0; i < 18; i++) {
        const mid = (low + high) / 2;
        if (line.getPointAtLength(mid).y < target) low = mid;
        else high = mid;
      }
      const point = line.getPointAtLength(low);
      el.parentElement?.style.setProperty("--lit", String(low / (line.getTotalLength() || 1)));
      light.current.setAttribute("cx", String(point.x));
      light.current.setAttribute("cy", String(point.y));
      const halo = light.current.previousElementSibling;
      halo?.setAttribute("cx", String(point.x));
      halo?.setAttribute("cy", String(point.y));
      const items = [...el.children] as HTMLElement[];
      const here = items.filter((item) => item.offsetTop <= target).at(-1) ?? items[0];
      if (here?.dataset["version"]) setCurrent(here.dataset["version"]);
    };
    document.title = "Vellum — Roadmap";
    move();
    addEventListener("scroll", move, { passive: true });
    return () => removeEventListener("scroll", move);
  }, [wave]);

  const toggle = (version: string) =>
    setOpen((before) => {
      const next = new Set(before);
      if (!next.delete(version)) next.add(version);
      return next;
    });
  const allOpen = open.size === RELEASES.length;
  const stats = [
    [RELEASES.length, "releases"],
    [RELEASES.reduce((sum, r) => sum + r.changes.length, 0), "changes"],
    [
      Math.round((Date.parse(RELEASES[0]!.date) - Date.parse(RELEASES.at(-1)!.date)) / 86_400_000),
      "days of building",
    ],
    [3, "places it runs"],
  ];

  return (
    <main id="main-content" className="roadmap">
      <header className="roadmap-hero">
        <span className="site-badge">
          <i />v{VERSION} · current release
        </span>
        <h1>
          Every page,
          <br />
          <em>from the first one</em>
          <br />
          to now.
        </h1>
        <p>
          {RELEASES.length} releases on one thread. <b>Open any card</b> to watch its changes stack
          up, or flip the whole journey.
        </p>
        <code>
          v{RELEASES.at(-1)!.version} ──▶ v{VERSION} · {day(RELEASES[0]!.date)}
        </code>
        <dl>
          {stats.map(([value, label]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </header>
      <div className="roadmap-track">
        <svg width={wave.width} height={wave.height} aria-hidden="true">
          <defs>
            <linearGradient
              id="rm-ink"
              x1="0"
              y1="0"
              x2="0"
              y2="1"
              gradientUnits="objectBoundingBox"
            >
              <stop offset="0" stopColor="#6ee7b7" />
              <stop offset="0.5" stopColor="#67c8ff" />
              <stop offset="1" stopColor="#ffc46b" />
            </linearGradient>
          </defs>
          <path className="roadmap-rail" d={wave.d} />
          <path className="roadmap-glow" d={wave.d} pathLength={1} />
          <path ref={path} className="roadmap-line" d={wave.d} pathLength={1} />
          {wave.dots.map(([x, y], i) => (
            <g key={i} className="roadmap-node" data-kind={list[i]?.kind}>
              <circle cx={x} cy={y} r={15} />
              <circle className="roadmap-dot" cx={x} cy={y} r={6} />
              <text x={x} y={y - 24}>
                v{list[i]?.version}
              </text>
            </g>
          ))}
          <circle className="roadmap-halo" r={16} />
          <circle ref={light} className="roadmap-light" r={6} />
        </svg>
        <ol ref={track}>
          {list.map((release, i) => {
            const shown = open.has(release.version);
            return (
              <li key={release.version} data-version={release.version}>
                <article
                  data-reveal
                  data-kind={release.kind}
                  data-side={i % 2 ? "right" : "left"}
                  onClick={(e) => {
                    if (!(e.target as Element).closest("button, ul")) toggle(release.version);
                  }}
                >
                  <span className="roadmap-ghost" aria-hidden="true">
                    {release.version}
                  </span>
                  <p className="roadmap-meta">
                    <span>
                      BUILD / {String(RELEASES.length - RELEASES.indexOf(release)).padStart(2, "0")}
                    </span>
                    <b>v{release.version}</b>
                    <span className="roadmap-kind">{release.kind}</span>
                    <time dateTime={release.date}>{day(release.date)}</time>
                  </p>
                  <h2>{release.title}</h2>
                  <p>{release.summary}</p>
                  <button
                    type="button"
                    aria-expanded={shown}
                    onClick={() => toggle(release.version)}
                  >
                    {shown ? "Close" : `Build ${release.changes.length} changes`}
                    <ChevronDown size={15} />
                  </button>
                  {shown && (
                    <ul>
                      {release.changes.map(([type, text], n) => (
                        <li key={text} style={{ animationDelay: `${n * 90}ms` }}>
                          <span data-type={type}>{type}</span>
                          {text}
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              </li>
            );
          })}
        </ol>
      </div>
      <div className="roadmap-bar">
        <span>
          Passing <b>v{current}</b> · {newestFirst ? "newest first" : "oldest first"}
        </span>
        <button type="button" onClick={() => setNewestFirst(!newestFirst)}>
          <ArrowDownUp size={14} /> Flip
        </button>
        <button
          type="button"
          onClick={() => setOpen(new Set(allOpen ? [] : RELEASES.map((r) => r.version)))}
        >
          <Layers size={14} /> {allOpen ? "Close all" : "Open all"}
        </button>
      </div>
    </main>
  );
}
