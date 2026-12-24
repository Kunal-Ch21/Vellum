/**
 * Hand-drawn product graphics. They are built from HTML and SVG, so they stay sharp at any size;
 * every measure scales with the width of the graphic (cqw), so phones see the same picture.
 */
import "./bold.css";

const lines = (count: number) =>
  Array.from({ length: count }, (_, i) => <i className="g-line" key={i} />);

export function HeroArt() {
  return (
    <div className="g g-hero" role="img" aria-label="Notes, a chart, a checklist and code, linked">
      {/* Phones stack the cards differently, so they get their own set of lines. */}
      <svg className="g-narrow" viewBox="0 0 100 112" aria-hidden="true">
        {[
          "M40 52 C24 48 20 40 22 22",
          "M62 52 C78 48 80 40 78 18",
          "M40 68 C24 72 20 80 22 98",
          "M62 68 C78 72 80 80 78 98",
        ].map((d) => (
          <path key={d} className="g-draw" pathLength={1} d={d} />
        ))}
      </svg>
      <svg className="g-wide" viewBox="0 0 1000 480" aria-hidden="true">
        <path className="g-draw" pathLength={1} d="M230 150 C330 150 320 240 400 240" />
        <path className="g-draw" pathLength={1} d="M600 240 C680 240 670 120 750 120" />
        <path className="g-draw" pathLength={1} d="M600 270 C690 270 660 370 760 370" />
        <path className="g-draw" pathLength={1} d="M400 270 C310 270 330 380 250 380" />
      </svg>
      <div className="g-card g-main">
        <b>Big idea</b>
        {lines(3)}
        <div className="g-pills">
          <span>plan</span>
          <span>draft</span>
          <span>ship</span>
        </div>
      </div>
      <div className="g-card g-a">
        <b>Today</b>
        <p data-done>Sketch it</p>
        <p data-done>Link it</p>
        <p>Build it</p>
      </div>
      <div className="g-card g-b">
        <b>Growth</b>
        <div className="g-bars">
          {[34, 52, 46, 74, 96].map((h) => (
            <i key={h} style={{ height: `${h}%` }} />
          ))}
        </div>
      </div>
      <div className="g-card g-c g-dark">
        <code>
          <em>for</em> idea <em>in</em> mind:
          <br />
          &nbsp;&nbsp;keep(idea)
        </code>
      </div>
      <div className="g-card g-d g-sun">
        <b>✦ Ask AI</b>
        <p>Make this clearer</p>
      </div>
    </div>
  );
}

export function AiArt() {
  return (
    <div
      className="g g-ai"
      role="img"
      aria-label="A rushed paragraph turns into a designed note with a table, chart and checklist"
    >
      <div className="g-card g-rough">
        <b>rough notes</b>
        <p>
          water heats up evaporates then clouds (condensation) then rain… ice holds 69% of fresh
          water, ground 30, rivers 1… revise!! draw diagram
        </p>
      </div>
      <div className="g-ask">
        <span>✦ Turn this into a revision page</span>
        <i>↑</i>
      </div>
      <div className="g-page">
        <h4>The water cycle</h4>
        <div className="g-flow">
          {["Evaporate", "Condense", "Rain", "Collect"].map((s) => (
            <span key={s}>{s}</span>
          ))}
        </div>
        <div className="g-split">
          <div className="g-donut">
            <span>69%</span>
          </div>
          <ul className="g-key">
            <li>Ice 69</li>
            <li>Ground 30</li>
            <li>Rivers 1</li>
          </ul>
        </div>
        <p data-done>Draw the diagram</p>
        <p>Practise 2 questions</p>
        <div className="g-apply">Apply ✓</div>
      </div>
    </div>
  );
}

export function CanvasArt() {
  const nodes = [
    ["Trip to Hampi", "3 days · ₹8k", "n1"],
    ["Sunrise", "Matanga hill", "n2"],
    ["Budget", "stay · food", "n3"],
    ["Pack", "shoes, cap", "n4"],
    ["Temples", "Vittala first", "n5"],
  ] as const;
  return (
    <div className="g g-canvas" role="img" aria-label="Five notes joined by links on a canvas">
      <svg viewBox="0 0 1000 620" aria-hidden="true">
        {[
          "M500 310 C380 310 350 130 250 130",
          "M500 310 C640 310 650 120 750 120",
          "M500 310 C380 310 350 500 260 500",
          "M500 310 C630 310 650 480 760 480",
        ].map((d) => (
          <path key={d} className="g-draw" pathLength={1} d={d} />
        ))}
      </svg>
      {nodes.map(([title, text, spot]) => (
        <div key={title} className={`g-card g-node g-${spot}`}>
          <b>{title}</b>
          <p>{text}</p>
        </div>
      ))}
      <span className="g-cursor">
        ➤<small>you</small>
      </span>
    </div>
  );
}

export function PlotArt() {
  return (
    <div className="g g-plot" role="img" aria-label="A plotted curve and a bar chart">
      <div className="g-card g-curve">
        <code>y = x − x²/20</code>
        <svg viewBox="0 0 400 220" aria-hidden="true">
          {[40, 90, 140].map((y) => (
            <line key={y} x1="10" x2="390" y1={y} y2={y} />
          ))}
          <path className="g-draw" pathLength={1} d="M14 200 Q200 -150 386 200" />
          <circle cx="200" cy="25" r="9" />
        </svg>
        <div className="g-slider">
          v <i />
        </div>
      </div>
      <div className="g-card g-chart">
        <b>Plant height</b>
        <div className="g-bars">
          {[95, 55, 42, 68].map((h) => (
            <i key={h} style={{ height: `${h}%` }} />
          ))}
        </div>
      </div>
      <div className="g-card g-sum">
        <small>TOTAL</small>
        <b>₹ 8,200</b>
      </div>
    </div>
  );
}

export function BuildArt() {
  return (
    <div className="g g-build" role="img" aria-label="Highlighted code beside a flowchart">
      <div className="g-card g-dark g-editor">
        <small>● ● ● &nbsp;stack.py</small>
        <code>
          stack = []
          <br />
          stack.append(<u>3</u>)
          <br />
          stack.append(<u>7</u>)
          <br />
          <em>print</em>(stack.pop())
          <br />
          <s># → 7</s>
        </code>
      </div>
      <div className="g-steps">
        <span>Push</span>
        <span data-shape="if">Empty?</span>
        <span>Pop</span>
        <span data-shape="end">Done</span>
      </div>
    </div>
  );
}

export function ToolsArt() {
  return (
    <div className="g g-tools" role="img" aria-label="Built-in tools that work without internet">
      {[
        ["≡", "Summarise"],
        ["?", "Quiz me"],
        ["▣", "Flashcards"],
        ["#", "Tag notes"],
        ["✓", "Checklist"],
        ["↕", "Sort"],
        ["✂", "Tidy up"],
        ["∑", "Statistics"],
        ["⌕", "Find"],
      ].map(([icon, name]) => (
        <div className="g-card" key={name}>
          <i>{icon}</i>
          <b>{name}</b>
        </div>
      ))}
      <span className="g-offline">✈ Works offline</span>
    </div>
  );
}
