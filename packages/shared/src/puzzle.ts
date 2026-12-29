/**
 * Jigsaw rules shared by the clients and the backend: how a photo is cut, where
 * pieces start, and what fits together.
 *
 * Everything is in board units: the photo's long side is always 1000. A piece's
 * position is its offset (dx, dy) from where it belongs in the photo, so pieces
 * that fit together have the same offset.
 */

export const PUZZLE_SIZES = [12, 24, 48, 96] as const;
export type PuzzleSize = (typeof PUZZLE_SIZES)[number];
export const DEFAULT_PUZZLE_SIZE: PuzzleSize = 24;

/** Photos are shrunk to this many pixels on the long side before upload. */
export const PUZZLE_IMAGE_MAX_PX = 2048;
export const PUZZLE_IMAGE_MIN_PX = 200;
export const PUZZLE_IMAGE_MAX_BYTES = 8 * 1024 * 1024;
/** Longer panoramas would give sliver-shaped pieces. */
export const PUZZLE_MAX_ASPECT = 2.5;

const BOARD_LONG_SIDE = 1000;
/** The table reaches this far past the photo on each side, as a share of its size. */
const TABLE_MARGIN = 0.45;
/** How close two pieces must be to click together, as a share of a piece's short side. */
const SNAP = 0.22;
/** How far a tab can stick out, as a share of a piece's short side. */
const TAB_REACH = 0.3;

export type PuzzleSpec = {
  /** Photo size in pixels. Only the proportions matter. */
  width: number;
  height: number;
  rows: number;
  cols: number;
  seed: number;
};

export type Point = { x: number; y: number };
export type Rect = { x: number; y: number; width: number; height: number };

export type PuzzleGroup = {
  _id: string;
  pieces: number[];
  dx: number;
  dy: number;
  z: number;
  heldBy?: string | null;
};

/** Says what's wrong with a photo's dimensions, or null when it can be a puzzle. */
export function puzzleImageProblem(width: number, height: number): string | null {
  if (!Number.isFinite(width) || !Number.isFinite(height)) return "Couldn't read that photo. Try another one.";
  if (Math.min(width, height) < PUZZLE_IMAGE_MIN_PX) return "That photo is too small. Choose a bigger one.";
  if (Math.max(width, height) / Math.min(width, height) > PUZZLE_MAX_ASPECT) {
    return "That photo is too long and thin for a puzzle. Crop it or choose another one.";
  }
  return null;
}

/** Pixel size to shrink a photo to. Never enlarges. */
export function puzzleImageSize(width: number, height: number) {
  const scale = Math.min(1, PUZZLE_IMAGE_MAX_PX / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** The grid closest to `target` pieces that keeps each piece roughly square. */
export function puzzleGrid(target: number, width: number, height: number) {
  let best = { rows: 1, cols: target };
  let bestScore = Infinity;
  for (let rows = 2; rows <= target / 2; rows++) {
    for (let cols = 2; cols <= Math.ceil(target / rows) + 1; cols++) {
      const shape = Math.abs(Math.log(width / cols / (height / rows)));
      const count = Math.abs(Math.log((rows * cols) / target));
      const score = shape + count * 2;
      if (score < bestScore) {
        bestScore = score;
        best = { rows, cols };
      }
    }
  }
  return best;
}

/** Keep the requested size as the API value, but show the actual cut after picking a photo. */
export function puzzleSizeOptions(photo: { width: number; height: number } | null) {
  return PUZZLE_SIZES.map((size) => {
    const grid = photo && puzzleGrid(size, photo.width, photo.height);
    return { value: size, label: String(grid ? grid.rows * grid.cols : size) };
  });
}

export function boardSize(spec: PuzzleSpec) {
  const scale = BOARD_LONG_SIDE / Math.max(spec.width, spec.height);
  const width = spec.width * scale;
  const height = spec.height * scale;
  return { width, height, cellW: width / spec.cols, cellH: height / spec.rows };
}

export function tableRect(spec: PuzzleSpec): Rect {
  const { width, height } = boardSize(spec);
  return {
    x: -width * TABLE_MARGIN,
    y: -height * TABLE_MARGIN,
    width: width * (1 + 2 * TABLE_MARGIN),
    height: height * (1 + 2 * TABLE_MARGIN),
  };
}

/** Space to leave around a piece's cell so its tabs aren't cut off. */
export function tabPadding(spec: PuzzleSpec) {
  const { cellW, cellH } = boardSize(spec);
  return Math.min(cellW, cellH) * TAB_REACH;
}

/** A piece's cell in the finished photo, without its tabs. */
export function pieceCell(spec: PuzzleSpec, piece: number): Rect {
  const { cellW, cellH } = boardSize(spec);
  return {
    x: (piece % spec.cols) * cellW,
    y: Math.floor(piece / spec.cols) * cellH,
    width: cellW,
    height: cellH,
  };
}

/** Small seeded random generator (mulberry32), so every device cuts the same pieces. */
export function seededRandom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One cut as Bézier points: how far along the edge, and how far out from it. */
const TAB: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.25, 0],
  [0.46, -0.02],
  [0.42, 0.08],
  [0.388, 0.16],
  [0.4, 0.24],
  [0.5, 0.24],
  [0.6, 0.24],
  [0.612, 0.16],
  [0.58, 0.08],
  [0.54, -0.02],
  [0.75, 0],
  [1, 0],
];

