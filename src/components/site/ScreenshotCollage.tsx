/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useEffect, useRef, useState, useLayoutEffect } from "react";
import { ArrowLeft, ArrowRight, Maximize2, Pause, Play } from "lucide-react";

const SLIDE_DURATION_MS = 4000;
export const SCREENSHOT_ORDER = ["canvas", "board", "notes", "graphs"] as const;
export type ScreenshotKey = (typeof SCREENSHOT_ORDER)[number];
type Props = {
  device: "desktop" | "mobile";
  theme: string;
  active: ScreenshotKey;
  onSelect: (key: ScreenshotKey) => void;
  onEnlarge: (trigger: HTMLButtonElement) => void;
};
const captures = {
  canvas: {
    file: "notebook",
    name: "Notes & folders",
    detail: "A little more room for your thoughts.",
  },
  board: {
    file: "canvas",
    name: "The connected canvas",
    detail: "Step back. See how your ideas connect.",
  },
  notes: {
    file: "notes",
    name: "Rich notes & tables",
    detail: "From a passing thought to the whole story.",
  },
  graphs: {
    file: "graphs",
    name: "Graphs & possibilities",
    detail: "Play with an idea. See what changes.",
  },
};

/** One persistent set of frames: movement and device morphs never remount a card. */
export function ScreenshotCollage({ device, theme, active, onSelect, onEnlarge }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [pageActive, setPageActive] = useState(!document.hidden);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const elapsed = useRef(0);
  const running =
    !paused && !hovered && !focused && !reduced && visible && pageActive && !galleryOpen;
  const index = SCREENSHOT_ORDER.indexOf(active);
  const move = (direction: number, manual = true) => {
    const next = SCREENSHOT_ORDER[(index + direction + 4) % 4]!;
    onSelect(next);
    if (manual)
      setAnnouncement(captures[next].name + ", " + (((index + direction + 4) % 4) + 1) + " of 4");
  };
  // Slide between layouts by animating only transforms, from where each frame was to where it is.
  const places = useRef(new Map<Element, { x: number; y: number; w: number }>());
  useLayoutEffect(() => {
    const node = root.current;
    if (!node) return;
    const settle = (play: boolean) =>
      node.querySelectorAll<HTMLElement>(".collage-slide").forEach((slide) => {
        slide.getAnimations?.().forEach((animation) => animation.cancel());
        const box = slide.getBoundingClientRect();
        const frame = node.getBoundingClientRect();
        const next = {
          x: box.left + box.width / 2 - frame.left,
          y: box.top + box.height / 2 - frame.top,
          w: box.width,
        };
        const before = places.current.get(slide);
        places.current.set(slide, next);
        if (!play || !before || !next.w || !slide.animate) return;
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const scale = before.w / next.w;
        const x = before.x - next.x - (slide.offsetWidth / 2) * (1 - scale);
        const y = before.y - next.y - (slide.offsetHeight / 2) * (1 - scale);
        slide.animate(
          [
            { translate: `${x}px ${y}px`, scale: String(scale) },
            { translate: "0px 0px", scale: "1" },
          ],
          { duration: 560, easing: "cubic-bezier(0.22, 0.75, 0.18, 1)" },
        );
      });
    settle(true);
    const resized = () => settle(false);
    addEventListener("resize", resized);
    return () => removeEventListener("resize", resized);
  }, [active, device]);
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener("change", update);
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry?.isIntersecting ?? false),
      { threshold: 0.25 },
    );
    if (root.current) observer.observe(root.current);
    return () => {
      media.removeEventListener("change", update);
      observer.disconnect();
    };
  }, []);
  useEffect(() => {
    const visibility = () => setPageActive(!document.hidden);
    const gallery = () => setGalleryOpen(!!document.querySelector(".screenshot-lightbox[open]"));
    document.addEventListener("visibilitychange", visibility);
    const observer = new MutationObserver(gallery);
    observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"] });
    gallery();
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      observer.disconnect();
    };
  }, []);
  useEffect(() => {
    elapsed.current = 0;
    root.current?.style.setProperty("--slide-progress", "0");
  }, [active, device, theme]);
  useEffect(() => {
    if (!running) return;
    let previous = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      elapsed.current = Math.min(SLIDE_DURATION_MS, elapsed.current + now - previous);
      previous = now;
      root.current?.style.setProperty(
        "--slide-progress",
        String(elapsed.current / SLIDE_DURATION_MS),
      );
      if (elapsed.current >= SLIDE_DURATION_MS) {
        onSelect(SCREENSHOT_ORDER[(index + 1) % SCREENSHOT_ORDER.length]!);
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running, index, device, theme, onSelect]);
  return (
    <div
      ref={root}
      className={`screenshot-collage ${device === "mobile" ? "is-mobile" : ""}`}
      data-preview-device={device}
      data-playing={running}
      role="region"
      aria-roledescription="carousel"
      aria-label="App screenshot collage"
      onFocusCapture={(e) => {
        const target = e.target as HTMLElement;
        setFocused(target.matches(":focus-visible") && !target.closest(".collage-pause"));
      }}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          move(e.key === "ArrowRight" ? 1 : -1);
        }
      }}
    >
      <div className="collage-orbit" aria-hidden="true">
        <i />
        <i />
        <span>ONE NOTEBOOK. MANY POSSIBILITIES.</span>
      </div>
      <div
        className="collage-stage"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onPointerDown={(e) => {
          pointer.current = { x: e.clientX, y: e.clientY };
          swiped.current = false;
        }}
        onPointerUp={(e) => {
          const start = pointer.current;
          pointer.current = null;
          if (!start) return;
          const dx = e.clientX - start.x,
            dy = e.clientY - start.y;
          if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) {
            swiped.current = true;
            move(dx < 0 ? 1 : -1);
          }
        }}
        onPointerCancel={() => {
          pointer.current = null;
        }}
      >
        {SCREENSHOT_ORDER.map((key, i) => {
          const distance = (i - index + 4) % 4;
          const position = distance === 3 ? -1 : distance;
          const shot = captures[key];
          const suffix = theme === "dark" ? "-dark" : "";
          return (
            <div
              className="collage-slide"
              data-position={position}
              data-active={active === key}
              key={key}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of 4: ${shot.name}`}
            >
              <button
                className="collage-device"
                type="button"
                aria-label={
                  active === key
                    ? "Enlarge app screenshot"
                    : `Bring ${shot.name.toLowerCase()} to front`
                }
                onClick={(e) => {
                  if (swiped.current) {
                    swiped.current = false;
                    return;
                  }
                  if (active === key) onEnlarge(e.currentTarget);
                  else {
                    onSelect(key);
                    setAnnouncement(shot.name + `, ${i + 1} of 4`);
                  }
                }}
                onDragStart={(e) => e.preventDefault()}
              >
                <span className="collage-machine-bar" aria-hidden="true">
                  <span className="machine-dots">
                    <i />
                    <i />
                    <i />
                  </span>
                  <span className="machine-title">vellum / your space to think</span>
                  <span className="machine-phone-time">9:41</span>
                  <span className="machine-phone-camera" />
                  <span className="machine-phone-signal">▮▮▮ ▰</span>
                </span>
                <span className="collage-screen">
                  <img
                    className="capture-desktop"
                    src={`/screenshots/${shot.file}${suffix}.png`}
                    alt={device === "desktop" ? `${shot.name}, actual desktop app` : ""}
                    aria-hidden={device !== "desktop"}
                    width="1440"
                    height="900"
                    loading={visible ? "eager" : "lazy"}
                    decoding="async"
                    draggable={false}
                  />
                  <img
                    className="capture-mobile"
                    src={`/screenshots/${shot.file}-mobile${suffix}.png`}
                    alt={device === "mobile" ? `${shot.name}, actual mobile app` : ""}
                    aria-hidden={device !== "mobile"}
                    width="390"
                    height="844"
                    loading={visible ? "eager" : "lazy"}
                    decoding="async"
                    draggable={false}
                  />
                  <span className="collage-enlarge" aria-hidden="true">
                    <Maximize2 size={16} />
                  </span>
                </span>
                <span className="machine-home-indicator" aria-hidden="true" />
              </button>
              <span className="collage-laptop-base" aria-hidden="true" />
              <span className="collage-image-label" aria-hidden="true">
                0{i + 1} / {shot.name}
              </span>
            </div>
          );
        })}
      </div>
      <div className="collage-bottom">
        <div className="collage-description">
          <span className="site-eyebrow">
            0{index + 1} / 04 — {device === "mobile" ? "MOBILE" : "DESKTOP"}
          </span>
          <h3>{captures[active].name}</h3>
          <p>{captures[active].detail}</p>
        </div>
        <div className="collage-navigation">
          <button type="button" aria-label="Previous collage image" onClick={() => move(-1)}>
            <ArrowLeft size={18} />
          </button>
          <span className="collage-progress" aria-hidden="true">
            {SCREENSHOT_ORDER.map((key) => (
              <i key={key} data-active={key === active} />
            ))}
          </span>
          <button type="button" aria-label="Next collage image" onClick={() => move(1)}>
            <ArrowRight size={18} />
          </button>
          {!reduced && (
            <button
              type="button"
              className="collage-pause"
              aria-label={paused ? "Play slideshow" : "Pause slideshow"}
              aria-pressed={paused}
              onClick={() => {
                setPaused(!paused);
                setFocused(false);
              }}
            >
              {paused ? <Play size={14} /> : <Pause size={14} />}
            </button>
          )}
        </div>
      </div>
      <p className="collage-instruction">
        Swipe or choose an image to bring it forward. Select the front image for a closer look.
      </p>
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </span>
    </div>
  );
}
