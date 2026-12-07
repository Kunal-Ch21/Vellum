/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import type { Board, Block, Task, Tag } from "@/types/board";
const idea: Tag = { name: "IDEAS", color: "#e1eee5", textColor: "#376d50" },
  research: Tag = { name: "RESEARCH", color: "#e4ecf7", textColor: "#476c9d" },
  life: Tag = { name: "PERSONAL", color: "#f5e8d7", textColor: "#936439" };
const task = (
  id: string,
  title: string,
  status: Task["status"],
  pos: { x: number; y: number },
  blocks: Block[],
  tags: Tag[],
  priority: Task["priority"] = "medium",
): Task => ({
  id,
  title,
  status,
  pos,
  blocks,
  tags,
  priority,
  due: "",
  deleted: false,
  deletedAt: null,
  width: 290,
  height: 235,
});
const data: Block = {
  id: "sample-table",
  type: "table",
  name: "Little experiments, real progress",
  columns: [
    { id: "week", name: "Week", type: "text", options: [] },
    { id: "pages", name: "Pages read", type: "number", options: [] },
    { id: "notes", name: "Notes made", type: "number", options: [] },
  ],
  rows: [
    ["Week 1", "24", "6"],
    ["Week 2", "38", "9"],
    ["Week 3", "31", "8"],
    ["Week 4", "52", "14"],
  ].map((row, i) => ({
    id: `sample-row-${i}`,
    cells: { week: row[0]!, pages: row[1]!, notes: row[2]! },
  })),
  variables: [],
};
const tasks = [
  task(
    "welcome",
    "A little room for big ideas",
    "inprogress",
    { x: 0, y: 20 },
    [
      { id: "h1", type: "heading", text: "Start anywhere. See where it goes." },
      {
        id: "p1",
        type: "text",
        text: "Welcome to **Vellum** — a canvas for the things on your mind.\n\nMove cards around. Draw a connection from one handle to another. Click a title to read the whole story.\n\nThis sample board is separate from your real workspace. Make a mess. That’s what it’s here for.",
      },
      {
        id: "c1",
        type: "code",
        language: "python",
        code: 'def a_little_progress(ideas):\n    for idea in ideas:\n        explore(idea)\n        connect_the_dots()\n    return "something worth keeping"',
      },
    ],
    [idea],
  ),
  task(
    "reading",
    "Notes from the reading corner",
    "todo",
    { x: 360, y: -50 },
    [
      { id: "h2", type: "heading", text: "Small observations add up." },
      {
        id: "p2",
        type: "text",
        text: "A good notebook isn’t a museum of perfect thoughts. It’s a workshop.\n\n- Follow your curiosity\n- Leave room for questions\n- Come back to the ideas that stay with you\n\n**This month:** read a little, notice a little, make something.",
      },
      data,
      {
        id: "sample-chart",
        type: "chart",
        kind: "bar",
        title: "A month of small discoveries",
        tableId: "sample-table",
        labelColumnId: "week",
        valueColumnId: "pages",
      },
    ],
    [life, research],
    "low",
  ),
  task(
    "curves",
    "What does curiosity look like?",
    "inprogress",
    { x: 710, y: 90 },
    [
      { id: "h3", type: "heading", text: "A question you can play with." },
      {
        id: "p3",
        type: "text",
        text: "Start with a wave. Change the amplitude. Plot a derivative, shade an integral, and watch a pattern emerge.\n\nOpen **Edit note** to try the graph tools.",
      },
      {
        id: "sample-graph",
        type: "graph",
        title: "Waves of curiosity",
        series: [
          {
            id: "wave",
            expr: "a*sin(x)",
            color: "#258675",
            visible: true,
            kind: "function",
            showIntegral: true,
            integralFrom: "0",
            integralTo: "pi",
            showDerivative: true,
            tableId: null,
            xColumnId: null,
            yColumnId: null,
          },
          {
            id: "cosine",
            expr: "cos(x)",
            color: "#c88f68",
            visible: true,
            kind: "function",
            showIntegral: false,
            integralFrom: "-1",
            integralTo: "1",
            tableId: null,
            xColumnId: null,
            yColumnId: null,
          },
        ],
        variables: [{ id: "amplitude", name: "a", value: 1.5, min: 0, max: 3, step: 0.1 }],
        xMin: -7,
        xMax: 7,
        yMin: -3,
        yMax: 3,
        showGrid: true,
        viewHeight: 380,
      },
    ],
    [research],
    "high",
  ),
  task(
    "weekend",
    "Make something just because",
    "todo",
    { x: 120, y: 350 },
    [
      {
        id: "p4",
        type: "text",
        text: "Take a walk without a destination.\nSketch a room you want to be in.\nBuild a tiny thing that makes you smile.\n\nNot everything needs to be productive.",
      },
    ],
    [life],
    "low",
  ),
  task(
    "ship",
    "Keep the good bits",
    "done",
    { x: 530, y: 390 },
    [
      {
        id: "p5",
        type: "text",
        text: "The best part of an idea is what happens next.\n\nConnect related cards, add a tag, change a status. When the board matters, **export a backup**. It’s yours to take with you.",
      },
    ],
    [idea],
  ),
];
export const DEMO_BOARD: Board = {
  columnOrder: ["todo", "inprogress", "done"],
  columns: { todo: ["reading", "weekend"], inprogress: ["welcome", "curves"], done: ["ship"] },
  tasks: Object.fromEntries(tasks.map((t) => [t.id, t])),
  edges: [
    {
      id: "edge-a",
      source: "welcome",
      target: "reading",
      sourceHandle: "s-right",
      targetHandle: "t-left",
    },
    {
      id: "edge-b",
      source: "reading",
      target: "curves",
      sourceHandle: "s-right",
      targetHandle: "t-left",
    },
    {
      id: "edge-c",
      source: "welcome",
      target: "weekend",
      sourceHandle: "s-bottom",
      targetHandle: "t-top",
    },
    {
      id: "edge-d",
      source: "reading",
      target: "ship",
      sourceHandle: "s-bottom",
      targetHandle: "t-top",
    },
  ],
};
export const isDemo = () => typeof window !== "undefined" && window.location.pathname === "/demo";

/** The showcase follows website theme, never the private app's preference. */
export function websiteDemoTheme(): "light" | "dark" {
  try {
    return localStorage.getItem("vellum-site-theme") === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}
