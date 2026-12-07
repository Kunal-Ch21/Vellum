/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useState } from "react";
import { FileText, ChartNoAxesCombined, Check, Code2, MousePointer2 } from "lucide-react";
import { LogoMark } from "./LogoMark";
const ideas = [
  {
    id: "notes",
    label: "Notes",
    Icon: FileText,
    path: "M224 203 C154 213 195 85 101 121",
    caption: "Catch a passing thought. Give it a home.",
  },
  {
    id: "data",
    label: "Data",
    Icon: ChartNoAxesCombined,
    path: "M278 194 C291 101 337 166 390 105",
    caption: "A small observation. A pattern worth following.",
  },
  {
    id: "tasks",
    label: "Tasks",
    Icon: Check,
    path: "M284 244 C365 217 309 342 404 326",
    caption: "One little step closer to something good.",
  },
  {
    id: "code",
    label: "Code",
    Icon: Code2,
    path: "M219 246 C150 252 211 375 129 355",
    caption: "An idea you can take apart and make your own.",
  },
] as const;
/** Fixed artwork: only the chosen node and its curved thread illuminate. */
export function IdeaConstellation() {
  const [selected, setSelected] = useState<string | null>(null);
  const [pulse, setPulse] = useState(0);
  const select = (id: string) => {
    setSelected(id);
    setPulse((value) => value + 1);
  };
  const current = ideas.find((idea) => idea.id === selected);
  return (
    <div className="hero-art">
      <div className="art-coordinate">01 / A SMALL UNIVERSE OF IDEAS</div>
      <div className="idea-orbit" role="group" aria-label="Interactive idea constellation">
        <svg className="constellation-art" viewBox="0 0 500 460" fill="none" aria-hidden="true">
          <ellipse cx="250" cy="234" rx="211" ry="181" className="constellation-guide" />
          <ellipse
            cx="250"
            cy="234"
            rx="230"
            ry="128"
            className="constellation-guide second-guide"
          />
          {ideas.map((idea) => (
            <g key={idea.id}>
              <path className="idea-thread" d={idea.path} />
              <path
                className={`idea-thread lit-thread ${selected === idea.id || selected === "vellum" ? "is-lit" : ""}`}
                d={idea.path}
              />
            </g>
          ))}
          <circle cx="276" cy="52" r="4" fill="#d49c73" />
          <circle cx="62" cy="254" r="4" fill="#82ae9b" />
          <circle cx="309" cy="412" r="3" fill="#a2cabb" />
        </svg>
        <button
          className={`idea-node idea-center ${selected === "vellum" ? "is-selected" : ""}`}
          aria-label="Illuminate Vellum icon"
          aria-pressed={selected === "vellum"}
          onClick={() => select("vellum")}
        >
          <LogoMark />
          {selected === "vellum" && <span className="node-ripple" key={pulse} />}
          <span className="node-pin" />
        </button>
        {ideas.map(({ id, label, Icon }) => (
          <button
            key={id}
            className={`idea-node idea-${id} ${selected === id ? "is-selected" : ""}`}
            aria-label={`Illuminate ${label} icon`}
            aria-pressed={selected === id}
            onClick={() => select(id)}
          >
            <Icon aria-hidden="true" strokeWidth={1.6} />
            {selected === id && <span className="node-ripple" key={pulse} />}
            <span className="node-hint">{label}</span>
          </button>
        ))}
      </div>
      <span className="art-label label-note">a note worth keeping</span>
      <span className="art-label label-data">a pattern to explore</span>
      <span className="art-label label-link">everything, connected.</span>
      <p className="art-bottom">
        <MousePointer2 size={12} />
        click an icon. follow its glow.
      </p>
      <div className="thought-selector" role="group" aria-label="Explore an idea">
        {ideas.map(({ id, label }) => (
          <button key={id} aria-pressed={selected === id} onClick={() => select(id)}>
            {label}
          </button>
        ))}
      </div>
      <p className="thought-caption" aria-live="polite">
        {current?.caption ??
          (selected === "vellum"
            ? "One little space. Everything, connected."
            : "A small universe, waiting for a spark.")}
      </p>
    </div>
  );
}
