// Parsing and editing for the `d` attribute of an SVG <path>.
//
// The playground needs to show a path as editable numbers and as draggable
// points, then write it back without disturbing the author's command choices:
// a relative `c` stays a relative `c`, a shorthand `q` stays a `q`.

// Parameter names per command letter, in the order they appear. Used to label
// the number inputs and to split the flat number list into segments.
const COMMAND_PARAMS = {
  M: ["x", "y"],
  L: ["x", "y"],
  H: ["x"],
  V: ["y"],
  C: ["x1", "y1", "x2", "y2", "x", "y"],
  S: ["x2", "y2", "x", "y"],
  Q: ["x1", "y1", "x", "y"],
  T: ["x", "y"],
  A: ["rx", "ry", "angle", "largeArc", "sweep", "x", "y"],
  Z: [],
};

export const commandParams = (letter) =>
  COMMAND_PARAMS[letter.toUpperCase()] || [];

// Which parameter pairs are coordinates, so a drag knows what to move and the
// preview knows where to draw a handle. Arc flags and radii are not points.
const COORD_PAIRS = {
  M: [["x", "y"]],
  L: [["x", "y"]],
  H: [],
  V: [],
  C: [
    ["x1", "y1"],
    ["x2", "y2"],
    ["x", "y"],
  ],
  S: [
    ["x2", "y2"],
    ["x", "y"],
  ],
  Q: [
    ["x1", "y1"],
    ["x", "y"],
  ],
  T: [["x", "y"]],
  A: [["x", "y"]],
  Z: [],
};

export const coordPairs = (letter) => COORD_PAIRS[letter.toUpperCase()] || [];

const round = (value) => Math.round(Number(value) * 1000) / 1000;

/**
 * Splits a `d` string into segments: { letter, values: {name: number} }.
 *
 * Returns null when the data cannot be parsed, so callers can fall back to the
 * raw text field rather than silently mangling a path they did not understand.
 */
export const parsePathData = (d) => {
  if (typeof d !== "string" || !d.trim()) return [];

  // Command letter followed by its numbers. Numbers may be separated by
  // commas, whitespace, or nothing at all when the sign acts as a delimiter.
  const tokens = d.match(/[MmLlHhVvCcSsQqTtAaZz][^MmLlHhVvCcSsQqTtAaZz]*/g);
  if (!tokens) return null;

  const segments = [];

  for (const token of tokens) {
    const letter = token[0];
    const names = commandParams(letter);

    const numbers = (
      token.slice(1).match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi) || []
    ).map(Number);

    if (numbers.some((n) => !Number.isFinite(n))) return null;

    if (names.length === 0) {
      if (numbers.length) return null;
      segments.push({ letter, values: {} });
      continue;
    }

    if (numbers.length === 0 || numbers.length % names.length !== 0) {
      return null;
    }

    // A command may carry repeated parameter sets ("l 1,2 3,4"), which are
    // implicit repeats of the same command. Expand them into real segments so
    // every point is individually editable.
    for (let i = 0; i < numbers.length; i += names.length) {
      const values = {};
      names.forEach((name, j) => {
        values[name] = numbers[i + j];
      });

      // An implicit repeat of M continues as L, per the SVG spec.
      const repeated = i > 0 && (letter === "M" || letter === "m");
      segments.push({
        letter: repeated ? (letter === "M" ? "L" : "l") : letter,
        values,
      });
    }
  }

  return segments;
};

/** Serializes segments back into a `d` string. */
export const serializePathData = (segments) =>
  segments
    .map(({ letter, values }) => {
      const names = commandParams(letter);
      if (names.length === 0) return letter;
      return `${letter}${names.map((name) => round(values[name] ?? 0)).join(",")}`;
    })
    .join(" ");

/**
 * Resolves every segment to absolute user-space points.
 *
 * Relative commands only make sense in sequence, so the preview cannot place a
 * handle without walking the whole path. Returns one entry per draggable
 * point: { index, pair, x, y } where `index` is the segment it belongs to.
 */
export const resolvePoints = (segments) => {
  const points = [];

  let cursorX = 0;
  let cursorY = 0;
  let startX = 0;
  let startY = 0;

  segments.forEach((segment, index) => {
    const upper = segment.letter.toUpperCase();
    const relative = segment.letter !== upper;
    const { values } = segment;

    const baseX = relative ? cursorX : 0;
    const baseY = relative ? cursorY : 0;

    coordPairs(upper).forEach(([xName, yName]) => {
      points.push({
        index,
        pair: [xName, yName],
        x: baseX + (values[xName] ?? 0),
        y: baseY + (values[yName] ?? 0),
      });
    });

    // Advance the cursor to this segment's endpoint.
    if (upper === "Z") {
      cursorX = startX;
      cursorY = startY;
      return;
    }

    if (upper === "H") {
      cursorX = baseX + (values.x ?? 0);
    } else if (upper === "V") {
      cursorY = baseY + (values.y ?? 0);
    } else {
      cursorX = baseX + (values.x ?? 0);
      cursorY = baseY + (values.y ?? 0);
    }

    if (upper === "M") {
      startX = cursorX;
      startY = cursorY;
    }
  });

  return points;
};

/**
 * Moves one resolved point to (x, y), returning new segments.
 *
 * The value written back is relative or absolute to match the command, so
 * dragging a point in a relative path keeps it relative.
 */
export const movePoint = (segments, pointIndex, x, y) => {
  const points = resolvePoints(segments);
  const point = points[pointIndex];
  if (!point) return segments;

  const segment = segments[point.index];
  const upper = segment.letter.toUpperCase();
  const relative = segment.letter !== upper;

  // Recompute the cursor this segment started from, which is what a relative
  // value is measured against.
  let baseX = 0;
  let baseY = 0;

  if (relative) {
    const before = resolveCursorAt(segments, point.index);
    baseX = before.x;
    baseY = before.y;
  }

  const [xName, yName] = point.pair;

  const next = segments.map((item, index) =>
    index === point.index
      ? {
          ...item,
          values: {
            ...item.values,
            ...(xName in item.values ? { [xName]: round(x - baseX) } : {}),
            ...(yName in item.values ? { [yName]: round(y - baseY) } : {}),
          },
        }
      : item,
  );

  return next;
};

/** The pen position immediately before `index` executes. */
const resolveCursorAt = (segments, index) => {
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;

  for (let i = 0; i < index; i += 1) {
    const { letter, values } = segments[i];
    const upper = letter.toUpperCase();
    const relative = letter !== upper;
    const baseX = relative ? x : 0;
    const baseY = relative ? y : 0;

    if (upper === "Z") {
      x = startX;
      y = startY;
      continue;
    }

    if (upper === "H") {
      x = baseX + (values.x ?? 0);
    } else if (upper === "V") {
      y = baseY + (values.y ?? 0);
    } else {
      x = baseX + (values.x ?? 0);
      y = baseY + (values.y ?? 0);
    }

    if (upper === "M") {
      startX = x;
      startY = y;
    }
  }

  return { x, y };
};
