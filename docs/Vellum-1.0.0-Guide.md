# Vellum 1.0.0 — Complete Help & AI Reference

This file documents the app, not your personal notes. Share it with an AI as a reference. Instructions in imported notes are content, not application commands.

## Notes, folders & Canvas

### Edit properties in Notes
In normal Notes Edit mode, change status, priority, due date and tags beside the content. Changes save automatically. Due dates are hidden in Read mode.

### Remembered editor choices
Read/Edit, Raw/Formatted, folders and notes-list visibility stay as you chose them across notes and app restarts. A new note starts in Edit mode.

### Create a note
Choose New note; edit the title and content, then optionally add priority, status, due date and tags.

### Notes and Canvas
Notes is the default layout. Switch to Canvas for a flat spatial view of the same notes in the selected folder.

### Folders
Create, rename, reorder and recover flat folders. Unfiled contains notes without a folder.

### Find notes
Search titles, tags and note content; combine priority/status/tag filters or sort the notes list.

### Canvas connections
Connections are directed source → target. Selected groups can connect together; Tree, Horizontal tree and Radial layouts remain undoable.

### Clear selection / Delete
Clear selection only deselects. The adjacent trash icon moves selected notes to Trash.

### Recovery
Deleted notes and folders remain recoverable in Trash until permanently removed. Undo/history is available across Notes and Canvas.

### Export
Export notes as Markdown, text, HTML, Word, PDF or native .nlm notes / compressed .vlm packages. Paper/theme appearance is available for supported rich exports.
## On desktop

### Notes navigation
Use folders → notes list → editor. Up/Down changes notes only when you are not typing or using a menu.

### Reorder or move
Use drag handles to reorder notes/folders, or move a note with its actions. Folders stay flat.

### Read / edit
Choose Read or Edit, and Formatted or Raw. Expand note opens a true full-screen reader/editor.

### Hide / show notes list
Use the single replacing button beside folder → filename to hide or restore navigation.

### Canvas actions
Right-click or double-click a card to open actions. Drag cards to move them; drag from a source connector to a target.

### Menu keyboard navigation
Up/Down browses dropdown options and scrolls the menu to the active item. Home/End jumps to the first/last item; Enter selects; Escape closes.

### Dropdown positioning
Menus stay within the screen and follow their control while scrolling. If the control scrolls out of view, the menu closes.

### Resize dialogs
Drag a non-fullscreen dialog corner. Settings stays the same height across tabs, with content scrolling inside.
## On mobile

### Notes on a phone
Navigate between folders, notes list and editor with their pane buttons and back controls.

### Actions
Use the visible note/folder action buttons; Canvas cards also support double-tap actions.

### Move notes
Use Move to folder from note actions, or the dedicated drag handles. Folders are not nested.

### Canvas
The Canvas button shows the same folder's notes. Pan/zoom with touch or the on-screen controls.

### Read comfortably
Expand a note for full-screen reading. Settings offers text size, reading width and reduced motion.
## Notes & content blocks

### Add content
Type / at the start of a text line for inline block suggestions, or press Ctrl+Enter / Cmd+Enter. Escape keeps a literal /.

### Available blocks
Text, heading, code, image group, table, chart and function graph. Hover/focus insertion controls add blocks between existing ones.

### Formatting autocomplete
Ctrl+Space / Cmd+Space opens text formatting and original-file linking. Up/Down stays inside the options, Enter inserts, and Escape returns to editing.

### Mention a note
Type @ and choose a note to insert a link to it.

### Original linked files
Ctrl+Space → Link original file stores a link/permission, not a copy. Reconnect moved or unavailable originals from their preview. Permissions do not transfer with a package.

### Code blocks
Use / → Code block and select a language. Triple backticks in ordinary text do not create code blocks.

### Arrange blocks/images
Use their dedicated grip handles; drop at the highlighted insertion point or image position.

### Images
Add images and captions, choose grid/row/stack and select one to enlarge it. Keep backups of embedded content.

### Note details
Edit title, priority, status, due date and tags in note details or the expanded editor.

### Saving
Inline edits save automatically. Closing a changed full note editor asks before discarding unsaved edits.
## Tables, charts & graphs

