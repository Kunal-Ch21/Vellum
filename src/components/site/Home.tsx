/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { BoldPanels } from "./BoldPanels";
import { HeroArt } from "./Graphics";
import { ScreenshotCollage } from "./ScreenshotCollage";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  ArrowDown,
  ArrowRight,
  ArrowDownToLine,
  Play,
  RotateCcw,
  Plus,
  Minus,
  Check,
  ShieldCheck,
  Move,
  WifiOff,
  Monitor,
  Smartphone,
  MousePointer2,
  Command,
  X,
  ExternalLink,
} from "lucide-react";
import { SiteShell, SiteThemeContext } from "./SiteShell";
import { ReleaseDownloads } from "./ReleaseDownloads";
type PreviewDevice = "desktop" | "mobile";
function DeviceSwitch({
  device,
  onChange,
}: {
  device: PreviewDevice;
  onChange: (device: PreviewDevice) => void;
}) {
  return (
    <div className="preview-device-switch" role="group" aria-label="Preview device">
      {(["desktop", "mobile"] as const).map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={device === value}
          onClick={() => onChange(value)}
        >
          {value === "desktop" ? <Monitor size={15} /> : <Smartphone size={15} />}
          <span>{value === "desktop" ? "Desktop" : "Mobile"}</span>
        </button>
      ))}
    </div>
  );
}
export function Home() {
  return (
    <SiteShell>
      <HomeContent />
    </SiteShell>
  );
}
function HomeContent() {
  const siteTheme = useContext(SiteThemeContext);
  const screenshot = (name: string) =>
    `/screenshots/${name}${siteTheme === "dark" ? "-dark" : ""}.png`;
  const [live, setLive] = useState(false),
    [demoKey, setDemoKey] = useState(0),
    [activeShot, setActiveShot] = useState<"canvas" | "notes" | "graphs" | "board">("canvas");
  const [device, setDevice] = useState<PreviewDevice>("desktop");
  const [faq, setFaq] = useState<number | null>(0);
  const lightbox = useRef<HTMLDialogElement>(null);
  const shotTrigger = useRef<HTMLButtonElement>(null);
  const shotOrder = ["canvas", "board", "notes", "graphs"] as const;
  const changeShot = (direction: number) =>
    setActiveShot(
      (current) =>
        shotOrder[(shotOrder.indexOf(current) + direction + shotOrder.length) % shotOrder.length]!,
    );
  const openGallery = () => {
    lightbox.current?.showModal();
    document.documentElement.classList.add("gallery-open");
  };
  const iframe = useRef<HTMLIFrameElement>(null);
  const syncDemoTheme = useCallback(
    () =>
      iframe.current?.contentWindow?.postMessage(
        { type: "vellum:demo-theme", theme: siteTheme },
        window.location.origin,
      ),
    [siteTheme],
  );
  useEffect(() => {
    syncDemoTheme();
  }, [syncDemoTheme, live, demoKey]);
  useEffect(() => {
    document.title = "Vellum — A little room for big ideas";
    return () => document.documentElement.classList.remove("gallery-open");
  }, []);
  const shots = {
    board: {
      src: device === "mobile" ? screenshot("canvas-mobile") : screenshot("canvas"),
      label: "THE CONNECTED CANVAS",
      caption: "Make space for connections. Your notes, from a different angle.",
    },
    canvas: {
      src: device === "mobile" ? screenshot("notebook-mobile") : screenshot("notebook"),
      label: "YOUR NOTES, BEAUTIFULLY ORGANIZED",
      caption: "Your thoughts, with a little more breathing room.",
    },
    notes: {
      src: device === "mobile" ? screenshot("notes-mobile") : screenshot("notes"),
      label: "RICH NOTES & TABLES",
      caption: "Go from a passing thought to the whole story.",
    },
    graphs: {
      src: device === "mobile" ? screenshot("graphs-mobile") : screenshot("graphs"),
      label: "THE FUNCTION PLOTTER",
      caption: "Play with an idea. See what changes.",
    },
  };
  const questions = [
    [
      "What does AI Mode send, and to whom?",
      "Nothing until you use it. With your own API key, your request and the notes you choose go to that provider. With a local model or the built-in tools they stay on your device. With Manual AI you copy and paste the text yourself. Changes are previewed and wait for your approval.",
    ],
    [
      "Is this the full app, or just a demo?",
      "The guided playground lets you move and connect sample cards, read notes, and edit the welcome note. Import, export, settings, deletion and advanced editing are reserved for the full app. Your real workspace and playground are stored separately.",
    ],
    [
      "Where do my notes live?",
      "Your board is stored locally on this device. No account or cloud sync is required. Export a .vlm backup to keep a copy, and import it on another device. Browser storage can be cleared, so back up important work.",
    ],
    [
      "Can I bring my existing Task Board data?",
      "Yes. The original v6 board format and storage keys are preserved. Export a .vlm backup from your existing app and use Import in Vellum to add its notes in a separate top-level folder. Existing notes are never replaced. Browser data does not automatically move between websites or into an installer.",
    ],
    [
      "What is included in the installers?",
      "The same canvas and rich block tools, bundled locally. Windows builds use Electron and Android builds use Capacitor. Windows installers are unsigned and Android APKs are development-signed and have not been verified on physical Windows or Android devices. See the notice beside each download.",
    ],
    [
      "Can I use it offline?",
      "Yes. Vellum is built to work offline and to keep your work private. Your notes are saved on your own device, with no account and no cloud sync. The Windows and Android apps need no internet for notes, Canvas, charts, graphs or the built-in tools, and nothing is sent to an AI unless you choose to use one. Only online extras, such as a cloud AI, picture search and updates, need a connection. The website version works offline after your first visit.",
    ],
  ];
  return (
    <>
      <main id="main-content">
        <section className="bold bold-hero">
          <h1>
            Big ideas.
            <br />A little <em>room.</em>
          </h1>
          <p>Notes, canvas, graphs, code and AI in one notebook that stays on your device.</p>
          <div className="bold-ctas">
            <a href="#download">
              Get Vellum <ArrowDownToLine size={18} />
            </a>
            <a href="#playground">
              <Play size={16} /> Try it here
            </a>
          </div>
          <div data-reveal>
            <HeroArt />
          </div>
        </section>
        <BoldPanels />
        <section className="bold-real" id="explore">
          <h2>And it’s real.</h2>
          <div className="preview-device-bar">
            <p>
              <span />
              Forest green · {siteTheme === "dark" ? "Dark" : "Light"} · actual app captures
            </p>
            <DeviceSwitch device={device} onChange={setDevice} />
          </div>
          <ScreenshotCollage
            device={device}
            theme={siteTheme}
            active={activeShot}
            onSelect={setActiveShot}
            onEnlarge={(trigger) => {
              shotTrigger.current = trigger;
              openGallery();
            }}
          />
        </section>
        <section className="playground-section" id="playground">
          <div className="site-section">
            <div className="section-heading">
              <div>
                <p className="site-eyebrow">
                  <span className="live-dot" />
                  DON’T JUST TAKE OUR WORD FOR IT
                </p>
                <h2>
                  A small canvas.
                  <br />A proper <em>test drive.</em>
                </h2>
              </div>
              <div>
                <p>
                  Drag a card. Open a note. Connect two ideas.
                  <br />A guided taste, not the whole toolbox.
                </p>
                <p className="demo-assurance">
                  <ShieldCheck size={14} />
                  Sample data only. Your real notes stay separate.
                </p>
              </div>
            </div>
            <div className={`demo-window ${live ? "is-live" : ""}`}>
              <div className="demo-toolbar">
                <div>
                  <span className="live-dot" />
                  <strong>THE PLAYGROUND</strong>
                  <span className="demo-status">
                    {live ? "Guided · sample notes only" : "A safe place to get curious"}
                  </span>
                </div>
                <div>
                  <button
                    disabled={!live}
                    onClick={() => {
                      try {
                        localStorage.removeItem("vellum-demo:kanban:v6");
                        localStorage.removeItem("vellum-demo:kanban:cfg:v2");
                      } catch {
                        /* Optional browser capability or preference storage is unavailable; retain the current state. */
                      }
                      setDemoKey((k) => k + 1);
                    }}
                    title="Reset sample board"
                    aria-label="Reset sample board"
                  >
                    <RotateCcw size={15} />
                  </button>
                </div>
              </div>
              {live ? (
                <iframe
                  name="vellum-guided-demo"
                  ref={iframe}
                  key={demoKey}
                  src={demoKey ? `/demo?reset=${demoKey}` : "/demo"}
                  onLoad={syncDemoTheme}
                  title="Interactive Vellum demo"
                  sandbox="allow-scripts allow-same-origin"
                  referrerPolicy="same-origin"
                />
              ) : (
                <div className="demo-cover">
                  <img
                    src={screenshot("canvas")}
                    loading="lazy"
                    alt="Preview of the actual Vellum sample canvas"
                  />
                  <div>
                    <span className="demo-launch-icon">
                      <MousePointer2 size={23} />
                    </span>
                    <h3>
                      A little less watching.
                      <br />A little more doing.
                    </h3>
                    <button className="site-button primary" onClick={() => setLive(true)}>
                      <Play size={14} />
                      Start the interactive demo
                    </button>
                    <small>No sign-up. Nothing to install.</small>
                  </div>
                </div>
              )}
            </div>
            <div className="demo-tips">
              <span>
                <Move size={14} />
                Drag to rearrange
              </span>
              <span>
                <MousePointer2 size={14} />
                Click a title to read
              </span>
              <span>
                <Command size={14} />
                Edit the welcome note
              </span>
              <a href="#download">
                Ready for a clean canvas? <ArrowRight size={14} />
              </a>
            </div>
          </div>
        </section>
        <section className="site-section details-section" id="details">
          <div className="privacy-art" aria-hidden="true">
            <div className="privacy-ring">
              <ShieldCheck size={55} />
            </div>
            <span className="privacy-label label-local">
              <WifiOff size={14} />
              Offline feels good.
            </span>
            <span className="privacy-label label-yours">
              <Check size={14} />
              Yours means yours.
            </span>
            <div className="privacy-dots" />
          </div>
          <div>
            <p className="site-eyebrow">YOUR MIND IS NOT A DATA SOURCE</p>
            <h2>
              Personal space.
              <br />
              <em>Actually personal.</em>
            </h2>
            <p className="details-copy">
              No account to create. No Vellum server holding your notebook. Your workspace lives on
              your device, with .vlm backups when you want to take it somewhere else.
            </p>
            <div className="privacy-checks">
              <span>
                <Check size={15} />
                Local-first storage
              </span>
              <span>
                <Check size={15} />
                No account required
              </span>
              <span>
                <Check size={15} />
                Import & export backups
              </span>
              <span>
                <Check size={15} />
                Light & dark · 16 color palettes
              </span>
            </div>
            <p className="honest-note">
              A small reminder: local doesn’t mean indestructible.
              <br />
              Export a backup of the things that matter.
            </p>
          </div>
        </section>
        <section className="download-section" id="download">
          <div className="site-section">
            <div className="download-heading">
              <span className="site-badge">
                <i />A PLACE FOR YOUR NEXT CHAPTER
              </span>
              <h2>
                Keep a little <em>room.</em>
                <br />
                Take Vellum with you.
              </h2>
              <p>Your notebook and canvas. A place on your device.</p>
            </div>
            <ReleaseDownloads />
            <div className="web-alternative">
              <div>
                <span className="web-icon">
                  <ExternalLink size={21} />
                </span>
                <div>
                  <h3>Rather stay in your browser?</h3>
                  <p>Open your own workspace. No download needed.</p>
                </div>
              </div>
              <a className="site-button secondary" href="#playground">
                Try the interactive playground <ArrowUpRight size={16} />
              </a>
            </div>
          </div>
        </section>
        <section className="site-section faq-section">
          <div>
            <p className="site-eyebrow">A FEW THINGS WORTH KNOWING</p>
            <h2>
              Glad you <em>asked.</em>
            </h2>
            <p>
              Less mystery.
              <br />
              More room to get started.
            </p>
          </div>
          <div className="faq-list">
            {questions.map(([q, a], i) => (
              <article key={q}>
                <h3>
                  <button
                    aria-expanded={faq === i}
                    aria-controls={`faq-${i}`}
                    onClick={() => setFaq(faq === i ? null : i)}
                  >
                    {q}
                    {faq === i ? <Minus size={17} /> : <Plus size={17} />}
                  </button>
                </h3>
                <div
                  className={`faq-answer ${faq === i ? "is-open" : ""}`}
                  id={`faq-${i}`}
                  aria-hidden={faq !== i}
                >
                  <div>
                    <p>{a}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
        <section className="closing-note">
          <span className="site-eyebrow">EVERY GOOD THING STARTS SOMEWHERE.</span>
          <p>
            What’s on your <em>mind?</em>
          </p>
          <a href="#download">
            Let’s make a little room <ArrowUpRight size={18} />
          </a>
        </section>
        <dialog
          className={`screenshot-lightbox ${device === "mobile" ? "is-mobile" : ""}`}
          ref={lightbox}
          aria-label="Vellum screenshot gallery"
          onClose={() => {
            document.documentElement.classList.remove("gallery-open");
            shotTrigger.current?.focus({ preventScroll: true });
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.preventDefault();
              e.stopPropagation();
              changeShot(e.key === "ArrowRight" ? 1 : -1);
            }
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) lightbox.current?.close();
          }}
        >
          <header className="gallery-header">
            <div>
              <span className="site-eyebrow">A CLOSER LOOK</span>
              <strong>{shots[activeShot].label}</strong>
            </div>
            <DeviceSwitch device={device} onChange={setDevice} />
            <div className="gallery-actions">
              <button onClick={() => changeShot(-1)} aria-label="Previous screenshot">
                <ArrowRight className="arrow-previous" size={18} />
              </button>
              <span className="gallery-count">
                {shotOrder.indexOf(activeShot) + 1} / {shotOrder.length}
              </span>
              <button onClick={() => changeShot(1)} aria-label="Next screenshot">
                <ArrowRight size={18} />
              </button>
              <button
                autoFocus
                onClick={() => lightbox.current?.close()}
                aria-label="Close enlarged screenshot"
              >
                <X size={19} />
              </button>
            </div>
          </header>
          <div className="gallery-stage">
            <img
              src={shots[activeShot].src}
              width={device === "mobile" ? 390 : 1440}
              height={device === "mobile" ? 844 : 900}
              alt={`Enlarged actual Vellum ${device} app in Forest green: ${shots[activeShot].label}`}
            />
          </div>
          <footer className="gallery-footer">
            <p aria-live="polite">
              {shots[activeShot].caption}
              <span>
                {device === "mobile" ? "Mobile" : "Desktop"} · Forest green ·{" "}
                {siteTheme === "dark" ? "Dark" : "Light"} · Use ← → to explore
              </span>
            </p>
            <div className="gallery-thumbnails" role="group" aria-label="Choose a screenshot">
              {shotOrder.map((key, i) => (
                <button
                  key={key}
                  aria-label={`View ${key} screenshot`}
                  aria-pressed={activeShot === key}
                  onClick={() => setActiveShot(key)}
                >
                  <img src={shots[key].src} alt="" width="72" height="45" />
                  <span>0{i + 1}</span>
                </button>
              ))}
            </div>
          </footer>
        </dialog>
      </main>
    </>
  );
}
