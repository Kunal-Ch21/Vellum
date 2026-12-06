import { IdeaConstellation } from "./IdeaConstellation";
import { useContext, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  ArrowDown,
  ArrowRight,
  ArrowDownToLine,
  Play,
  RotateCcw,
  Maximize2,
  Plus,
  Minus,
  Check,
  ShieldCheck,
  Move,
  Network,
  ChartNoAxesCombined,
  FileText,
  Code2,
  Table2,
  WifiOff,
  Monitor,
  Smartphone,
  MousePointer2,
  Command,
  ChevronRight,
  X,
  ExternalLink,
} from "lucide-react";
import { LogoMark } from "./LogoMark";
import { SiteShell, SiteThemeContext } from "./SiteShell";
type Release = {
  platform: string;
  file: string;
  bytes: number;
  sha256: string;
  label: string;
  notice: string;
};
function ReleaseDownloads() {
  const [releases, setReleases] = useState<Release[]>([]),
    [loaded, setLoaded] = useState(false);
  useEffect(() => {
    fetch("/downloads/releases.json")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(async (data: { releases: Release[] }) => {
        const available = await Promise.all(
          data.releases.map(async (release) => {
            if (!release.file.startsWith("/")) return release;
            try {
              const head = await fetch(release.file, { method: "HEAD" });
              return head.ok && !head.headers.get("content-type")?.includes("text/html")
                ? release
                : null;
            } catch {
              return null;
            }
          }),
        );
        setReleases(available.filter((release): release is Release => release !== null));
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);
  return (
    <div className="download-options">
      {[
        {
          id: "windows",
          title: "A home on your desktop.",
          sub: "Windows 10 / 11 · 64-bit",
          icon: Monitor,
        },
        {
          id: "android",
          title: "Ideas go where you go.",
          sub: "Android 6.0+ · APK",
          icon: Smartphone,
        },
      ].map(({ id, title, sub, icon: Icon }) => {
        const release = releases.find((item) => item.platform === id);
        return (
          <article className="download-card" key={id}>
            <div className="platform-icon">
              <Icon size={25} />
            </div>
            <p className="site-eyebrow">
              {id === "windows" ? "FOR THE BIG PICTURE" : "FOR THE ON-THE-GO THOUGHT"}
            </p>
            <h3>{title}</h3>
            <p className="platform-sub">{sub}</p>
            {release ? (
              <>
                <a className="site-button primary" href={release.file} download>
                  <ArrowDownToLine size={16} />
                  Download {id === "windows" ? "for Windows" : "Android APK"}
                  <span>{(release.bytes / 1048576).toFixed(1)} MiB</span>
                </a>
                <p className="download-notice">{release.notice}</p>
                <details className="release-checksum">
                  <summary>Verify SHA-256</summary>
                  <code>{release.sha256}</code>
                </details>
              </>
            ) : (
              <>
                <button className="site-button primary" disabled>
                  {loaded ? "Build not published yet" : "Checking downloads…"}
                </button>
                <p className="download-notice">
                  Installers appear here only when a build is available. You can use the full web
                  app now.
                </p>
              </>
            )}
          </article>
        );
      })}
    </div>
  );
}
const features = [
  {
    icon: Move,
    title: "Room to think sideways.",
    text: "Start with folders, a notes list and a quiet editor. Switch to Canvas to move, resize and connect your ideas whenever you like.",
    n: "01",
  },
  {
    icon: FileText,
    title: "More than a sticky note.",
    text: "Markdown, headings, highlighted code and image groups. Give every idea the detail it deserves.",
    n: "02",
  },
  {
    icon: ChartNoAxesCombined,
    title: "Let your data speak.",
    text: "Formula tables, ten chart styles and a function plotter with variables, derivatives and integrals.",
    n: "03",
  },
  {
    icon: Network,
    title: "Connect the dots.",
    text: "Draw links between cards. Keep related thoughts together without forcing them into folders.",
    n: "04",
  },
];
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
  const shotTrigger = useRef<HTMLImageElement>(null);
  const [step, setStep] = useState(0);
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
  const syncDemoTheme = () =>
    iframe.current?.contentWindow?.postMessage(
      { type: "vellum:demo-theme", theme: siteTheme },
      window.location.origin,
    );
  useEffect(() => {
    syncDemoTheme();
  }, [siteTheme, live, demoKey]);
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
      "Desktop and Android packages bundle the app locally. The website caches the app after a successful first visit, so you can reopen it offline in supporting browsers. Export backups before clearing browser data or uninstalling.",
    ],
  ];
  return (
    <>
      <main id="main-content">
        <section className="site-hero">
          <div className="hero-copy">
            <span className="site-badge">
              <i />A LOCAL-FIRST VISUAL NOTEBOOK
            </span>
            <p className="hero-kicker">a thought. a thread. a possibility.</p>
            <h1>
              Big ideas.
              <br />A little <em>room.</em>
            </h1>
            <p className="hero-description">
              Some thoughts don’t fit in a list.
              <br />A quiet home for notes, folders, and curious little connections. A canvas when
              you want one.
            </p>
            <div className="hero-ctas">
              <a className="site-button primary" href="#download">
                Make room for your ideas <ArrowDownToLine size={16} />
              </a>
              <a className="site-text-link" href="#playground">
                <Play size={14} />
                Take it for a spin
              </a>
            </div>
            <p className="hero-footnote">
              <span />
              No account. No noise. Just your next idea.
            </p>
          </div>
          <IdeaConstellation />
          <a className="hero-scroll" href="#explore">
            SCROLL TO UNFOLD <ArrowDown size={13} />
          </a>
        </section>
        <div className="capability-strip" aria-label="Vellum capabilities">
          <span>
            Notes <Plus />
          </span>
          <span>
            Connections <Plus />
          </span>
          <span>
            Code <Plus />
          </span>
          <span>
            Tables <Plus />
          </span>
          <span>
            Charts <Plus />
          </span>
          <span>
            Graphs <Plus />
          </span>
          <span>
            Your ideas <Plus />
          </span>
        </div>
        <section className="site-section explore-section" id="explore">
          <div className="section-heading">
            <div>
              <p className="site-eyebrow">LESS FRICTION. MORE POSSIBILITY.</p>
              <h2>
                Not every idea
                <br />
                starts in a <em>straight line.</em>
              </h2>
            </div>
            <p>
              A notebook for the way your mind actually works.
              <br />
              Start anywhere. Add a little detail.
              <br />
              See where the connections take you.
            </p>
          </div>
          <div className="preview-device-bar">
            <p>
              <span />
              Forest green · {siteTheme === "dark" ? "Dark" : "Light"} · actual app captures
            </p>
            <DeviceSwitch device={device} onChange={setDevice} />
          </div>
          <div
            className={`app-collage ${device === "mobile" ? "is-mobile" : ""}`}
            aria-label="App screenshot overview"
          >
            {shotOrder.map((key, i) => (
              <button
                className={`collage-shot collage-shot-${i}`}
                key={key}
                aria-label={`Enlarge ${shots[key].label.toLowerCase()} screenshot`}
                onClick={() => {
                  setActiveShot(key);
                  openGallery();
                }}
              >
                <img
                  src={shots[key].src}
                  loading="lazy"
                  alt={`${device} ${siteTheme} Forest: ${shots[key].label.toLowerCase()}`}
                  width={device === "mobile" ? 390 : 1440}
                  height={device === "mobile" ? 844 : 900}
                />
                <span>
                  <b>0{i + 1}</b>
                  {key === "canvas"
                    ? "Notes & folders"
                    : key === "board"
                      ? "Canvas connections"
                      : key === "notes"
                        ? "Tables & details"
                        : "Graphs & ideas"}
                  <Maximize2 size={13} />
                </span>
              </button>
            ))}
          </div>
          <p className="collage-hint">
            Four sides of the same notebook. Select any view for a closer look.
          </p>
          <div
            className={`product-window ${device === "mobile" ? "is-mobile" : ""}`}
            data-preview-device={device}
          >
            <div className="product-chrome">
              <div>
                <i />
                <i />
                <i />
              </div>
              <span>
                vellum / {device === "mobile" ? "a little room, on the go" : "your space to think"}
              </span>
              <a href="#download">
                Get the app <ArrowUpRight size={13} />
              </a>
            </div>
            <img
              key={siteTheme + device + activeShot}
              ref={shotTrigger}
              onClick={openGallery}
              role="button"
              tabIndex={0}
              aria-label="Enlarge app screenshot"
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  openGallery();
                }
              }}
              src={shots[activeShot].src}
              width={device === "mobile" ? 390 : 1440}
              height={device === "mobile" ? 844 : 900}
              loading="lazy"
              alt={`Actual Vellum ${device} app screenshot in Forest green: ${shots[activeShot].label.toLowerCase()}`}
            />
            <div className="screenshot-caption">
              <span>
                <i />
                {shots[activeShot].label}
              </span>
              <p>{shots[activeShot].caption}</p>
              <small>{device === "mobile" ? "Mobile" : "Desktop"} · Forest</small>
            </div>
          </div>
          <div className="screenshot-tabs" role="tablist" aria-label="Explore the app">
            {shotOrder.map((tab, i) => (
              <button
                key={tab}
                role="tab"
                aria-selected={activeShot === tab}
                onClick={() => setActiveShot(tab)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                    e.preventDefault();
                    const next =
                      (i + (e.key === "ArrowRight" ? 1 : shotOrder.length - 1)) % shotOrder.length;
                    setActiveShot(shotOrder[next]!);
                    (e.currentTarget.parentElement?.children[next] as HTMLElement)?.focus();
                  }
                }}
              >
                <span>0{i + 1}</span>
                {tab === "canvas"
                  ? "The big picture"
                  : tab === "board"
                    ? "The connected canvas"
                    : tab === "notes"
                      ? "The little details"
                      : "The curious questions"}
                <ArrowUpRight size={14} />
              </button>
            ))}
          </div>
          <div className="site-features">
            {features.map(({ icon: Icon, title, text, n }) => (
              <article key={n}>
                <div className="feature-top">
                  <Icon size={22} />
                  <span>{n}</span>
                </div>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>
        <section className="site-section thought-process" aria-label="How Vellum works">
          <div>
            <p className="site-eyebrow">A THOUGHT CAN GO PLACES</p>
            <h2>
              A little spark.
              <br />
              <em>Then, a little more.</em>
            </h2>
            <p>Follow the thread. Choose a step to see how it unfolds.</p>
          </div>
          <div className="process-interactive">
            <div className="process-tabs" role="tablist" aria-label="Your idea workflow">
              {["Capture", "Connect", "Explore"].map((label, i) => (
                <button
                  key={label}
                  role="tab"
                  id={`step-tab-${i}`}
                  aria-selected={step === i}
                  aria-controls="step-panel"
                  onClick={() => setStep(i)}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                      e.preventDefault();
                      const next = (i + (e.key === "ArrowRight" ? 1 : 2)) % 3;
                      setStep(next);
                      document.getElementById(`step-tab-${next}`)?.focus();
                    }
                  }}
                >
                  {`0${i + 1}`}
                  <span>{label}</span>
                  <ArrowUpRight size={15} />
                </button>
              ))}
            </div>
            <div
              className={`process-preview process-step-${step}`}
              role="tabpanel"
              id="step-panel"
              aria-labelledby={`step-tab-${step}`}
            >
              <div className="process-illustration" aria-hidden="true">
                <span className="paper-note">
                  <LogoMark />
                  <i />
                  <i />
                  <i />
                </span>
                <span className="process-thread" />
                <span className="paper-note second">
                  <Network size={25} />
                  <i />
                  <i />
                </span>
                <span className="process-spark">✦</span>
              </div>
              <strong>
                {
                  [
                    "Make room for a passing thought.",
                    "One idea is good. Two connected ideas?",
                    "Look closer. Find something new.",
                  ][step]
                }
              </strong>
              <p>
                {
                  [
                    "A note, a task, a small question. Put it down before it slips away.",
                    "Move your cards. Draw a connection. Give your thinking a shape.",
                    "Turn notes into tables, charts and function plots in the full app.",
                  ][step]
                }
              </p>
            </div>
          </div>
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
                      } catch {}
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
              No account to create. No server holding your notebook. Your workspace lives on your
              device, with .vlm backups when you want to take it somewhere else.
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