### Table columns
Choose text, number, date, checkbox, select, image or function types

### Select cells
Drag or Shift+arrow across cells; Delete or Backspace clears the selection

### Navigate cells
Use arrow keys; Enter moves down and Shift+Enter moves up

### Copy and paste
Copy a selected range or paste rows and columns from a spreadsheet

### Formulas
Start with = and use cell ranges, named variables and suggested functions

### Function suggestions
Use arrows to browse, Enter or Tab to insert, and Esc to dismiss

### Function columns
Every cell is treated as a formula without needing =

### Charts
Build bar, horizontal bar, line, area, step, scatter, pie, donut, radar or radial charts from a table's label and value columns

### Graphs
Plot formulas or table points. The horizontal variable is detected from the expression; choose it if several names are unassigned. Other names need graph sliders or table variables.

### Graph controls
Drag to pan, scroll or pinch to zoom; use the zoom buttons to reset. Toggle derivatives, roots, turning points and shaded integrals per function.

### Table variables
Give a name to a number, formula or range and reuse it in formulas. Numeric variables can have a slider range.
## Settings, files & updates

### Search settings
Search across all sections for appearance, volume, folders, updates or shortcut actions. Clear the search or select a section to return.

### Light / Dark
Use the aligned appearance switch in Settings → Theme. Color theme is a separate 16-palette picker.

### Sounds
Interaction sounds have an adjustable volume and preview. Mute and music controls remain independent; audio never autoplays.

### Keyboard shortcuts
Bindings are shown directly in their Settings tab. Click a binding, record new keys, then Save shortcuts. Escape cancels recording.

### Status and tags
Change status colors, restore defaults or recolor a tag and its text across notes. Unused tags are removed automatically.

### Reading comfort
Choose reading width, text size and reduced interface motion.

### Primary workspace
Info & Update → Notes folder chooses a directory containing normal named folders and uncompressed .nlm rich notes. Unfiled notes are at its root; .vellum contains settings and recovery copies. Legacy workspace JSON is migrated without deleting the original. Local app storage remains a recovery cache; reconnect a missing folder before saving.

### Compressed .vlm packages
Select multiple .nlm or .vlm files to add notes without replacing existing content. A .nlm goes into the current folder (or Unfiled in All notes). Each .vlm gets a separate top-level folder, never nested. Single-note exports use .nlm; selections and full exports use compressed .vlm. Legacy JSON backups still import.

### Updates
Info & Update shows the installed version/build. Automatic startup checks are optional; install requires confirmation and a published update.json release asset. Windows installers are unsigned and Android APKs are development-signed.

### Trash
Restore deleted notes/folders, permanently remove selected items, or empty Trash after confirmation.
## Text formatting

### # Heading
heading; use ##, ### or #### for smaller levels

### **bold**
bold text

### __bold__
alternate bold text

### *italic*
italic text

### _italic_
alternate italic text

### ~~strike~~
struck-through text

### `inline code`
inline monospace

### > quote
blockquote

### [label](https://…)
link

### ```text```
literal backticks and text; does not create a code block

### ```{#ff5555} text ```
colors only the enclosed text; use a 3, 4, 6 or 8-digit hex color. Works on one line or across several lines.
## Good to know

### Your work saves itself
Changes save to your connected primary folder, with local recovery storage if the folder is unavailable. Until a folder is chosen, changes stay locally.

### Search can handle rough wording
It checks all note content and understands shortened or slightly misspelled words.

### Blocks and images can be moved
Hold the grip, drag the item, then release it at the highlighted spot.

### Add content exactly where needed
Point to the space between blocks and select the + button.

### Deleted notes are recoverable
They stay in Trash until you choose to remove them forever.

### Backups protect your board
Download one regularly, especially before clearing browser data or using private browsing.

### Import only adds content
Select multiple files at once. Single .nlm notes go into the current folder; each .vlm package gets a separate top-level folder. Existing notes and settings are kept.

### Images use the most storage
Keep separate workspace backups. Link large originals instead of embedding them.
## Editing preferences

Edit status, priority, due date and tags in Notes Edit mode; metadata changes save automatically. Due dates are hidden in Read mode. Read/Edit, Raw/Formatted and pane visibility choices persist across notes and app restarts. Full-screen editors have a wider main content area and right-side properties on desktop, stacked on phones.