function makeCut(random: () => number) {
  const direction = random() < 0.5 ? 1 : -1;
  const shift = (random() - 0.5) * 0.14;
  const size = 0.9 + random() * 0.25;
  return TAB.map(([t, k], i): [number, number] =>
    i < 2 || i > TAB.length - 3 ? [t, k] : [0.5 + (t - 0.5) * size + shift, k * size * direction],
  );
}

/** Points along a cubic Bézier outline: a start point, then three points per curve. */
export type Outline = Point[];

/** Every piece's closed outline, in finished-photo coordinates. */
export function pieceOutlines(spec: PuzzleSpec): Outline[] {
  const { rows, cols } = spec;
  const { cellW, cellH } = boardSize(spec);
  const reach = Math.min(cellW, cellH);
  const random = seededRandom(spec.seed);
  const straight = TAB.map(([t]): [number, number] => [t, 0]);

  // Each cut is made once and shared by the two pieces it separates.
  const horizontal: Outline[][] = [];
  for (let r = 0; r <= rows; r++) {
    const row: Outline[] = [];
    for (let col = 0; col < cols; col++) {
      const cut = r === 0 || r === rows ? straight : makeCut(random);
      row.push(cut.map(([t, k]) => ({ x: (col + t) * cellW, y: r * cellH + k * reach })));
    }
    horizontal.push(row);
  }
  const vertical: Outline[][] = [];
  for (let r = 0; r < rows; r++) {
    const row: Outline[] = [];
    for (let col = 0; col <= cols; col++) {
      const cut = col === 0 || col === cols ? straight : makeCut(random);
      row.push(cut.map(([t, k]) => ({ x: col * cellW + k * reach, y: (r + t) * cellH })));
    }
    vertical.push(row);
  }

  const outlines: Outline[] = [];
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const top = horizontal[r]![col]!;
      const right = vertical[r]![col + 1]!;
      const bottom = [...horizontal[r + 1]![col]!].reverse();
      const left = [...vertical[r]![col]!].reverse();
      outlines.push([...top, ...right.slice(1), ...bottom.slice(1), ...left.slice(1)]);
    }
  }
  return outlines;
}

