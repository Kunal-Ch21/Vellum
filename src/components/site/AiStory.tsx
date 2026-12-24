import { useEffect, useRef, useState } from "react";
import { Bot, Cpu, ClipboardPaste, KeyRound, Pause, Play } from "lucide-react";
import { VERSION } from "@/lib/version";
import "./showcase.css";

const STEP_MS = 4800;
const steps = [
  {
    name: "Ask",
    title: "Say what you want, in your own words",
    text: "Start from a rushed paragraph, a whole folder or a blank note. No prompt tricks needed.",
    images: [],
  },
  {
    name: "Watch",
    title: "See exactly what is sent",
    text: "Every step is listed: which notes were read, how many tokens went out, and the text itself if you want to check it.",
    images: [["story-think", "The steps AI Mode took, including which note was sent"]],
  },
  {
    name: "Review",
    title: "Approve it block by block",
    text: "The proposal arrives as real tables, charts and checklists. Untick anything you do not want. Nothing changes until you press Apply.",
    images: [["story-preview", "A proposed table with an Include this block tick box"]],
  },
  {
    name: "Done",
    title: "A note you would actually revise from",
    text: "Headings, a table, a chart and a checklist, all still editable by hand. One Undo takes it back.",
    images: [["focus-after", "The redesigned revision note"]],
  },
] as const;
const request = "Make this a clean revision page with a table, chart and checklist";

export function AiStory({ screenshot }: { screenshot: (name: string) => string }) {
  const root = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) setPaused(true);
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setSeen(!!entry?.isIntersecting), {
      threshold: 0.3,
    });
    observer.observe(root.current!);
    return () => observer.disconnect();
  }, []);
  const running = seen && !paused;
  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setStep((s) => (s + 1) % steps.length), STEP_MS);
    return () => clearTimeout(timer);
  }, [running, step]);
  const current = steps[step]!;
  return (
    <section className="site-section ai-section" id="ai">
      <div data-reveal className="ai-head">
        <p className="site-eyebrow">AI MODE · NEW IN {VERSION}</p>
        <h2>
          Messy thought in.
          <br />
          <em>Designed note out.</em>
        </h2>
        <p className="ai-intro">
          Connect the AI you like. It turns rough writing into structured pages, explains, quizzes,
          summarises and reorganises your notes, and shows you every change before it happens.
        </p>
      </div>
      <div className="ai-story" data-reveal ref={root} data-running={running}>
        <ol>
          {steps.map((s, i) => (
            <li key={s.name}>
              <button
                type="button"
                aria-pressed={i === step}
                onClick={() => {
                  setStep(i);
                  setPaused(true);
                }}
              >
                <b>{i + 1}</b>
                <span>
                  <strong>{s.title}</strong>
                  <small>{s.text}</small>
                </span>
                {i === step && (
                  <i className="ai-timer" style={{ animationDuration: `${STEP_MS}ms` }} />
                )}
              </button>
            </li>
          ))}
        </ol>
        <div className="ai-stage" data-step={step}>
          <div className="ai-stage-image" key={step}>
            {step === 0 && (
              <blockquote>
                <small>Water cycle, rough notes</small>
                Sun heats water in seas and lakes, it evaporates, rises, cools and condenses into
                clouds, then falls as rain or snow… of all fresh water, ice holds about 69 percent,
                groundwater 30… remember to revise evaporation vs transpiration, draw the diagram,
                practise 2 questions.
              </blockquote>
            )}
            {current.images.map(([name, alt]) => (
              <img key={name} src={screenshot(name)} alt={alt} decoding="async" />
            ))}
          </div>
          {step === 0 && (
            <p className="ai-type" key="ask">
              <Bot size={18} />
              <span style={{ "--chars": request.length } as React.CSSProperties}>{request}</span>
            </p>
          )}
          <button
            type="button"
            className="ai-pause"
            aria-label={paused ? "Play the AI walkthrough" : "Pause the AI walkthrough"}
            onClick={() => setPaused(!paused)}
          >
            {paused ? <Play size={14} /> : <Pause size={14} />}
          </button>
        </div>
      </div>
      <p className="ai-sample" data-reveal>
        Real app captures. The reply shown is a prepared sample, so results from your AI will
        differ.
      </p>
      <ul className="ai-can" data-reveal>
        {[
          ["Design", "Turn a wall of text into headings, tables, charts, diagrams and checklists."],
          ["Study", "Quizzes with hidden answers, flashcards, summaries and plain explanations."],
          ["Organise", "Tags, titles, folders, due dates and links between related notes."],
          ["Ask", "Question the note you are reading, or several notes at once, with /ai."],
        ].map(([title, text]) => (
          <li key={title}>
            <strong>{title}</strong>
            <p>{text}</p>
          </li>
        ))}
      </ul>
      <div className="ai-sources" data-reveal>
        <span>
          <KeyRound size={16} /> Any AI service, with your own key
        </span>
        <span>
          <Cpu size={16} /> A model running on your computer
        </span>
        <span>
          <ClipboardPaste size={16} /> No key? Manual AI: copy, paste, preview
        </span>
      </div>
    </section>
  );
}

const inside = [
  [
    "focus-canvas",
    "Canvas",
    "Arrange notes in space and draw links, so a project reads like a map.",
    "wide",
  ],
  [
    "focus-graph",
    "Function plotter",
    "Type an expression, move the variables and watch the curve answer.",
    "",
  ],
  [
    "focus-chart",
    "Charts from tables",
    "Ten chart styles that redraw as you edit the numbers.",
    "",
  ],
  ["focus-flow", "Diagrams", "Flowcharts for decisions, routines and algorithms.", "tall"],
  ["focus-code", "Code blocks", "Highlighted and copyable, right beside your explanation.", ""],
  [
    "focus-donut",
    "Shares at a glance",
    "Donut and pie views for anything that adds up to a whole.",
    "",
  ],
  [
    "focus-tools",
    "On-device tools",
    "Summaries, flashcards, tidy-ups and more that need no AI service at all.",
    "wide",
  ],
] as const;

export function Inside({ screenshot }: { screenshot: (name: string) => string }) {
  return (
    <section className="site-section inside-section" id="inside">
      <div className="section-heading">
        <div>
          <p className="site-eyebrow">INSIDE ONE NOTE</p>
          <h2>
            Look closer.
            <br />
            <em>There is a lot in here.</em>
          </h2>
        </div>
        <p>Each picture is the real thing, cropped to the part worth seeing.</p>
      </div>
      <div className="inside-grid">
        {inside.map(([name, title, text, shape]) => (
          <figure key={name} data-reveal data-shape={shape} data-name={name}>
            <div>
              <img
                src={screenshot(name)}
                alt={`${title} in Vellum`}
                loading="lazy"
                decoding="async"
              />
            </div>
            <figcaption>
              <strong>{title}</strong>
              {text}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