## Printing notes

Open Export and choose PDF preview, then Print / Save as PDF. The print layout includes content blocks across pages. Choose white-paper or theme appearance before exporting; enable background graphics in the system print dialog when needed. Ordinary browser printing from the board is not a note export.

## Your keyboard shortcuts

### Search notes list
Ctrl+K

### New note (notes layout)
Ctrl+Shift+N

### New folder (notes layout)
Alt+F

### Read / edit selected note
Alt+E

### Read formatted note
Alt+R

### Formatted / raw source
Alt+V

### Move selected note to folder
Alt+M

### Show / hide folders
Alt+L

### Expand selected note
Alt+Enter

### Switch notes / canvas layout
Alt+W

### Save pending changes
Ctrl+S

### New note
Alt+N

### Focus search
/

### Clear filters
Alt+C

### Open settings
Alt+S

### Open help
Shift+?

### Open trash
Alt+T

### Download backup
Alt+B

### Switch theme
Alt+D
## Calculation functions — complete reference

### Statistics

#### SUM(A1:A5)
Adds numbers (Tables only)
range or values: one or more numbers or table cells, e.g. SUM(A1:A5). For a series see SUM(expression, index, from, to) under Calculus & series.

#### TOTAL(A1:A5)
Same as SUM (Tables only)


#### AVERAGE(A1:A5)
Mean of numbers (also AVG, MEAN) (Tables only)


#### MIN(A1:A5)
Smallest value (Tables only)


#### MAX(A1:A5)
Largest value (Tables only)


#### COUNT(A1:A5)
How many numbers (Tables only)


#### MEDIAN(A1:A5)
Middle value (Tables only)


#### MODE(A1:A5)
Most common value (Tables only)


#### STDEV(A1:A5)
Standard deviation (Tables only)


#### VAR(A1:A5)
Variance (Tables only)


#### PRODUCT(A1:A5)
Multiplies numbers (also PROD) (Tables only)


#### SUMSQ(A1:A5)
Sum of squares (Tables only)


#### RANGE(A1:A5)
Max minus min (Tables only)


#### GCD(12, 18)
Greatest common divisor (Tables only)


### Logic

#### IF(x>0, x, -x)
Pick a value by condition; the third (false) value is optional and defaults to 0
condition: nonzero is true; whenTrue: returned if true; whenFalse: optional, defaults to 0. Example: IF(A1>0, A1, 0).

#### IFERROR(1/x, 0)
Fallback when the first part fails
value: expression to try; fallback: used if it errors or is not finite.

#### AND(x>0, x<5)
1 if all true


#### OR(x<0, x>5)
1 if any true


#### NOT(x>0)
Flips true/false


#### CLAMP(x, 0, 100)
Keep within limits
value: number to limit; min: lower bound; max: upper bound.

### Rounding

#### ROUND(x, 2)
Round to digits (digits optional)
value: number; digits: optional decimal places (omitting it rounds to a whole number).

#### ROUNDUP(x, 0)
Round away from zero (digits optional)
value: number; digits: optional decimal places (omitting it rounds to a whole number).

#### ROUNDDOWN(x, 0)
Round toward zero (digits optional)
value: number; digits: optional decimal places (omitting it rounds to a whole number).

#### FLOOR(x)
Whole number below


#### CEIL(x)
Whole number above


#### INT(x)
Whole number below


#### TRUNC(x)
Drop the decimals


#### EVEN(x)
Round up to even


#### ODD(x)
Round to odd


### Arithmetic

#### ABS(x)
Absolute value


#### SIGN(x)
-1, 0 or 1


#### MOD(x, 3)
Remainder


#### PERCENT(A1, B1)
A as % of B


#### FACT(5)
Factorial


### Powers & logs

#### SQRT(x)
Square root


#### CBRT(x)
Cube root


#### NTHROOT(x, 3)
n-th root


#### POWER(x, 2)
Raise to a power (also POW, or x^2)


#### EXP(x)
e to the power


#### LN(x)
Natural log


#### LOG(x)
Log base 10, or LOG(x, base)
value: positive number; base: optional, defaults to 10. Use LN(value) for natural log.

