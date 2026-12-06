import {
  Blocks,
  Database,
  Keyboard,
  ListChecks,
  Palette,
  Printer,
  Sigma,
  Smartphone,
  Table2,
  Type,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { FUNCTION_CATEGORIES, FUNCTION_DOCS } from "@/lib/mathexpr";
import { DEFAULT_SHORTCUTS, SHORTCUT_ACTIONS } from "@/lib/shortcuts";
import type { Config } from "@/types/board";
import { Modal } from "./Modal";

interface HelpModalProps {
  onClose: () => void;
  config?: Config;
}

const DESKTOP_TIPS = [
  ["Drag a card", "Move it between columns or reorder it inside a column"],
  ["Right-click a card", "Open actions to expand, edit, move or delete it"],
  ["Double-click a card", "Open the same task actions without right-clicking"],
  ["Click a task title", "Open the full-screen task view"],
  ["Edit / Delete", "Use the buttons at the bottom of a card for quick changes"],
  ["Drag a dialog corner", "Resize a non-fullscreen dialog; its size is remembered on this device"],
  ["Click outside or press Esc", "Close most dialogs and menus; task edits ask before discarding changes"],
];

const MOBILE_TIPS = [
  ["Scroll the board", "Todo, In Progress and Done stack vertically"],
  ["Scroll inside a list", "Each list scrolls independently"],
  ["Move a task", "Open its actions to send it to another column"],
  ["Double-tap a card", "Open actions to expand, edit, move or delete it"],
  ["Move from task actions", "Send a task to another column without dragging"],
  ["Tap a task title or Read more…", "Open the full-screen task view"],
  ["Tap a tag", "Filter by it, change its colors or remove it from that task"],
];

const BOARD_TIPS = [
  ["Create a task", "Use + New task, enter a title, and optionally add a due date, tags or content"],
  ["Find tasks", "Search titles, tags and notes, or filter by priority and several tags at once"],
  ["Active filters", "Remove individual tag chips or use Clear filters to show everything again"],
  ["Card details", "Priority, due date, tags and a preview of the task content appear on each card"],
  ["Tag actions", "Select a tag on a card to filter, recolor it everywhere or remove it from that task"],
  ["Deleted tasks", "Deletion moves a task to Trash and briefly offers Undo"],
  ["Print a task", "Open its expanded view, then choose Print task or press Ctrl/Cmd+P. Alt+P also works when shortcuts are enabled."],
];

const CONTENT_TIPS = [
  ["Add content", "Press Ctrl+Enter or Cmd+Enter, or use Add block"],
  ["Available blocks", "Text, heading, code block, image group, table, chart and function graph"],
  ["Code blocks", "Use Add block → Code block, then choose a language for syntax highlighting. Triple backticks in text do not create code blocks."],
  ["Arrange blocks", "Drag a block by its grip. A dashed space shows where it will land"],
  ["Arrange images", "Drag an image by its grip onto another image to move it there"],
  ["Images", "Upload several, add captions, choose grid, row or stack, and select one to enlarge it"],
  ["Task details", "Choose priority, destination column, due date and existing or newly colored tags"],
  ["Unsaved changes", "Closing a changed task asks you to keep editing or discard the changes"],
];

const DATA_BLOCK_TIPS = [
  ["Table columns", "Choose text, number, date, checkbox, select, image or function types"],
  ["Select cells", "Drag or Shift+arrow across cells; Delete or Backspace clears the selection"],
  ["Navigate cells", "Use arrow keys; Enter moves down and Shift+Enter moves up"],
  ["Copy and paste", "Copy a selected range or paste rows and columns from a spreadsheet"],
  ["Formulas", "Start with = and use cell ranges, named variables and suggested functions"],
  ["Function suggestions", "Use arrows to browse, Enter or Tab to insert, and Esc to dismiss"],
  ["Function columns", "Every cell is treated as a formula without needing ="],
  ["Charts", "Build bar, horizontal bar, line, area, step, scatter, pie, donut, radar or radial charts from a table's label and value columns"],
  ["Graphs", "Plot formulas or table points. The horizontal variable is detected from the expression; choose it if several names are unassigned. Other names need graph sliders or table variables."],
  ["Graph controls", "Drag to pan, scroll or pinch to zoom; use the zoom buttons to reset. Toggle derivatives, roots, turning points and shaded integrals per function."],
  ["Table variables", "Give a name to a number, formula or range and reuse it in formulas. Numeric variables can have a slider range."],
];

const SETTINGS_TIPS = [
  ["Themes", "Switch between Light, Dark and Midnight"],
  ["Background", "Remove an existing board background image in Settings"],
  ["Column colors", "Choose a color for each column or restore the defaults"],
  ["Tag colors", "Change a tag and text color across every task using it"],
  ["Unused tags", "Tags disappear automatically when no task uses them"],
  ["Trash", "Select tasks to restore or delete forever, or empty the entire Trash"],
];

const FORMATTING = [
  ["# Heading", "heading; use ##, ### or #### for smaller levels"],
  ["**bold**", "bold text"],
  ["__bold__", "alternate bold text"],
  ["*italic*", "italic text"],
  ["_italic_", "alternate italic text"],
  ["~~strike~~", "struck-through text"],
  ["`inline code`", "inline monospace"],
  ["> quote", "blockquote"],
  ["[label](https://…)", "link"],
  ["```text```", "literal backticks and text; does not create a code block"],
  ["```{#ff5555} text ```", "colors only the enclosed text; use a 3, 4, 6 or 8-digit hex color. Works on one line or across several lines."],
];

const FUNCTION_DETAILS: Record<string, string> = {
  IF: "condition: nonzero is true; whenTrue: returned if true; whenFalse: optional, defaults to 0. Example: IF(A1>0, A1, 0).",
  IFERROR: "value: expression to try; fallback: used if it errors or is not finite.",
  CLAMP: "value: number to limit; min: lower bound; max: upper bound.",
  ROUND: "value: number; digits: optional decimal places (omitting it rounds to a whole number).",
  ROUNDUP: "value: number; digits: optional decimal places (omitting it rounds to a whole number).",
  ROUNDDOWN: "value: number; digits: optional decimal places (omitting it rounds to a whole number).",
  LOG: "value: positive number; base: optional, defaults to 10. Use LN(value) for natural log.",
  INTEGRAL: "formula: expression to integrate. INTEGRAL(formula) uses 0 to the current graph x; INTEGRAL(formula, from) uses from to x; INTEGRAL(formula, from, to) uses fixed limits; INTEGRAL(formula, variable, from, to) binds your chosen variable. Numeric result is approximate.",
  DERIV: "formula: expression. DERIV(formula) finds the slope at the current graph x; DERIV(formula, order) uses an optional order from 1 to 6; DERIV(formula, variable, at, order) specifies the variable, point, and optional order. Numeric result is approximate.",
  SUM: "In tables SUM(A1:A5) adds a range; SUM(value, ...) adds numbers. In graphs or formulas, SUM(expression, index, from, to) evaluates a series over integer bounds, inclusive.",
  PROD: "PROD(expression, index, from, to) multiplies the series over integer bounds, inclusive; PRODUCT(A1:A5) multiplies a table range.",
  RAND: "No parameters. Generates a new number between 0 and 1 when recalculated.",
  PI: "No parameters; pi and tau can also be written as constants without parentheses.",
  RANDBETWEEN: "min: inclusive lower whole-number bound; max: inclusive upper whole-number bound.",
};

const functionDetail = (name: string, sig: string) =>
  name === "SUM" && sig.includes("k^") ? FUNCTION_DETAILS["SUM"] :
  name === "SUM" ? "range or values: one or more numbers or table cells, e.g. SUM(A1:A5). For a series see SUM(expression, index, from, to) under Calculus & series." :
  FUNCTION_DETAILS[name] ?? null;

const FunctionEntry = ({ f }: { f: (typeof FUNCTION_DOCS)[number] }) => (
  <div className="border-b border-border py-2 text-xs last:border-b-0">
    <code className="font-mono font-semibold text-primary">{f.sig}</code>
    <p className="mt-1 text-muted-foreground">{f.desc}{f.graph ? "" : " · Tables only"}</p>
    {functionDetail(f.name, f.sig) ? (
      <p className="mt-1 leading-relaxed text-foreground">{functionDetail(f.name, f.sig)}</p>
    ) : null}
  </div>
);

const TipList = ({ items }: { items: string[][] }) => (
  <dl className="flex flex-col gap-2">
    {items.map(([action, result]) => (
      <div
        key={action}
        className="grid gap-0.5 text-sm sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)] sm:gap-3"
      >
        <dt className="font-semibold">{action}</dt>
        <dd className="text-muted-foreground">{result}</dd>
      </div>
    ))}
  </dl>
);

const HelpHeading = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => (
  <span className="flex items-center gap-2 font-bold">
    <span className="text-primary">{icon}</span>
    {children}
  </span>
);

export const HelpModal = ({ onClose, config }: HelpModalProps) => {
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const hit = (...parts: string[]) => !needle || parts.join(" ").toLowerCase().includes(needle);
  const fns = FUNCTION_DOCS.filter((f) => hit(f.name, f.sig, f.desc, f.cat));
  const shortcuts = SHORTCUT_ACTIONS.map((a) => [
    a.label,
    (config?.shortcuts as Record<string, string> | undefined)?.[a.id] ?? DEFAULT_SHORTCUTS[a.id],
  ]).filter(([l, c]) => hit(l!, c!));
  const filt = (items: string[][]) => items.filter((i) => hit(...i));
  return (
  <Modal
    title="Vellum help"
    onClose={onClose}
    baseWidth={720}
    sizeKey="help"
    footer={
      <button className="btn-primary" onClick={onClose}>
        Got it
      </button>
    }
  >
    <div className="flex flex-col gap-4">
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search help, functions and shortcuts…"
        className="field text-sm"
        autoFocus
      />

      {needle ? (
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-elevated p-3">
          <TipList
            items={filt([...BOARD_TIPS, ...DESKTOP_TIPS, ...MOBILE_TIPS, ...CONTENT_TIPS, ...DATA_BLOCK_TIPS, ...SETTINGS_TIPS, ...FORMATTING])}
          />
          {shortcuts.length ? <TipList items={shortcuts as string[][]} /> : null}
          {fns.map((f) => <FunctionEntry key={f.name + f.sig} f={f} />)}
        </div>
      ) : null}

      <Accordion
        type="multiple"
        className="overflow-hidden rounded-xl border border-border bg-elevated px-4"
      >
        <AccordionItem value="shortcuts">
          <AccordionTrigger>
            <HelpHeading icon={<Keyboard size={16} />}>Your keyboard shortcuts</HelpHeading>
          </AccordionTrigger>
          <AccordionContent>
            <p className="mb-2 text-xs text-muted-foreground">
              {config?.shortcutsEnabled === false ? "Shortcuts are turned off in Settings." : "Change these in Settings."}
            </p>
            <TipList items={shortcuts as string[][]} />
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="functions">
          <AccordionTrigger>
            <HelpHeading icon={<Sigma size={16} />}>Calculation functions</HelpHeading>
          </AccordionTrigger>
          <AccordionContent>
            <p className="mb-2 text-xs text-muted-foreground">
              In table cells start with = (function columns do not need it), e.g. =SUM(A1:A5).
              Graphs accept expressions such as sin(x)*a. Separate arguments with commas; square brackets in the explanations mean optional arguments, not characters to type.
              Operators: + − * / ^ % and comparisons. Constants: pi, tau, e. Trigonometry uses radians.
            </p>
            <Accordion type="multiple">
              {FUNCTION_CATEGORIES.map((cat) => (
                <AccordionItem key={cat} value={cat}>
                  <AccordionTrigger className="text-sm">{cat}</AccordionTrigger>
                  <AccordionContent>
                    {FUNCTION_DOCS.filter((f) => f.cat === cat).map((f) => (
                      <FunctionEntry key={f.name + f.sig} f={f} />
                    ))}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="board">
          <AccordionTrigger>
            <HelpHeading icon={<ListChecks size={16} />}>Board basics</HelpHeading>
          </AccordionTrigger>
          <AccordionContent>
            <TipList items={BOARD_TIPS} />
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="printing">
          <AccordionTrigger>
            <HelpHeading icon={<Printer size={16} />}>Printing tasks</HelpHeading>
          </AccordionTrigger>
          <AccordionContent>
            <p className="text-sm text-muted-foreground">Open a task in the expanded view and select Print task. Ctrl+P (Cmd+P on Mac) also prints that task. Alt+P is the customizable shortcut when shortcuts are enabled. The print layout includes all content blocks across pages and preserves the selected theme’s colors; enable background graphics in your browser’s print settings for the closest match. From the board, ordinary browser printing is not a task export.</p>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="desktop">
          <AccordionTrigger>
            <HelpHeading icon={<Keyboard size={16} />}>On desktop</HelpHeading>
          </AccordionTrigger>
          <AccordionContent>
            <TipList items={DESKTOP_TIPS} />
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="mobile">
          <AccordionTrigger>
            <HelpHeading icon={<Smartphone size={16} />}>On mobile</HelpHeading>
          </AccordionTrigger>
          <AccordionContent>
            <TipList items={MOBILE_TIPS} />
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="content">
          <AccordionTrigger>
            <HelpHeading icon={<Blocks size={16} />}>Tasks & content blocks</HelpHeading>
          </AccordionTrigger>
          <AccordionContent>
            <TipList items={CONTENT_TIPS} />
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="data-blocks">
          <AccordionTrigger>
            <HelpHeading icon={<Table2 size={16} />}>Tables, charts & graphs</HelpHeading>
          </AccordionTrigger>
          <AccordionContent>
            <TipList items={DATA_BLOCK_TIPS} />
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="formatting">
          <AccordionTrigger>
            <HelpHeading icon={<Type size={16} />}>Text formatting</HelpHeading>
          </AccordionTrigger>
          <AccordionContent>
            <p className="mb-3 text-xs text-muted-foreground">
              Markdown and custom colors work in text blocks. For syntax-highlighted code, add a separate Code block and choose its language.
            </p>
            <div className="flex flex-col gap-1.5">
              {FORMATTING.map(([syntax, result]) => (
                <div
                  key={syntax}
                  className="grid items-start gap-1 rounded-lg border border-border bg-card px-3 py-2 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)] sm:gap-3"
                >
                  <code className="whitespace-pre-wrap break-words font-mono text-xs text-primary">
                    {syntax}
                  </code>
                  <span className="text-xs text-muted-foreground">{result}</span>
                </div>
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="settings" className="border-b-0">
          <AccordionTrigger>
            <HelpHeading icon={<Palette size={16} />}>Appearance & Trash</HelpHeading>
          </AccordionTrigger>
          <AccordionContent>
            <TipList items={SETTINGS_TIPS} />
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      <section className="rounded-xl border border-border bg-card p-3">
        <h3 className="text-sm font-bold">Good to know</h3>
        <dl className="mt-2 grid gap-2 text-xs leading-relaxed sm:grid-cols-2">
          {[
            ["Your work saves itself", "After you stop typing, changes are saved in this browser."],
            ["Search can handle rough wording", "It checks all task content and understands shortened or slightly misspelled words."],
            ["Blocks and images can be moved", "Hold the grip, drag the item, then release it at the highlighted spot."],
            ["Add content exactly where needed", "Point to the space between blocks and select the + button."],
            ["Deleted tasks are recoverable", "They stay in Trash until you choose to remove them forever."],
            ["Backups protect your board", "Download one regularly, especially before clearing browser data or using private browsing."],
            ["Restoring replaces everything", "You will be asked before a backup replaces the current board."],
            ["Images use the most storage", "If the storage bar gets close to full, remove large images after saving a backup."],
          ].map(([title, detail]) => (
            <div key={title} className="rounded-lg bg-elevated p-2.5">
              <dt className="font-semibold text-foreground">{title}</dt>
              <dd className="mt-0.5 text-muted-foreground">{detail}</dd>
            </div>
          ))}
        </dl>
      </section>

      <StorageUsage />

      <section className="flex gap-3 rounded-xl border border-border bg-primary-soft p-3">
        <Database size={18} className="mt-0.5 shrink-0 text-primary" />
        <div className="min-w-0">
          <h3 className="text-sm font-bold">Your data & backups</h3>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Everything stays in this browser. Download a JSON backup from the top bar and upload it
            to restore the board on another device. Imports are checked first; any repaired or
            rejected items are listed before your board is changed.
          </p>
        </div>
      </section>
    </div>
  </Modal>
  );
};

const formatBytes = (n: number) =>
  n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 / 1024).toFixed(2)} MB`;

/** Approximate space used in this browser (localStorage stores text as UTF-16). */
function StorageUsage() {
  const [usage, setUsage] = useState<{ label: string; bytes: number }[] | null>(null);
  useEffect(() => {
    const groups: Record<string, number> = { "Tasks & content": 0, Settings: 0, Other: 0 };
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)!;
        const bytes = (k.length + (localStorage.getItem(k)?.length ?? 0)) * 2;
        const g = k.startsWith("kanban:cfg") ? "Settings" : k.startsWith("kanban:v") ? "Tasks & content" : "Other";
        groups[g]! += bytes;
      }
    } catch {
      /* storage blocked */
    }
    setUsage(Object.entries(groups).map(([label, bytes]) => ({ label, bytes })));
  }, []);
  if (!usage) return null;
  const total = usage.reduce((a, b) => a + b.bytes, 0);
  const limit = 5 * 1024 * 1024;
  const pct = Math.min(100, (total / limit) * 100);
  return (
    <section className="rounded-xl border border-border bg-card p-3">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-bold">Storage used</h3>
        <span className="text-xs font-semibold text-muted-foreground">
          {formatBytes(total)} of ~5 MB ({pct.toFixed(1)}%)
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-elevated">
        <div
          className={`h-full rounded-full ${pct > 85 ? "bg-destructive" : "bg-primary"}`}
          style={{ width: `${Math.max(pct, 1)}%` }}
        />
      </div>
      <ul className="mt-2 grid gap-1 text-xs text-muted-foreground sm:grid-cols-3">
        {usage.map((u) => (
          <li key={u.label} className="flex justify-between gap-2 rounded-md bg-elevated px-2 py-1">
            <span>{u.label}</span>
            <span className="font-semibold text-foreground">{formatBytes(u.bytes)}</span>
          </li>
        ))}
      </ul>
      {pct > 85 ? (
        <p className="mt-2 text-xs text-destructive">
          Almost full — download a backup and remove large images to free space.
        </p>
      ) : null}
    </section>
  );
}
