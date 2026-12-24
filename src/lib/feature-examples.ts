import type { Block, ChartKind, Task, TableBlock, GraphBlock } from "@/types/board";
import { VERSION } from "@/lib/version";
import type { DiagramBlock, StructureKind } from "@/types/structured";
import { defaultAppearance } from "./structured";

/** Stable, synthetic fixtures: no user's notes, files, links or permissions. */
const pixel =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
export const exampleTable: TableBlock = {
  id: "sample-table",
  type: "table",
  name: "Orders",
  columns: [
    { id: "item", name: "Item", type: "text", options: [] },
    { id: "quantity", name: "Quantity", type: "number", options: [] },
    { id: "due", name: "Due", type: "date", options: [] },
    { id: "paid", name: "Paid", type: "check", options: [] },
    { id: "stage", name: "Stage", type: "select", options: ["Planned", "Ready"] },
    { id: "photo", name: "Photo", type: "image", options: [] },
    { id: "total", name: "Total", type: "function", options: [] },
  ],
  rows: [
    {
      id: "order-1",
      cells: {
        item: "Apples",
        quantity: "2",
        due: "2026-12-10",
        paid: "true",
        stage: "Ready",
        photo: pixel,
        total: "B1*rate",
      },
    },
    {
      id: "order-2",
      cells: {
        item: "Oranges",
        quantity: "4",
        due: "2026-12-11",
        paid: "",
        stage: "Planned",
        photo: "",
        total: "B2*rate",
      },
    },
  ],
  variables: [{ id: "rate-var", name: "rate", value: "3", min: 1, max: 10, step: 1, slider: true }],
};
export const examplePlot: GraphBlock = {
  id: "sample-function-plot",
  type: "graph",
  title: "Curve and table points",
  series: [
    {
      id: "parabola",
      expr: "a*x^2+b",
      color: "#2563eb",
      visible: true,
      kind: "function",
      variable: "x",
      showIntegral: true,
      integralFrom: "0",
      integralTo: "2",
      showDerivative: true,
      showSecondDerivative: false,
      derivOrder: 1,
      showKeyPoints: true,
      tableId: null,
      xColumnId: null,
      yColumnId: null,
    },
    {
      id: "order-points",
      expr: "",
      color: "#ea580c",
      visible: true,
      kind: "points",
      showIntegral: false,
      integralFrom: "0",
      integralTo: "1",
      tableId: "sample-table",
      xColumnId: "quantity",
      yColumnId: "total",
    },
  ],
  variables: [
    { id: "coefficient-a", name: "a", value: 1, min: -3, max: 3, step: 0.1 },
    { id: "offset-b", name: "b", value: 0, min: -5, max: 5, step: 0.5 },
  ],
  xMin: -3,
  xMax: 6,
  yMin: -5,
  yMax: 40,
  showGrid: true,
  interactionLocked: false,
  viewHeight: 360,
};
const chartKinds: ChartKind[] = [
  "bar",
  "hbar",
  "line",
  "area",
  "step",
  "scatter",
  "pie",
  "donut",
  "radar",
  "radial",
];
export function exampleDiagram(kind: StructureKind | "algorithm"): DiagramBlock {
  const b: DiagramBlock = {
    id: "sample-" + (kind === "graph" ? "node-graph" : kind),
    type: kind === "algorithm" ? "algorithm" : "structure",
    kind,
    title:
      kind === "graph"
        ? "Directed weighted node graph"
        : kind === "algorithm"
          ? "Decision algorithm"
          : kind,
    values: ["array", "stack", "queue", "linked-list"].includes(kind) ? ["A", "B", "C"] : [],
    matrix:
      kind === "matrix"
        ? [
            ["1", "2"],
            ["3", "4"],
          ]
        : [],
    entries:
      kind === "hash-table"
        ? [
            { id: "entry-a", key: "Ada", value: "92" },
            { id: "entry-b", key: "Sam", value: "95" },
          ]
        : [],
    nodes: [],
    edges: [],
    options: {
      indices: true,
      doubly: false,
      circular: false,
      directed: true,
      weights: false,
      buckets: 8,
      collision: "chaining",
      pointers: true,
    },
    width: 640,
    height: 420,
    appearance: defaultAppearance(kind),
  } as DiagramBlock;
  if (kind === "array") {
    b.options.variant = "fixed";
    b.options.capacity = 6;
    b.appearance!.items["value:1"] = {
      fill: "#fef3c7",
      stroke: "#92400e",
      text: "#451a03",
      scale: 1.1,
    };
  }
  if (kind === "matrix") b.options.variant = "square";
  if (kind === "stack") {
    b.options.variant = "bounded";
    b.options.capacity = 5;
  }
  if (kind === "queue") {
    b.values = ["A", "B", "HIDDEN", "D"];
    Object.assign(b.options, {
      queueType: "circular",
      capacity: 8,
      queueFront: 3,
      queueRear: 1,
      queueEmpty: false,
      queuePriorities: [0, 0, 0, 0],
    });
  }
  if (kind === "linked-list") {
    b.options.doubly = true;
    b.options.circular = true;
  }
  if (kind === "hash-table") b.options.collision = "linear";
  if (kind === "tree" || kind === "graph") {
    b.nodes = [
      { id: "n-root", label: "Root", x: 320, y: 70, parentId: null, shape: "process" },
      {
        id: "n-left",
        label: "Left",
        x: 190,
        y: 240,
        parentId: kind === "tree" ? "n-root" : null,
        shape: "process",
      },
      {
        id: "n-right",
        label: "Right",
        x: 450,
        y: 240,
        parentId: kind === "tree" ? "n-root" : null,
        shape: "process",
      },
    ];
    if (kind === "tree") b.options.variant = "binary";
    else {
      b.options.weights = true;
      b.edges = [
        { id: "edge-left", from: "n-root", to: "n-left", label: "4" },
        { id: "edge-right", from: "n-root", to: "n-right", label: "7" },
      ];
    }
  }
  if (kind === "algorithm") {
    b.nodes = [
      { id: "start", label: "Start", x: 110, y: 65, parentId: null, shape: "start" },
      { id: "input", label: "Read score", x: 310, y: 65, parentId: null, shape: "input" },
      { id: "decision", label: "score >= 50?", x: 310, y: 195, parentId: null, shape: "decision" },
      { id: "pass", label: "Pass", x: 140, y: 330, parentId: null, shape: "end" },
      { id: "retry", label: "Retry", x: 490, y: 330, parentId: null, shape: "end" },
    ];
    b.edges = [
      { id: "flow-1", from: "start", to: "input", label: "" },
      { id: "flow-2", from: "input", to: "decision", label: "" },
      { id: "flow-yes", from: "decision", to: "pass", label: "Yes" },
      { id: "flow-no", from: "decision", to: "retry", label: "No" },
    ];
  }
  return b;
}
export const exampleNote: Task = {
  id: "sample-all-features",
  title: "Vellum feature examples",
  status: "todo",
  priority: "medium",
  due: "",
  deleted: false,
  deletedAt: null,
  tags: [{ name: "Example", color: "#dbeafe", textColor: "#1e3a8a" }],
  blocks: [
    { id: "sample-heading", type: "heading", text: "Working feature examples" },
    {
      id: "sample-text",
      type: "text",
      text: "This is **bold**, *italic*, and a [safe web link](https://example.com).\n\nA Markdown pipe table here is only text: use a real table block for calculations.\n\n- First point\n- Second point",
    },
    {
      id: "sample-code",
      type: "code",
      language: "javascript",
      code: "const square = (x) => x * x;\nconsole.log(square(3));",
    },
    {
      id: "sample-image",
      type: "image",
      layout: "grid",
      caption: "Self-contained placeholder: replace the pixel with your own image.",
      images: [
        {
          id: "pixel-image",
          src: pixel,
          caption: "A one-pixel embedded PNG; no external download needed.",
        },
      ],
    },
    exampleTable,
    ...chartKinds.map(
      (kind) =>
        ({
          id: "sample-chart-" + kind,
          type: "chart",
          kind,
          title: kind + " chart",
          tableId: "sample-table",
          labelColumnId: kind === "scatter" ? "quantity" : "item",
          valueColumnId: "total",
        }) as Block,
    ),
    examplePlot,
    {
      id: "sample-checklist",
      type: "checklist",
      title: "Multiple-choice checklist",
      marker: "square",
      mode: "multiple",
      progress: true,
      strike: true,
      items: [
        { id: "check-1", text: "Read the example", checked: true },
        { id: "check-2", text: "Import a copy", checked: false },
      ],
    },
    {
      id: "sample-single-choice",
      type: "checklist",
      title: "Choose one",
      marker: "circle",
      mode: "single",
      progress: false,
      strike: false,
      items: [
        { id: "choice-1", text: "Option A", checked: true },
        { id: "choice-2", text: "Option B", checked: false },
      ],
    },
    ...(
      [
        "array",
        "matrix",
        "stack",
        "queue",
        "linked-list",
        "hash-table",
        "tree",
        "graph",
        "algorithm",
      ] as const
    ).map(exampleDiagram),
  ],
};
export const exampleCanvas = {
  version: "v6",
  board: {
    columnOrder: ["todo", "inprogress", "done"],
    columns: { todo: ["sample-note-a", "sample-note-b"], inprogress: [], done: [] },
    folders: [],
    noteOrder: ["sample-note-a", "sample-note-b"],
    tasks: {
      "sample-note-a": {
        id: "sample-note-a",
        title: "Project",
        status: "todo",
        priority: "medium",
        due: "",
        tags: [],
        deleted: false,
        deletedAt: null,
        blocks: [
          { id: "canvas-text-a", type: "text", text: "Next: [Research](#note=sample-note-b)" },
        ],
        pos: { x: 80, y: 100 },
        width: 360,
        height: 280,
      },
      "sample-note-b": {
        id: "sample-note-b",
        title: "Research",
        status: "todo",
        priority: "low",
        due: "",
        tags: [],
        deleted: false,
        deletedAt: null,
        blocks: [{ id: "canvas-text-b", type: "text", text: "Linked from Project." }],
        pos: { x: 600, y: 100 },
        width: 360,
        height: 280,
      },
    },
    edges: [
      {
        id: "project-to-research",
        source: "sample-note-a",
        target: "sample-note-b",
        sourceHandle: "s-right",
        targetHandle: "t-left",
      },
    ],
  },
};
const json = (value: unknown) => "```json\n" + JSON.stringify(value, null, 2) + "\n```\n";
export function featureExamplesMarkdown() {
  return `
## Worked examples for AI-generated notes

These examples are synthetic, complete schema examples for Vellum ${VERSION}. They are not screenshots or personal data. For the supported features below, an AI can use these directly instead of asking you to upload a sample of each feature. If an AI cannot produce attachments, it can return the JSON in a code block; you can save it as UTF-8 with the stated extension.

### Start here: instructions to give another AI

> Use the Vellum examples below as the schema reference. Generate a new native .nlm note, not Markdown renamed to .nlm. Keep the envelope format vellum-note and schema version 1; ${VERSION} is the app version, not the file schema version. Use the exact block type names and required fields. Use real table/chart/graph blocks, not screenshots, ASCII pictures or Markdown tables when I ask for interactive features. Generate unique IDs and update all references together. Keep existing rich blocks when editing. Do not request another sample for a feature already demonstrated here. Ask only for missing content/data or an unsupported feature. Return the actual UTF-8 .nlm attachment when possible, otherwise valid JSON with saving instructions. Do not claim that importing, saving or testing happened unless it actually did.

### Quick map: which block to use

| Request | Native block | Example ID |
| --- | --- | --- |
| Rich Markdown paragraphs / links / lists | text | sample-text |
| Standalone heading | heading | sample-heading |
| Highlighted source code | code | sample-code |
| Images and captions | image | sample-image |
| Editable spreadsheet with formulas | table | sample-table |
| Data chart from a table | chart | sample-chart-bar and the other nine chart blocks |
| Formula plot or numeric table points | graph | sample-function-plot |
| Tick several / choose one | checklist | sample-checklist / sample-single-choice |
| Array, matrix, stack, queue, linked list, hash table, tree, node graph | structure + kind | sample-array through sample-node-graph |
| Flowchart / Algorithm | algorithm, kind algorithm | sample-algorithm |
| Connected note cards on the main Canvas | board.tasks + board.edges in a collection | Separate Canvas example below |

**Three different graph concepts:** a chart reads an existing table; type graph plots equations or table points; type structure with kind graph draws nodes/edges. None is a replacement for another. Connections between whole note cards belong to board.edges, not a block's edges.

### Tables: exact cell and formula conventions

The Orders table below includes all seven column types. Columns are ordered A=Item, B=Quantity, C=Due, D=Paid, E=Stage, F=Photo, G=Total. Rows are 1-based in formulas. IDs are strings, but formula coordinates use column positions and row positions, not IDs or column names.

- row.cells keys are column IDs, not names, numbers or A/B/C letters. Cell values are strings, including numbers, dates and formulas.
- Checkbox values are "true" for checked and "" for unchecked, not JSON booleans.
- Select columns store allowed choices in column.options and the chosen string in each cell. Every column includes options, even when it is [].
- Date cells use YYYY-MM-DD. Empty cells use "".
- Function-column cells can omit the initial equals sign: B1*rate and B2*rate. The variable rate is the string "3", so Total should show 6 and 12.
- In an ordinary number cell, start a formula with =, for example =SUM(B1:B2). A function column automatically treats its content as a formula.
- Table variables include id, name, value (string), min, max, step and slider. Change rate's slider to change both totals and linked charts/points.
- The image-column sample is a one-pixel PNG data URI. Replace it with a real embedded image when needed; do not pretend this pixel is a meaningful photograph.

### Charts: reference the table; do not duplicate its rows

All ten supported kinds are demonstrated: bar, hbar, line, area, step, scatter, pie, donut, radar, radial. Every chart references tableId, labelColumnId and valueColumnId in the SAME note. For example, sample-chart-bar uses sample-table / item / total. Scatter uses numeric quantity / total. A deleted or mismatched table/column ID breaks the link. Use positive values for pie/donut/radial examples.

### Function graphs and table points

sample-function-plot contains a*x^2+b and a points series. a and b are numeric graph variables with sliders; these are separate from table variables such as rate. x is the horizontal variable. The points series reads quantity and total from sample-table, giving (2,6) and (4,12). Keep expr as a string even for a points series (the example uses an empty string). Bounds satisfy xMin<xMax and yMin<yMax. Integral bounds are strings; graph-variable values are numbers. The example turns on a first derivative, key points and the shaded integral from 0 to 2; it does not execute a general programming language.

### Checklists and structure/Algorithm conventions

- Checklists use item.checked booleans. Single selection allows at most one checked item. Markers: square, circle, star, diamond, heart, hexagon, triangle, flag.
- Every structure/Algorithm example includes values, matrix, entries, nodes, edges, options, width and height. Keep unused collections as [] rather than deleting required fields or putting their content in text.
- For tree blocks, parentId defines the tree; use one root with parentId:null, existing parent IDs, no cycles, and at most two children in binary mode. The sample leaves edges empty because tree connections are derived from parentId.
- For node-graph/Algorithm blocks, edges use from and to node IDs (NOT source/target). Node x/y are numbers inside the canvas; these 640×420 examples keep centers at least 65 pixels from left/right and 35 from top/bottom.
- Algorithm node shapes: process, decision, start, end, input, note. Edge labels such as Yes/No label branches. A flowchart is a diagram, not executable code.
- Queue indices are zero-based. The circular sample stores [A,B,HIDDEN,D] and selects Front=3, Rear=1, so the visible order is D → A → B. HIDDEN remains stored but is not drawn. capacity:8 allocates no blank cells. queueEmpty:true means no active items; [] is the simplest newly created empty queue.
- appearance controls global size/colors. appearance.items["value:1"] styles an array/list/queue/stack position; node styles use their node IDs, matrix styles use "cell:row:column" with zero-based positions, and hash-entry styles use entry IDs. Colors are six-digit hex. Do not add styles for IDs that do not exist.

### Complete all-features .nlm sample

Copy ONLY the JSON in the next code block into a file named Vellum-feature-examples.nlm and import it with Vellum's upload/import control. It includes the table, every chart kind, a formula plot plus table points, two checklists, all eight structure kinds, and an Algorithm. The image is a placeholder pixel. No internet or extra sample file is needed for the data. This is a teaching fixture: keep only the blocks you need in a generated note, together with their dependencies. It does not automatically appear in your workspace merely by reading this Markdown.

${json({ format: "vellum-note", version: 1, note: exampleNote })}
### Variants: modify the matching example, not the file envelope

These are editing recipes, NOT complete files. Start with the full matching block above and adjust its options/data:

| Feature | Valid settings and additional rules |
| --- | --- |
| Array | options.variant standard or fixed; fixed capacity >= stored value count, <=150. |
| Matrix | options.variant standard or square; square means equal row/column counts, rectangular rows must have equal lengths. |
| Stack | options.variant standard or bounded; bounded capacity >= stored values. Last value is Top. |
| Queue | options.queueType linear, circular, deque or priority. Only circular/deque can have Front>Rear for a wrapped range. Set Front/Rear to existing indices and queueEmpty:false for a nonempty range. |
| Priority queue | Start with values ["High","Low"], queueType:"priority", queueFront:0, queueRear:1, queueEmpty:false, queuePriorities:[1,5], priorityOrder:"min". The active values are already in serving order: High first in min mode. Preserve each value's priority when reordering; do not assume import sorts arbitrary input automatically. Use "max" with descending priorities for larger priorities first. |
| Linked list | doubly:false,circular:false = singly; true,false = doubly; false,true = circular singly; true,true = circular doubly. |
| Hash table | options.collision chaining, linear, quadratic or double. buckets is 1–32. Open addressing must have a reachable free bucket for every entry; quadratic can fail even if some buckets are empty. Increase buckets/change strategy rather than silently dropping entries. |
| Tree | options.variant standard or binary; parentId relationships must remain valid. |
| Node graph | options.directed true/false; weights true displays edge.label. Weights are labels, not a separate invented edge.weight field. |

All counts are bounded by the app: values/entries150, checklist items500, matrix20×20, nodes100, edges250; diagram width320–1200 and height240–800. Use global scale0.6–1.5, spacing8–40, fontSize10–28, lineWidth1–5, displayWidth30–100. More content should be split into notes instead of exceeding limits.

### Main Canvas: two connected notes, not a diagram block

Copy the following JSON to Vellum-canvas-example.json and upload/import it as a legacy JSON collection. It is NOT an .nlm file and NOT a ZIP .vlm archive. It demonstrates two note cards, a directed connection and a note mention. Import is additive; Vellum remaps colliding IDs and references. Collection import creates a new top-level folder. Keep this separate from the all-features .nlm above.

- board.tasks is an object keyed by note ID; every task.id matches its key.
- board.edges uses source/target note IDs; optional source handles are s-left/s-right/s-top/s-bottom and target handles are t-left/t-right/t-top/t-bottom. Omit both to let the app use its defaults. These are different from a structure's from/to edges.
- pos, width and height describe the WHOLE note card on Canvas, not a graph's plotting bounds.
- A text mention looks like [Research](#note=sample-note-b). Encode special characters in target IDs when needed.
- This sample omits config so your current settings remain unchanged.

${json(exampleCanvas)}
### AI validation and common mistakes checklist

1. Parse the output as JSON: double quotes, no comments, no trailing commas, no undefined, no ellipses, no surrounding Markdown fences inside the actual file.
2. Keep the .nlm envelope as {format:"vellum-note",version:1,note:{...}} and all required note metadata from the full example. Use new unique IDs for NEW notes/blocks; preserve IDs for edits and update references consistently.
3. Verify all chart/points table and column IDs exist in the same note; if you keep a linked chart, keep its table too. A text block containing a pipe table does not create an interactive spreadsheet.
4. Do not put JavaScript functions in formula fields. Use the calculation-function reference elsewhere in this guide. Separate graph variable numbers from table cell/variable strings.
5. Distinguish type:"graph" (formula plot), type:"structure",kind:"graph" (node graph), and board.edges (connected note cards). Do not merge these schemas.
6. Preserve valid graph/tree/Algorithm geometry and references. Do not invent a block type named flowchart, array, queue, spreadsheet or plot: use the exact types above.
7. For multiple native notes, create separate .nlm files or the supported JSON collection example; do not concatenate note JSON documents. A .vlm ZIP archive has a manifest/assets structure and cannot be made by renaming plain JSON to .vlm. Use Vellum to export a real .vlm.
8. A saved .md file is a readable guide. Merely renaming it .nlm/.docx/.pdf does not convert it. Word/PDF/HTML are exports; use the native JSON examples for editable rich content.
9. Imported copies use upload-time creation dates and appear at the top of Manual order. Re-importing is additive, NOT an in-place overwrite of an existing note.
10. Original-file access permissions, local filesystem handles, live URLs and a user's private images cannot be supplied by an AI without actual user input. Ask for those specific missing resources when needed; do not invent them. Static charts/tables/graphs and the synthetic examples here do not require such permissions.
`;
}
