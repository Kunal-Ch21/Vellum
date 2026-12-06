import { useEffect, useRef, useState } from "react";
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
  ExternalLink,
} from "lucide-react";
import { LogoMark } from "./LogoMark";
import { SiteShell } from "./SiteShell";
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
    text: "An open canvas, not another rigid list. Move and resize cards, then zoom out to find your bearings.",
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
export function Home() {
  const [live, setLive] = useState(false),
    [demoKey, setDemoKey] = useState(0),
    [activeShot, setActiveShot] = useState<"canvas" | "notes" | "graphs">("canvas");
  const [orbit, setOrbit] = useState(0),
    [faq, setFaq] = useState<number | null>(0);
  const lightbox = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);
  const iframe = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    document.title = "Vellum — A little room for big ideas";
  }, []);
  const shots = {
    canvas: {
      src: "/screenshots/canvas.png",
      label: "THE CONNECTED CANVAS",
      caption: "Your thoughts, with a little more breathing room.",
    },
    notes: {
      src: "/screenshots/notes.png",
      label: "RICH NOTES & TABLES",
      caption: "Go from a passing thought to the whole story.",
    },
    graphs: {
      src: "/screenshots/graphs.png",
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
      "Your board is stored locally on this device. No account or cloud sync is required. Export a JSON backup to keep a copy, and import it on another device. Browser storage can be cleared, so back up important work.",
    ],
    [
      "Can I bring my existing Task Board data?",
      "Yes. The original v6 board format and storage keys are preserved. Export a JSON backup from your existing app and use Import in Vellum to merge or replace your board. Browser data does not automatically move between websites or into an installer.",
    ],
    [
      "What is included in the installers?",
      "The same canvas and rich block tools, bundled locally. Windows builds use Electron and Android builds use Capacitor. Preview installers are unsigned or development-signed and have not been verified on physical Windows or Android devices. See the notice beside each download.",
    ],
    [
      "Can I use it offline?",
      "Desktop and Android packages bundle the app locally. The website caches the app after a successful first visit, so you can reopen it offline in supporting browsers. Export backups before clearing browser data or uninstalling.",
    ],
  ];
  return (
    <SiteShell>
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
              <br />
              Give your notes, tasks, and curious little connections a canvas of their own.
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
          <div className="hero-art">
            <div className="art-coordinate">01 / A SMALL UNIVERSE OF IDEAS</div>
            <div className="orbit-guide orbit-one" />
            <div className="orbit-guide orbit-two" />
            <button
              className="idea-orbit"
              onClick={() => setOrbit((value) => value + 1)}
              aria-label="Rearrange the idea constellation"
              style={{ "--turn": `${orbit * 90}deg` } as React.CSSProperties}
              data-turn={orbit}
            >
              <svg className="constellation-art" viewBox="0 0 500 460" aria-hidden="true">
                <defs>
                  <linearGradient id="ideaGradient" x2="1" y2="1">
                    <stop stopColor="#e5f2e7" />
                    <stop offset="1" stopColor="#acd8cc" />
                  </linearGradient>
                  <filter id="ideaShadow">
                    <feDropShadow
                      dy="12"
                      stdDeviation="12"
                      floodColor="#176c5e"
                      floodOpacity=".12"
                    />
                  </filter>
                </defs>
                <path
                  d="M250 215 99 122M250 215 391 105M250 215 405 323M250 215 129 354"
                  stroke="#91b9ad"
                  strokeWidth="1.5"
                  strokeDasharray="4 6"
                />
                <g filter="url(#ideaShadow)">
                  <rect
                    x="174"
                    y="143"
                    width="156"
                    height="156"
                    rx="39"
                    fill="url(#ideaGradient)"
                    stroke="#fff"
                    strokeWidth="2"
                    transform="rotate(-11 250 220)"
                  />
                  <g transform="translate(207 172) scale(1.35)">
                    <path className="mark-leaf left" d="m14 17 12 2 12 27-10 4Z" fill="#226c5c" />
                    <path
                      className="mark-leaf right"
                      d="m32 48-7-15 12-18 15-2-15 34Z"
                      fill="#438e73"
                    />
                    <path d="m32 48 5-1 15-34-11 8Z" fill="#85bfa1" />
                  </g>
                  <circle cx="288" cy="258" r="8" fill="#c98457" />
                </g>
                <g className="orbit-nodes">
                  <rect
                    x="54"
                    y="76"
                    width="93"
                    height="93"
                    rx="23"
                    fill="#fffdf8"
                    stroke="#dfdfd2"
                    transform="rotate(9 100 122)"
                  />
                  <path
                    d="M78 106h42m-42 11h34m-34 11h38m-38 11h22"
                    stroke="#b58a60"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  <rect
                    x="347"
                    y="59"
                    width="90"
                    height="90"
                    rx="22"
                    fill="#f2f8f0"
                    stroke="#d4e3d5"
                    transform="rotate(-8 392 104)"
                  />
                  <path
                    d="m370 115 14-20 14 12 15-23"
                    fill="none"
                    stroke="#4c947e"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  <rect
                    x="360"
                    y="281"
                    width="91"
                    height="91"
                    rx="23"
                    fill="#fff1e6"
                    stroke="#ead9c6"
                    transform="rotate(10 405 326)"
                  />
                  <path
                    d="m384 324 13 13 24-29"
                    fill="none"
                    stroke="#bb784b"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  <rect
                    x="82"
                    y="310"
                    width="92"
                    height="92"
                    rx="23"
                    fill="#edf4f4"
                    stroke="#d2e1e0"
                    transform="rotate(-10 128 355)"
                  />
                  <path
                    d="m111 339-11 14 11 12m33-26 11 14-11 12m-11-30-10 40"
                    fill="none"
                    stroke="#518b8d"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </g>
                <circle cx="276" cy="52" r="4" fill="#d49c73" />
                <circle cx="62" cy="254" r="4" fill="#82ae9b" />
                <circle cx="309" cy="390" r="3" fill="#a2cabb" />
              </svg>
            </button>
            <span className="art-label label-note">a note worth keeping</span>
            <span className="art-label label-data">a pattern to explore</span>
            <span className="art-label label-link">everything, connected.</span>
            <p className="art-bottom">
              <MousePointer2 size={12} />
              click to follow a different thought
            </p>
            <div className="thought-selector" role="group" aria-label="Explore an idea">
              {["Notes", "Data", "Tasks", "Code"].map((label, i) => (
                <button
                  key={label}
                  aria-pressed={orbit % 4 === i}
                  onClick={() => setOrbit((current) => current + ((i - (current % 4) + 4) % 4))}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="thought-caption" aria-live="polite">
              {
                [
                  "Catch a passing thought. Give it a home.",
                  "A small observation. A pattern worth following.",
                  "One little step closer to something good.",
                  "An idea you can take apart and make your own.",
                ][orbit % 4]
              }
            </p>
          </div>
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
          <div className="product-window">
            <div className="product-chrome">
              <div>
                <i />
                <i />
                <i />
              </div>
              <span>vellum / your space to think</span>
              <a href="/app">
                Open your canvas <ArrowUpRight size={13} />
              </a>
            </div>
            <img
              key={activeShot}
              onClick={() => lightbox.current?.showModal()}
              role="button"
              tabIndex={0}
              aria-label="Enlarge app screenshot"
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  lightbox.current?.showModal();
                }
              }}
              src={shots[activeShot].src}
              width="1440"
              height="900"
              loading="lazy"
              alt={`Actual Vellum app screenshot: ${shots[activeShot].label.toLowerCase()}`}
            />
            <div className="screenshot-caption">
              <span>
                <i />
                {shots[activeShot].label}
              </span>
              <p>{shots[activeShot].caption}</p>
              <small>Actual app capture</small>
            </div>
          </div>
          <div className="screenshot-tabs" role="tablist" aria-label="Explore the app">
            {(["canvas", "notes", "graphs"] as const).map((tab, i) => (
              <button
                key={tab}
                role="tab"
                aria-selected={activeShot === tab}
                onClick={() => setActiveShot(tab)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                    e.preventDefault();
                    const next = (i + (e.key === "ArrowRight" ? 1 : 2)) % 3;
                    setActiveShot((["canvas", "notes", "graphs"] as const)[next]!);
                    (e.currentTarget.parentElement?.children[next] as HTMLElement)?.focus();
                  }
                }}
              >
                <span>0{i + 1}</span>
                {tab === "canvas"
                  ? "The big picture"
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
                  <a
                    href="/demo"
                    target="_blank"
                    rel="noreferrer"
                    title="Open demo in a new tab"
                    aria-label="Open demo in a new tab"
                  >
                    <Maximize2 size={15} />
                  </a>
                </div>
              </div>
              {live ? (
                <iframe
                  name="vellum-guided-demo"
                  ref={iframe}
                  key={demoKey}
                  src={demoKey ? `/demo?reset=${demoKey}` : "/demo"}
                  title="Interactive Vellum demo"
                  sandbox="allow-scripts allow-same-origin"
                  referrerPolicy="same-origin"
                />
              ) : (
                <div className="demo-cover">
                  <img
                    src="/screenshots/canvas.png"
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
              <a href="/app">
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
              device, with JSON backups when you want to take it somewhere else.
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
                Light, dark & midnight themes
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
              <p>The same canvas. A place on your device.</p>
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
              <a className="site-button secondary" href="/app">
                Open the web app <ArrowUpRight size={16} />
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
          <a href="/app">
            Let’s make a little room <ArrowUpRight size={18} />
          </a>
        </section>
        <dialog
          className="screenshot-lightbox"
          ref={lightbox}
          onClick={(e) => {
            if (e.target === e.currentTarget) lightbox.current?.close();
          }}
        >
          <button
            autoFocus
            onClick={() => lightbox.current?.close()}
            aria-label="Close enlarged screenshot"
          >
            Close <Minus size={17} />
          </button>
          <img
            src={shots[activeShot].src}
            alt={`Enlarged actual Vellum app: ${shots[activeShot].label}`}
          />
          <p>Actual Vellum app · {shots[activeShot].label}</p>
        </dialog>
      </main>
    </SiteShell>
  );
}
