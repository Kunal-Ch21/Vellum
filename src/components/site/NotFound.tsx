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
export function NotFound() {
  const [signals, setSignals] = useState(0),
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
  return (
    <SiteShell>
      <main
        id="main-content"
        className={`not-found lost-frequency ${playing ? "is-playing" : ""}`}
        onPointerMove={lean}
      >
        <div className="lost-decor" aria-hidden="true">
          {Array.from({ length: 28 }, (_, i) => (
            <i
              key={i}
              className="lost-star"
              style={{
                left: `${(i * 37) % 100}%`,
                top: `${(i * 53) % 78}%`,
                animationDelay: `${-(i % 7) * 0.6}s`,
              }}
            />
          ))}
          <b className="lost-comet" />
          <b className="lost-comet second" />
          {["lost page?", "page 404.txt", "♪ a side note", "not here ✦"].map((text, i) => (
            <span key={text} className={`lost-paper paper-${i}`}>
              <em>{text}</em>
            </span>
          ))}
        </div>
        <div className="not-found-top">
          <span>VELLUM / BETWEEN THE MARGINS</span>
          <span>
            <i />
            YOUR IDEAS ARE STILL HERE
          </span>
        </div>
        <div className="error-badge">
          <Radio size={12} />
          ERROR 404 <span>/</span> PAGE OUT OF RANGE
        </div>
        <div className="error-visual frequency-scene">
          <svg className="lost-sky" viewBox="0 0 1000 390" fill="none" aria-hidden="true">
            <path d="M120 105 C260 20 264 269 415 199 M588 187 C701 80 717 255 877 97 M146 315 C314 205 338 377 451 237 M558 245 C650 367 736 243 866 304" />
            <circle cx="120" cy="105" r="3" />
            <circle cx="877" cy="97" r="3" />
            <circle cx="146" cy="315" r="3" />
            <circle cx="866" cy="304" r="3" />
          </svg>
          <span className="lost-rings" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          {signals > 0 && (
            <span className="lost-burst" key={`burst-${signals}`} aria-hidden="true">
              {Array.from({ length: 14 }, (_, i) => (
                <i key={i} style={{ rotate: `${(i * 360) / 14}deg` }} />
              ))}
            </span>
          )}
          <span className="error-four first">4</span>
          <div className="portal-system">
            <div className="portal-orbital orbital-wide" aria-hidden="true">
              <i />
            </div>
            <div className="portal-orbital orbital-tall" aria-hidden="true">
              <i />
            </div>
            <button
              className="error-portal music-portal"
              onClick={() => void toggleMusic()}
              data-sound-control
              aria-label={playing ? "Pause Between the Margins" : "Play Between the Margins"}
              aria-pressed={playing}
              aria-busy={loading}
              disabled={loading}
            >
              <span className="portal-vinyl" aria-hidden="true">
                <span className="vinyl-etch" />
                <span className="vinyl-grooves" />
                <span className="vinyl-mark">V</span>
                <i className="vinyl-star" />
              </span>
              <span className="portal-core">
                {playing ? (
                  <Pause size={25} fill="currentColor" />
                ) : (
                  <Play size={25} fill="currentColor" />
                )}
              </span>
              <span className="portal-play-label">
                {loading ? "TUNING IN" : playing ? "PAUSE THE FREQUENCY" : "CLICK TO TUNE IN"}
              </span>
            </button>
          </div>
          <span className="error-four last">4</span>
          <span className="error-coordinate coordinate-one">
            X: 04.04
            <br />A LITTLE OFF COURSE
          </span>
          <span className="error-coordinate coordinate-two">
            NO PAGE.
            <br />A NEW FREQUENCY.
          </span>
          {["north", "east", "south", "west"].map((place, i) => (
            <button
              key={place}
              className={`lost-spark spark-${place}`}
              aria-label={`Send a spark from the ${place} constellation`}
              data-ui-sound="signal"
              onClick={signal}
            >
              <Plus size={i % 2 ? 15 : 19} />
            </button>
          ))}
          {signals > 0 && <span className="signal-wave" key={signals} aria-hidden="true" />}
        </div>
        <div className="lost-wave" aria-hidden="true">
          {Array.from({ length: 48 }, (_, i) => (
            <i
              key={i}
              style={{
                height: `${18 + ((i * 29) % 62) + (i % 5) * 4}%`,
                animationDelay: `${-((i * 7) % 13) / 10}s`,
              }}
            />
          ))}
        </div>
        <div className="lost-ribbon" aria-hidden="true">
          <div>
            {[0, 1].map((n) => (
              <span key={n}>
                PAGE NOT FOUND ✦ A NEW FREQUENCY ✦ ERROR 404 ✦ YOUR NOTES ARE SAFE ✦ BETWEEN THE
                MARGINS ✦&nbsp;
              </span>
            ))}
          </div>
        </div>
        <p className="site-eyebrow">A LOOSE THREAD. AN UNEXPECTED SOUNDTRACK.</p>
        <h1>
          A little <em>off the page.</em>
        </h1>
        <p className="error-description">
          Not every wrong turn is a bad one.
          <br />
          Stay for a little music, or follow the thread back home.
        </p>
        <section className="frequency-player" aria-label="Original Vellum soundtrack">
          <div className="track-identity">
            <span className={`track-bars ${playing ? "playing" : ""}`} aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
            <div>
              <strong>Between the Margins</strong>
              <span>ORIGINAL SYNTH LOOP · 72 BPM · CC0</span>
            </div>
          </div>
          <div className="track-controls" data-sound-control>
            <button
              className="track-play"
              onClick={() => void toggleMusic()}
              aria-label={playing ? "Pause soundtrack" : "Play soundtrack"}
              disabled={loading}
            >
              {playing ? <Pause size={16} /> : <Play size={16} />}
            </button>
            <button
              className="track-mute"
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
        <p className="music-status" role="status">
          {error ||
            (playing
              ? "Now playing · a little signal in the silence."
              : "Click the rotating portal to play. No autoplay.")}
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
        <div className="error-actions">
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
        <p className="signal-response" aria-live="polite">
          {signals
            ? [
                "Signal received. A fresh page is waiting for you.",
                "Still here. Even the margins have room for you.",
                "Connection found: you, and your next idea.",
              ][(signals - 1) % 3]
            : "↳ tap a little star. the margins have room for play."}
        </p>
        <div className="error-bottom">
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
