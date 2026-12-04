import type { Note, Folder } from './types';
export const seedFolders: Folder[] = [
  { id: 'research', name: 'Research & learning' },
  { id: 'projects', name: 'Personal projects' },
  { id: 'journal', name: 'Journal' },
];
const graph = {
  equations: [
    { id: 'e1', expression: 'sin(x) * x', color: '#397f7b', visible: true },
    { id: 'e2', expression: 'a * cos(x)', color: '#c5955f', visible: false },
  ],
  a: 1,
};
export const seedNotes: Note[] = [
  {
    id: 'physics',
    title: 'Physics & Data Lab',
    icon: 'flask',
    folder: 'research',
    tags: ['physics', 'python', 'research'],
    pinned: true,
    updatedAt: Date.now(),
    assets: [],
    graph,
    graphOpen: true,
    content: `A little space to explore big ideas. Code, data, and the mathematics that connects them.

> **LAB NOTE** · Experiment 004
>
> Exploring oscillation, one data point at a time. Change a value below and watch the story unfold.

## Generating the dataset

Let’s start with a simple function. The amplitude grows with time, creating a wave that’s anything but ordinary.

\`\`\`python
import math

# A little curiosity, a little Python
def calculate_data(x):
    return math.sin(x) * x

# Sample the wave at regular intervals
data = [{"x": i * 0.1, "y": calculate_data(i * 0.1)}
        for i in range(100)]
print(data[:5])
\`\`\`

## From numbers to patterns

A live look at our experiment. Edit the cells to see your chart update.

<div data-type="smart-table" data-id="table-1"></div>

<div data-type="live-chart" data-id="table-1" data-chart="bar"></div>

### A few observations

- The wave crosses the origin at regular intervals.
- Amplitude increases as we move away from zero.
- Try adjusting **a** in the graph to explore a different curve.

See also [[Calculus, intuitively]] for the mathematics behind the motion.
`,
    tables: [
      {
        id: 'table-1',
        name: 'Wave observations',
        headers: ['Time (s)', 'Amplitude', 'Energy'],
        rows: [
          ['0.5', '0.24', '0.12'],
          ['1.0', '0.84', '0.71'],
          ['1.5', '1.50', '2.25'],
          ['2.0', '1.82', '3.31'],
          ['2.5', '1.50', '2.25'],
          ['3.0', '0.42', '0.18'],
          ['Total', '=SUM(B1:B6)', '=SUM(C1:C6)'],
        ],
      },
    ],
  },
  {
    id: 'calculus',
    title: 'Calculus, intuitively',
    icon: 'book',
    folder: 'research',
    tags: ['math', 'learning'],
    pinned: true,
    updatedAt: Date.now() - 86400000,
    assets: [],
    tables: [],
    graph,
    graphOpen: false,
    content:
      '# The mathematics of change\n\nCalculus is a language for describing how things change. A derivative asks: how fast is this changing, right here?\n\n## Derivatives\n\nImagine zooming in on a curve until it looks like a straight line. The slope of that line is the derivative.\n\n## Integrals\n\nAn integral adds up infinitely small pieces. Think of the area beneath a curve.\n\nSee [[Physics & Data Lab]] for an experiment.\n\n- [x] Explore the power rule\n- [ ] Try a numerical integration',
  },
  {
    id: 'reading',
    title: 'The reading room',
    icon: 'book',
    folder: 'research',
    tags: ['reading'],
    pinned: false,
    updatedAt: Date.now() - 172800000,
    assets: [],
    tables: [],
    graph,
    graphOpen: false,
    content:
      '# A growing collection of good ideas\n\nBooks, articles, and the things that stay with me.\n\n## On the bookshelf\n\n- The Feynman Lectures on Physics\n- A Brief History of Time\n- The Art of Doing Science and Engineering\n\n> What I cannot create, I do not understand. — Richard Feynman',
  },
  {
    id: 'ideas',
    title: 'A garden of ideas',
    icon: 'sparkles',
    folder: 'projects',
    tags: ['ideas'],
    pinned: true,
    updatedAt: Date.now() - 3600000,
    assets: [],
    tables: [],
    graph,
    graphOpen: false,
    content:
      '# Let your ideas take root\n\nNot everything needs to be finished. Some things just need a place to begin.\n\n## What if…\n\n- We made more room for curiosity?\n- Our tools felt like a quiet place to think?\n\nType **/** on a new line to plant something new.',
  },
];