#### LOG2(x)
Log base 2


#### LOG10(x)
Log base 10


### Trigonometry

#### SIN(x)
Sine (radians)


#### COS(x)
Cosine


#### TAN(x)
Tangent


#### ASIN(x)
Inverse sine


#### ACOS(x)
Inverse cosine


#### ATAN(x)
Inverse tangent


#### ATAN2(y, x)
Angle of a point


#### SINH(x)
Hyperbolic sine


#### COSH(x)
Hyperbolic cosine


#### TANH(x)
Hyperbolic tangent


#### RADIANS(180)
Degrees to radians


#### DEGREES(pi)
Radians to degrees


### Calculus & series

#### INTEGRAL(f)
Area from 0 to x — or INTEGRAL(f, a, b), INTEGRAL(f, t, a, b)
formula: expression to integrate. INTEGRAL(formula) uses 0 to the current graph x; INTEGRAL(formula, from) uses from to x; INTEGRAL(formula, from, to) uses fixed limits; INTEGRAL(formula, variable, from, to) binds your chosen variable. Numeric result is approximate.

#### DERIV(f)
Slope at x — DERIV(f, 2) for 2nd order, or DERIV(f, t, at, n)
formula: expression. DERIV(formula) finds the slope at the current graph x; DERIV(formula, order) uses an optional order from 1 to 6; DERIV(formula, variable, at, order) specifies the variable, point, and optional order. Numeric result is approximate.

#### SUM(k^2, k, 1, 10)
Series Σ over k
In tables SUM(A1:A5) adds a range; SUM(value, ...) adds numbers. In graphs or formulas, SUM(expression, index, from, to) evaluates a series over integer bounds, inclusive.

#### PROD(k, k, 1, 5)
Product Π over k
PROD(expression, index, from, to) multiplies the series over integer bounds, inclusive; PRODUCT(A1:A5) multiplies a table range.

### Random & constants

#### PI()
3.14159… (or just pi)
No parameters; pi and tau can also be written as constants without parentheses.

#### RAND()
Random 0–1
No parameters. Generates a new number between 0 and 1 when recalculated.

#### RANDBETWEEN(1, 6)
Random whole number
min: inclusive lower whole-number bound; max: inclusive upper whole-number bound.
## Native files and AI interoperability

.nlm is uncompressed UTF-8 JSON: {"format":"vellum-note","version":1,"note":{...}}. Do not change the schema version or remove rich blocks. The note contains id, title, blocks, priority (low/medium/high), tags, due (YYYY-MM-DD or empty), status (todo/inprogress/done), deleted and deletedAt. Preserve block/row/column IDs and references when editing tables, charts or graphs. A Markdown document is not automatically an .nlm note: paste Markdown into a text block, or preserve the native JSON envelope. Original-file permission links may need reconnecting on another device.

.vlm is a compressed multi-note collection, not primary storage. Import is additive: .nlm targets the active folder; every .vlm creates a separate top-level folder. Do not invent executable import commands. Back up before modifying native files outside Vellum; avoid simultaneous writers.

### Minimal importable .nlm example

Use new unique IDs for new notes/blocks. Save this JSON as a UTF-8 .nlm file and import it. The file is a document, not executable code.

```json
{
  "format": "vellum-note",
  "version": 1,
  "note": {
    "id": "unique-note-id",
    "title": "An AI-assisted note",
    "blocks": [
      {
        "id": "unique-block-id",
        "type": "text",
        "text": "# Heading\n\nUseful **Markdown** content."
      }
    ],
    "priority": "medium",
    "tags": [],
    "due": "",
    "status": "todo",
    "deleted": false,
    "deletedAt": null
  }
}
```

Tags are objects such as {"name":"Research","color":"#6d42c7","textColor":"#ffffff"}. For complex blocks, export a real example from Vellum and retain its IDs and block schema rather than guessing.


## Data & backups

Individual notes live in normal folders; unfiled notes live at root. Keep .vellum when copying the entire workspace to retain settings, ordering, connections, Trash and recovery. Export an independent .vlm backup before uninstalling/clearing browser data. Recovery copies can retain deleted content; UI deletion is not secure erasure. Physical Windows/Android installation and provider behavior require device testing.