/** SVG path data, which both `Path2D` and Skia can read. */
export function outlinePath(outline: Outline): string {
  const at = (p: Point) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`;
  let d = `M${at(outline[0]!)}`;
  for (let i = 1; i + 2 < outline.length; i += 3) {
    d += `C${at(outline[i]!)} ${at(outline[i + 1]!)} ${at(outline[i + 2]!)}`;
  }
  return `${d}Z`;
}

/** Straight-line version of an outline, for hit testing. */
export function outlinePolygon(outline: Outline, steps = 6): Point[] {
  const points: Point[] = [outline[0]!];
  for (let i = 1; i + 2 < outline.length; i += 3) {
    const [a, b, c, d] = [outline[i - 1]!, outline[i]!, outline[i + 1]!, outline[i + 2]!];
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const u = 1 - t;
      const mix = (k: "x" | "y") =>
        u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k];
      points.push({ x: mix("x"), y: mix("y") });
    }
  }
  return points;
}

function insidePolygon(polygon: Point[], x: number, y: number) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i]!;
    const b = polygon[j]!;
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/**
 * Sort order from bottom to top. Smaller groups lie on bigger ones, so a loose
 * piece never gets lost under the part that's already joined.
 */
export function compareDepth(a: PuzzleGroup, b: PuzzleGroup) {
  return b.pieces.length - a.pieces.length || a.z - b.z;
}

/** The topmost group under a point, skipping groups that `canPick` refuses. */
export function groupAt<G extends PuzzleGroup>(
  polygons: Point[][],
  groups: G[],
  x: number,
  y: number,
  canPick: (group: G) => boolean = () => true,
): G | null {
  let hit: G | null = null;
  for (const group of groups) {
    if ((hit && compareDepth(hit, group) > 0) || !canPick(group)) continue;
    if (group.pieces.some((p) => insidePolygon(polygons[p]!, x - group.dx, y - group.dy))) hit = group;
  }
  return hit;
}

/** Keeps every piece of a group on the table. */
export function clampOffset(spec: PuzzleSpec, pieces: number[], dx: number, dy: number) {
  const table = tableRect(spec);
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const piece of pieces) {
    const cell = pieceCell(spec, piece);
    left = Math.min(left, cell.x);
    top = Math.min(top, cell.y);
    right = Math.max(right, cell.x + cell.width);
    bottom = Math.max(bottom, cell.y + cell.height);
  }
  return {
    dx: Math.min(table.x + table.width - right, Math.max(table.x - left, dx)),
    dy: Math.min(table.y + table.height - bottom, Math.max(table.y - top, dy)),
  };
}

/** Starting offsets: every piece in its own spot, spread over the whole table. */
export function scatterPieces(spec: PuzzleSpec, random: () => number): { dx: number; dy: number }[] {
  const table = tableRect(spec);
  const { cellW, cellH } = boardSize(spec);
  const slotCols = spec.cols + 1;
  const slotRows = spec.rows + 1;
  const slotW = table.width / slotCols;
  const slotH = table.height / slotRows;
  const slots = Array.from({ length: slotCols * slotRows }, (_, i) => i);
  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [slots[i], slots[j]] = [slots[j]!, slots[i]!];
  }
  return Array.from({ length: spec.rows * spec.cols }, (_, piece) => {
    const slot = slots[piece]!;
    const cell = pieceCell(spec, piece);
    const x = table.x + ((slot % slotCols) + 0.5) * slotW + (random() - 0.5) * (slotW - cellW) * 0.6;
    const y = table.y + (Math.floor(slot / slotCols) + 0.5) * slotH + (random() - 0.5) * (slotH - cellH) * 0.6;
    return { dx: x - cellW / 2 - cell.x, dy: y - cellH / 2 - cell.y };
  });
}

function neighbours(spec: PuzzleSpec, piece: number) {
  const col = piece % spec.cols;
  const row = Math.floor(piece / spec.cols);
  const out: number[] = [];
  if (col > 0) out.push(piece - 1);
  if (col < spec.cols - 1) out.push(piece + 1);
  if (row > 0) out.push(piece - spec.cols);
  if (row < spec.rows - 1) out.push(piece + spec.cols);
  return out;
}

/**
 * Drops a group and joins it to every neighbouring group that's close enough.
 * Groups someone is holding are left alone. Returns null if the group is gone.
 */
export function settleGroup<G extends PuzzleGroup>(spec: PuzzleSpec, groups: G[], id: string, dropX: number, dropY: number) {
  const moved = groups.find((g) => g._id === id);
  if (!moved) return null;
  const { cellW, cellH } = boardSize(spec);
  const reach = Math.min(cellW, cellH) * SNAP;
  const owner = new Map<number, G>();
  for (const g of groups) {
    if (g !== moved && !g.heldBy) for (const p of g.pieces) owner.set(p, g);
  }

  let { dx, dy } = clampOffset(spec, moved.pieces, dropX, dropY);
  const pieces = [...moved.pieces];
  const absorbed: G[] = [];
  // `pieces` grows as groups join, so their neighbours get checked too.
  for (let i = 0; i < pieces.length; i++) {
    for (const n of neighbours(spec, pieces[i]!)) {
      const other = owner.get(n);
      if (!other || absorbed.includes(other)) continue;
      if (Math.hypot(other.dx - dx, other.dy - dy) > reach) continue;
      // The first match decides where everything lands.
      if (absorbed.length === 0) ({ dx, dy } = other);
      absorbed.push(other);
      pieces.push(...other.pieces);
    }
  }
  const z = Math.max(...groups.map((g) => g.z)) + 1;
  return { pieces: pieces.sort((a, b) => a - b), dx, dy, z, absorbed };
}

/** What the table looks like after a drop, for showing it before the server answers. */
export function applyDrop<G extends PuzzleGroup>(spec: PuzzleSpec, groups: G[], id: string, dx: number, dy: number): G[] {
  const result = settleGroup(spec, groups, id, dx, dy);
  if (!result) return groups;
  const { absorbed, ...landed } = result;
  return groups
    .filter((g) => !absorbed.includes(g))
    .map((g) => (g._id === id ? { ...g, ...landed, heldBy: null } : g));
}

/** 0 when nothing is joined, 1 when the puzzle is finished. */
export function puzzleProgress(pieceCount: number, groupsLeft: number) {
  return pieceCount > 1 ? Math.min(1, Math.max(0, (pieceCount - groupsLeft) / (pieceCount - 1))) : 1;
}

/** "Finished, 48 pieces" or "60% of 48 pieces". */
export function puzzleProgressLabel(pieceCount: number, groupsLeft: number) {
  if (groupsLeft <= 1) return `Finished, ${pieceCount} pieces`;
  // Never say 100% while there's still a piece to place.
  return `${Math.min(99, Math.round(puzzleProgress(pieceCount, groupsLeft) * 100))}% of ${pieceCount} pieces`;
}

/** How far a finished game got, for history: cards played, or pieces joined. */
export function gameProgress(game: {
  puzzle: { pieceCount: number; groupsLeft: number } | null;
  questionsPlayed: number;
  questionLimit: number;
}) {
  if (game.puzzle) {
    const { pieceCount, groupsLeft } = game.puzzle;
    return { progress: puzzleProgress(pieceCount, groupsLeft), label: puzzleProgressLabel(pieceCount, groupsLeft) };
  }
  return {
    progress: game.questionLimit ? Math.min(1, game.questionsPlayed / game.questionLimit) : 0,
    label: `${game.questionsPlayed} of ${game.questionLimit} questions`,
  };
}
