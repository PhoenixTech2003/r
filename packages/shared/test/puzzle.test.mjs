import assert from "node:assert/strict";
import test from "node:test";
import {
  PUZZLE_SIZES, applyDrop, boardSize, clampOffset, groupAt, outlinePolygon, pieceCell, pieceOutlines,
  puzzleGrid, puzzleImageProblem, puzzleProgressLabel, puzzleSizeOptions, scatterPieces, seededRandom, settleGroup, tableRect,
} from "../src/puzzle.ts";

const spec = { width: 1600, height: 1200, rows: 3, cols: 4, seed: 7 };
const area = (pts) => Math.abs(pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p.x * q.y - q.x * p.y; }, 0) / 2);
const start = (s, seed = 1) => scatterPieces(s, seededRandom(seed)).map((o, i) => ({ _id: `g${i}`, pieces: [i], ...o, z: i, heldBy: null }));

test("grids stay close to the asked size with squarish pieces", () => {
  for (const [w, h] of [[4000, 3000], [3000, 4000], [1000, 1000], [1920, 1080], [2500, 1000]]) {
    for (const size of PUZZLE_SIZES) {
      const { rows, cols } = puzzleGrid(size, w, h);
      const aspect = w / cols / (h / rows);
      assert.ok(Math.abs(rows * cols - size) / size <= 0.25, `${w}x${h} ${size}: ${cols}x${rows}`);
      assert.ok(aspect > 0.6 && aspect < 1.67, `${w}x${h} ${size}: piece aspect ${aspect}`);
    }
  }
  assert.deepEqual(puzzleGrid(48, 4000, 3000), { rows: 6, cols: 8 });
});

test("size options keep their targets while labels follow the selected photo", () => {
  assert.deepEqual(puzzleSizeOptions(null).map((o) => o.label), ["12", "24", "48", "96"]);
  const options = puzzleSizeOptions({ width: 512, height: 512 });
  assert.deepEqual(options.map((o) => o.value), PUZZLE_SIZES);
  assert.deepEqual(options.map((o) => o.label), ["12", "25", "49", "100"]);
});

test("the same seed cuts the same pieces, and they tile the photo exactly", () => {
  assert.deepEqual(pieceOutlines(spec), pieceOutlines({ ...spec }));
  assert.notDeepEqual(pieceOutlines(spec), pieceOutlines({ ...spec, seed: 8 }));
  const { width, height } = boardSize(spec);
  const total = pieceOutlines(spec).reduce((s, o) => s + area(outlinePolygon(o, 40)), 0);
  assert.ok(Math.abs(total - width * height) < 1);
});

test("pieces start on the table without covering each other's cells", () => {
  for (const size of PUZZLE_SIZES) {
    for (const [width, height] of [[4000, 3000], [1000, 2500], [1000, 1000]]) {
      const s = { width, height, ...puzzleGrid(size, width, height), seed: 3 };
      const table = tableRect(s);
      const cells = start(s).map((g) => { const c = pieceCell(s, g.pieces[0]); return { ...c, x: c.x + g.dx, y: c.y + g.dy }; });
      cells.forEach((a, i) => {
        assert.ok(a.x >= table.x - 1e-6 && a.y >= table.y - 1e-6);
        assert.ok(a.x + a.width <= table.x + table.width + 1e-6 && a.y + a.height <= table.y + table.height + 1e-6);
        for (const b of cells.slice(i + 1)) {
          assert.ok(a.x + a.width <= b.x + 1e-6 || b.x + b.width <= a.x + 1e-6 || a.y + a.height <= b.y + 1e-6 || b.y + b.height <= a.y + 1e-6);
        }
      });
    }
  }
});

test("only true neighbours join", () => {
  const far = Array.from({ length: 12 }, (_, i) => ({ _id: `g${i}`, pieces: [i], dx: i * 5000, dy: 0, z: i }));
  for (let i = 1; i < 12; i++) {
    const groups = far.map((g) => (g._id === `g${i}` ? { ...g, dx: 100, dy: 50 } : g));
    const joined = settleGroup(spec, groups, "g0", 104, 53).absorbed.length === 1;
    assert.equal(joined, i === 1 || i === 4, `piece 0 with ${i}`);
  }
});

test("a moved group joins through any of its pieces and lands on the still one", () => {
  const groups = [
    { _id: "a", pieces: [0, 1], dx: 200, dy: 0, z: 1 },
    { _id: "b", pieces: [2], dx: 0, dy: 0, z: 2 },
    { _id: "c", pieces: [3], dx: 2, dy: 0, z: 3 },
  ];
  const r = settleGroup(spec, groups, "a", 10, 5);
  assert.deepEqual(r.pieces, [0, 1, 2, 3]);
  assert.deepEqual([r.dx, r.dy, r.z], [0, 0, 4]);
});

test("held groups never join, and a missing group is ignored", () => {
  const groups = [
    { _id: "a", pieces: [0], dx: 90, dy: 0, z: 1 },
    { _id: "b", pieces: [1], dx: 0, dy: 0, z: 2, heldBy: "someone" },
  ];
  assert.equal(settleGroup(spec, groups, "a", 0, 0).absorbed.length, 0);
  assert.equal(settleGroup(spec, groups, "gone", 0, 0), null);
  assert.equal(applyDrop(spec, groups, "gone", 0, 0), groups);
});

test("every size can be solved from its starting layout", () => {
  for (const size of PUZZLE_SIZES) {
    const s = { width: 1600, height: 1200, ...puzzleGrid(size, 1600, 1200), seed: size };
    let groups = start(s, size);
    for (let i = 0; i < size && groups.length > 1; i++) {
      const g = groups.find((x) => x.pieces.includes(i));
      groups = applyDrop(s, groups, g._id, 3, -3);
    }
    assert.equal(groups.length, 1);
    assert.equal(groups[0].pieces.length, s.rows * s.cols);
  }
});

test("picks the top piece under the pointer and keeps groups on the table", () => {
  const polygons = pieceOutlines(spec).map((o) => outlinePolygon(o));
  const c = pieceCell(spec, 0);
  const groups = [
    { _id: "low", pieces: [0], dx: 0, dy: 0, z: 1 },
    { _id: "high", pieces: [1], dx: -c.width, dy: 0, z: 5 },
  ];
  const [x, y] = [c.width / 2, c.height / 2];
  assert.equal(groupAt(polygons, groups, x, y)._id, "high");
  assert.equal(groupAt(polygons, groups, x, y, (g) => g._id !== "high")._id, "low");
  assert.equal(groupAt(polygons, groups, -400, -300), null);
  const joined = { _id: "joined", pieces: [0, 1], dx: 0, dy: 0, z: 99 };
  assert.equal(groupAt(polygons, [joined, groups[0]], x, y)._id, "low", "loose pieces lie on joined ones");
  const table = tableRect(spec);
  assert.equal(clampOffset(spec, [0], -9999, 0).dx, table.x);
});

test("bad photos are refused and progress never rounds up to done", () => {
  assert.equal(puzzleImageProblem(1000, 800), null);
  assert.match(puzzleImageProblem(100, 800), /small/);
  assert.match(puzzleImageProblem(5000, 1000), /thin/);
  assert.match(puzzleImageProblem(NaN, 1000), /read/);
  assert.equal(puzzleProgressLabel(96, 2), "99% of 96 pieces");
  assert.equal(puzzleProgressLabel(96, 1), "Finished, 96 pieces");
});
