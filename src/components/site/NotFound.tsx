/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  ArrowLeft,
  Home,
  Radio,
  Plus,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Download,
} from "lucide-react";
import { SiteShell } from "./SiteShell";
import "./lost.css";
// Places a lost visitor is likely to want, drawn as record sleeves.
const SLEEVES = [
  { side: "A1", title: "AI Mode", text: "Messy in, designed out", href: "/#ai" },
  { side: "A2", title: "Playground", text: "Try it in your browser", href: "/#playground" },
  { side: "B1", title: "Roadmap", text: "What changed, version by version", href: "/roadmap" },
  { side: "B2", title: "Downloads", text: "Windows and Android", href: "/#download" },
];
const STARS = ["north", "east", "south", "west"];
export function NotFound() {
  const [signals, setSignals] = useState(0),
    [found, setFound] = useState<string[]>([]),
    [playing, setPlaying] = useState(false),
    [loading, setLoading] = useState(false),
    [volume, setVolume] = useState(0.3),
    [musicMuted, setMusicMuted] = useState(false),
    [error, setError] = useState("");
  const audio = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    document.title = "404 — Between the margins · Vellum";
    const player = audio.current;
    const hide = () => {
      if (document.hidden) player?.pause();
    };
    document.addEventListener("visibilitychange", hide);
    const stop = () => player?.pause();
    window.addEventListener("pagehide", stop);
    return () => {
      player?.pause();
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", stop);
    };
  }, []);
  useEffect(() => {
    if (audio.current) {
      audio.current.volume = volume;
      audio.current.muted = musicMuted;
    }
  }, [volume, musicMuted]);
  const toggleMusic = async () => {
    const player = audio.current;
    if (!player || loading) return;
    if (!player.paused) {
      player.pause();
      return;
    }
    setError("");
    setLoading(true);
    try {
      await player.play();
    } catch {
      setError("Audio could not start. Please try the play button again.");
    } finally {
      setLoading(false);
    }
  };
  const signal = () => setSignals((value) => value + 1);
  // The scene leans gently towards the pointer.
  const lean = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse") return;
    const box = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--px", String((e.clientX - box.left) / box.width - 0.5));
    e.currentTarget.style.setProperty("--py", String((e.clientY - box.top) / 600 - 0.5));
  };
  const catchStar = (place: string) => {
    setFound((stars) => (stars.includes(place) ? stars : [...stars, place]));
    signal();
  };
  const party = found.length === STARS.length;
  return (
    <SiteShell>
      <main
        id="main-content"
        className={`lf ${playing ? "is-playing" : ""} ${party ? "is-party" : ""}`}
        onPointerMove={lean}
      >
        <div className="lf-top">
          <span>VELLUM / BETWEEN THE MARGINS</span>
          <span className="lf-tag">
            <Radio size={12} /> ERROR 404 · PAGE OUT OF RANGE
          </span>
        </div>
        <div className="lf-stage">
          <div className="lf-number">
            <span className="lf-four">4</span>
            <div className="lf-deck">
              <button
                className="lf-record"
                onClick={() => void toggleMusic()}
                data-sound-control
                aria-label={playing ? "Pause Between the Margins" : "Play Between the Margins"}
                aria-pressed={playing}
                aria-busy={loading}
                disabled={loading}
              >
                <span className="lf-disc" aria-hidden="true">
                  <b>page not found ✦</b>
                </span>
                <span className="lf-label">
                  {playing ? (
                    <Pause size={26} fill="currentColor" />
                  ) : (
                    <Play size={26} fill="currentColor" />
                  )}
                </span>
              </button>
              <span className="lf-arm" aria-hidden="true">
                <i />
              </span>
            </div>
            <span className="lf-four last">4</span>
          </div>
          <p className="lf-hint">
            {loading ? "TUNING IN" : playing ? "PAUSE THE RECORD" : "PRESS THE RECORD TO TUNE IN"}
          </p>
          <span className="lf-note one" aria-hidden="true">
            this page wandered off
          </span>
          <span className="lf-note two" aria-hidden="true">
            ♪ side B: your next idea
          </span>
          {STARS.map((place, i) => (
            <button
              key={place}
              className={`lf-spark ${place} ${found.includes(place) ? "found" : ""}`}
              aria-label={`Send a spark from the ${place} constellation`}
              data-ui-sound="signal"
              onClick={() => catchStar(place)}
            >
              <Plus size={i % 2 ? 18 : 24} />
            </button>
          ))}
          {signals > 0 && (
            <span className="lf-confetti" key={signals} aria-hidden="true">
              {Array.from({ length: 24 }, (_, i) => (
                <i
                  key={i}
                  style={{ left: `${(i * 41) % 100}%`, animationDelay: `${(i % 6) * 0.08}s` }}
                />
              ))}
            </span>
          )}
        </div>
        <div className="lf-tape" aria-hidden="true">
          <div>
            {[0, 1].map((n) => (
              <span key={n}>
                ERROR 404 ✦ YOUR NOTES ARE SAFE ✦ PAGE NOT FOUND ✦ BETWEEN THE MARGINS ✦ ERROR 404 ✦
                YOUR NOTES ARE SAFE ✦&nbsp;
              </span>
            ))}
          </div>
        </div>
        <p className="lf-score" role="status">
          <span aria-hidden="true">
            {STARS.map((place, i) => (
              <b key={place} data-on={i < found.length || undefined}>
                ★
              </b>
            ))}
          </span>
          {party
            ? "All four stars found. Side B unlocked: enjoy the light show!"
            : found.length
              ? `${found.length} of 4 stars found. Keep looking around the record.`
              : "Bonus track: find all four stars around the record."}
        </p>
        <div className="lf-grid">
          <div className="lf-copy">
            <p className="site-eyebrow">A LOOSE THREAD. AN UNEXPECTED SOUNDTRACK.</p>
            <h1>
              A little <em>off the page.</em>
            </h1>
            <p className="lf-description">
              Not every wrong turn is a bad one. Stay for a little music, or follow the thread back
              home.
            </p>
            <div className="lf-actions">
              <a href="/" className="site-button primary">
                <Home size={15} />
                Back to home
                <ArrowUpRight size={15} />
              </a>
              <button className="site-button secondary" onClick={signal} data-ui-sound="signal">
                <Radio size={15} />
                Send a signal
              </button>
            </div>
            <p className="lf-response" aria-live="polite">
              {signals
                ? [
                    "Signal received. A fresh page is waiting for you.",
                    "Still here. Even the margins have room for you.",
                    "Connection found: you, and your next idea.",
                  ][(signals - 1) % 3]
                : "↳ send a signal and see what comes back."}
            </p>
          </div>
          <div className="lf-side">
            <section className="lf-player" aria-label="Original Vellum soundtrack">
              <div className="lf-id">
                <div>
                  <strong>Between the Margins</strong>
                  <span>ORIGINAL SYNTH LOOP · 72 BPM · CC0</span>
                </div>
              </div>
              <div className="lf-eq" aria-hidden="true">
                {Array.from({ length: 32 }, (_, i) => (
                  <i
                    key={i}
                    style={{
                      height: `${30 + ((i * 29) % 70)}%`,
                      animationDelay: `${-((i * 7) % 13) / 10}s`,
                    }}
                  />
                ))}
              </div>
              <div className="lf-controls" data-sound-control>
                <button
                  className="lf-play"
                  onClick={() => void toggleMusic()}
                  aria-label={playing ? "Pause soundtrack" : "Play soundtrack"}
                  disabled={loading}
                >
                  {playing ? <Pause size={16} /> : <Play size={16} />}
                </button>
                <button
                  className="lf-mute"
                  onClick={() => setMusicMuted((value) => !value)}
                  aria-label={musicMuted ? "Unmute soundtrack" : "Mute soundtrack"}
                >
                  {musicMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                </button>
                <input
                  type="range"
                  min="0"
                  max="0.65"
                  step="0.01"
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  aria-label="Soundtrack volume"
                />
              </div>
            </section>
            <p className="lf-status" role="status">
              {error ||
                (playing
                  ? "Now playing · a little signal in the silence."
                  : "Press the record to play. No autoplay.")}
              <span>
                {" "}
                <a href="/audio/LICENSE.txt" target="_blank" rel="noreferrer">
                  CC0 license
                </a>
                <span aria-hidden="true"> · </span>
                <a href="/audio/between-the-margins.mp3" download>
                  <Download size={10} /> Keep the track
                </a>
              </span>
            </p>
          </div>
        </div>
        <nav className="lf-crate" aria-label="Pick another page">
          <h2>Flip through the crate.</h2>
          <p>Wrong record? Pull out another one.</p>
          <ul>
            {SLEEVES.map((sleeve) => (
              <li key={sleeve.href}>
                <a href={sleeve.href}>
                  <i aria-hidden="true" />
                  <span>
                    <small>SIDE {sleeve.side}</small>
                    <strong>{sleeve.title}</strong>
                    <em>{sleeve.text}</em>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="lf-bottom">
          <div>
            <span>REQUESTED PAGE</span>
            <code>{typeof window === "undefined" ? "/404" : window.location.pathname}</code>
          </div>
          <div>
            <span>THE GOOD NEWS</span>
            <p>Your local workspace hasn’t gone anywhere.</p>
          </div>
          <a href="/app">
            <ArrowLeft size={13} />
            Back to your canvas
          </a>
        </div>
        <audio
          ref={audio}
          loop
          preload="none"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onError={() => {
            setPlaying(false);
            setError("The soundtrack could not load. You can still use every navigation control.");
          }}
          aria-label="Between the Margins audio"
        >
          <source src="/audio/between-the-margins.ogg" type="audio/ogg" />
          <source src="/audio/between-the-margins.mp3" type="audio/mpeg" />
        </audio>
      </main>
    </SiteShell>
  );
}
