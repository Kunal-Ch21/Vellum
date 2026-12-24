import { VERSION } from "@/lib/version";
import { AiArt, BuildArt, CanvasArt, PlotArt, ToolsArt } from "./Graphics";

const panels = [
  {
    id: "ai",
    tone: "violet",
    kicker: `AI MODE · NEW IN ${VERSION}`,
    title: ["Messy in.", "Designed out."],
    text: "Connect the AI you like. It redesigns, explains, quizzes and reorganises your notes, and shows every change before anything happens.",
    points: ["Preview, then Apply", "One-tap Undo", "Your key, a local model, or Manual AI"],
    Art: AiArt,
  },
  {
    id: "canvas",
    tone: "coral",
    kicker: "CANVAS",
    title: ["Think", "sideways."],
    text: "Drop notes anywhere, pull a line between them and watch a plan take shape.",
    points: ["Drag and resize", "Link anything", "Folders when you want order"],
    Art: CanvasArt,
  },
  {
    id: "graphs",
    tone: "cobalt",
    kicker: "GRAPHS · CHARTS · TABLES",
    title: ["Numbers", "that move."],
    text: "Type a formula and see its curve. Fill a table and get a chart that keeps up with every edit.",
    points: ["Function plotter", "Ten chart styles", "Formula tables"],
    Art: PlotArt,
  },
  {
    id: "build",
    tone: "sun",
    kicker: "CODE · DIAGRAMS",
    title: ["Show how", "it works."],
    text: "Highlighted code and flowcharts live in the same note as your explanation.",
    points: ["Syntax colours", "Flowcharts", "Copy in one tap"],
    Art: BuildArt,
  },
  {
    id: "tools",
    tone: "mint",
    kicker: "BUILT IN · NO AI SERVICE NEEDED",
    title: ["No signal?", "No problem."],
    text: "Summaries, quizzes, flashcards and tidy-ups run on your device, and your notes stay there.",
    points: ["Offline", "No account", "Nothing sent anywhere"],
    Art: ToolsArt,
  },
] as const;

export function BoldPanels() {
  return (
    <>
      {panels.map(({ id, tone, kicker, title, text, points, Art }) => (
        <section key={id} id={id} className="bold" data-tone={tone}>
          <div className="bold-inner">
            <div className="bold-copy" data-reveal>
              <span>{kicker}</span>
              <h2>
                {title[0]}
                <br />
                {title[1]}
              </h2>
              <p>{text}</p>
              <ul>
                {points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </div>
            <div className="bold-art" data-reveal>
              <Art />
            </div>
          </div>
        </section>
      ))}
    </>
  );
}
