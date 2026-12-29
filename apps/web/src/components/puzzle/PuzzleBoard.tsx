"use client";

import {
  boardSize,
  clampOffset,
  compareDepth,
  groupAt,
  outlinePath,
  outlinePolygon,
  pieceCell,
  pieceOutlines,
  puzzleProgressLabel,
  tabPadding,
  tableRect,
} from "@r/shared";
import { useEffect, useMemo, useRef, useState } from "react";
import { avatarColor, Button, IconButton, Spinner, Text } from "@/components/ui";
import { showError } from "@/components/Dialog";
import type { Id } from "@/lib/api";
import { useColors } from "@/theme/ThemeProvider";
import type { Drag, Group, Puzzle } from "./usePuzzle";

/** Others see a drag this often. */
const SEND_MS = 125;
/** Holding still also has to be reported now and then, or the server lets go. */
const KEEP_HOLD_MS = 4000;
/** How quickly pieces glide to where the server says they are. */
const GLIDE_MS = 55;
const MAX_ZOOM = 6;

type View = { scale: number; x: number; y: number };
type Held = { groupId: Id<"puzzleGroups">; pieces: number[]; dx: number; dy: number; fromX: number; fromY: number };

type Props = {
  puzzle: Puzzle;
  groups: Group[];
  drags: Drag[];
  solo: boolean;
  meId: string;
  members: { _id: string; name: string }[];
  grab: (args: { groupId: Id<"puzzleGroups"> }) => Promise<boolean>;
  drag: (args: { groupId: Id<"puzzleGroups">; dx: number; dy: number }) => Promise<unknown>;
  drop: (args: { groupId: Id<"puzzleGroups">; dx: number; dy: number }) => Promise<unknown>;
  className?: string;
};

/**
 * Loads the photo once. Storage URLs can change each time the puzzle refreshes,
 * and reloading would reset the table in the middle of a game.
 */
function useImage(url: string | null) {
  const [source, setSource] = useState({ url, attempt: 0 });
  const [loaded, setLoaded] = useState<{ source: typeof source; image: HTMLImageElement | null } | null>(null);
  useEffect(() => {
    if (!source.url) return;
    let current = true;
    const image = new Image();
    image.onload = () => current && setLoaded({ source, image });
    image.onerror = () => current && setLoaded({ source, image: null });
    image.src = source.url;
    return () => {
      current = false;
    };
  }, [source]);
  const settled = loaded?.source === source ? loaded : null;
  return {
    image: settled?.image ?? null,
    failed: source.url === null || settled?.image === null,
    retry: () => setSource((s) => ({ url, attempt: s.attempt + 1 })),
  };
}

/** The jigsaw table: drag pieces, drag the table to move around, scroll or pinch to zoom. */
export function PuzzleBoard({ puzzle, className = "", ...rest }: Props) {
  const { image, failed, retry } = useImage(puzzle.imageUrl);
  return (
    <div className={`flex min-h-0 flex-col gap-2 ${className}`}>
      {image ? (
        <Table puzzle={puzzle} image={image} {...rest} />
      ) : (
        <div className="flex h-full flex-col items-center justify-center gap-3 p-5 text-center">
          {failed ? (
            <>
              <Text>Couldn’t load the puzzle’s photo.</Text>
              {puzzle.imageUrl ? <Button small title="Try again" onPress={retry} /> : null}
            </>
          ) : (
            <Spinner size={26} />
          )}
        </div>
      )}
    </div>
  );
}

function Table({
  puzzle,
  image,
  groups,
  drags,
  solo,
  meId,
  members,
  grab,
  drag,
  drop,
}: Omit<Props, "className"> & { image: HTMLImageElement }) {
  const c = useColors();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [peek, setPeek] = useState(false);
  const { width, height, rows, cols, seed } = puzzle;

  const cut = useMemo(() => {
    const spec = { width, height, rows, cols, seed };
    const outlines = pieceOutlines(spec);
    const paths = outlines.map((o) => new Path2D(outlinePath(o)));
    return { spec, paths, polygons: outlines.map((o) => outlinePolygon(o)), table: tableRect(spec) };
  }, [width, height, rows, cols, seed]);

  /** Each piece drawn once, tabs included, so moving it is just copying a picture. */
  const pictures = useMemo(() => {
    const board = boardSize(cut.spec);
    const pad = tabPadding(cut.spec);
    const detail = Math.min(2, image.naturalWidth / board.width);
    return cut.paths.map((path, i) => {
      const cell = pieceCell(cut.spec, i);
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil((cell.width + pad * 2) * detail);
      canvas.height = Math.ceil((cell.height + pad * 2) * detail);
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.scale(detail, detail);
        ctx.translate(pad - cell.x, pad - cell.y);
        ctx.save();
        ctx.clip(path);
        ctx.drawImage(image, 0, 0, board.width, board.height);
        ctx.restore();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = "rgba(30,13,22,0.45)";
        ctx.stroke(path);
      }
      return { canvas, x: cell.x - pad, y: cell.y - pad, width: canvas.width / detail, height: canvas.height / detail };
    });
  }, [cut, image]);

  // The drawing loop and pointer handlers read the latest props from here.
  const latest = useRef({ groups, drags, members, solo, meId, grab, drag, drop, rule: c.rule, surface: c.surface });
  const controls = useRef<{ fit: () => void; zoom: (by: number) => void; wake: () => void } | null>(null);
  useEffect(() => {
    latest.current = { groups, drags, members, solo, meId, grab, drag, drop, rule: c.rule, surface: c.surface };
    controls.current?.wake();
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const { spec, paths, polygons, table } = cut;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const shown = new Map<number, { x: number; y: number }>();
    const pointers = new Map<number, { x: number; y: number }>();
    let view: View = { scale: 1, x: 0, y: 0 };
    let size = { width: 0, height: 0 };
    let fitted = true;
    let held: Held | null = null;
    // After a drop, keep showing it there until the new table arrives.
    let landing: { held: Held; before: Group[] } | null = null;
    let frame = 0;
    let lastFrame = 0;
    let sendTimer = 0;

    const fitScale = () => Math.min(size.width / table.width, size.height / table.height);
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };

    const keepInView = () => {
      // The middle of the screen always stays over the table.
      const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
      const midX = size.width / 2;
      const midY = size.height / 2;
      view.x = clamp(view.x, midX - (table.x + table.width) * view.scale, midX - table.x * view.scale);
      view.y = clamp(view.y, midY - (table.y + table.height) * view.scale, midY - table.y * view.scale);
    };
    const fit = () => {
      const scale = fitScale();
      view = {
        scale,
        x: size.width / 2 - (table.x + table.width / 2) * scale,
        y: size.height / 2 - (table.y + table.height / 2) * scale,
      };
      fitted = true;
      wake();
    };
    const zoomAt = (by: number, x: number, y: number) => {
      const scale = Math.min(fitScale() * MAX_ZOOM, Math.max(fitScale(), view.scale * by));
      if (scale === fitScale()) return fit();
      const real = scale / view.scale;
      view = { scale, x: x - (x - view.x) * real, y: y - (y - view.y) * real };
      fitted = false;
      keepInView();
      wake();
    };
    const toTable = (p: { x: number; y: number }) => ({ x: (p.x - view.x) / view.scale, y: (p.y - view.y) / view.scale });

    /** Where a group should be drawn, and who's moving it. */
    const placeOf = (g: Group) => {
      const own = held ?? landing?.held;
      if (own?.groupId === g._id) return { dx: own.dx, dy: own.dy, by: null, mine: held !== null };
      const remote = g.heldBy ? latest.current.drags.find((d) => d.groupId === g._id && d.userId === g.heldBy) : undefined;
      return remote
        ? { dx: remote.dx, dy: remote.dy, by: remote.userId, mine: false }
        : { dx: g.dx, dy: g.dy, by: null, mine: false };
    };

    function draw(now: number) {
      frame = 0;
      if (!canvas || !ctx) return;
      const { groups: all, members: people, rule, surface } = latest.current;
      if (landing && landing.before !== all) landing = null;
      if (held && !all.some((g) => g._id === held?.groupId)) held = null;

      const ratio = window.devicePixelRatio || 1;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(ratio * view.scale, 0, 0, ratio * view.scale, ratio * view.x, ratio * view.y);
      ctx.fillStyle = surface;
      ctx.strokeStyle = rule;
      ctx.lineWidth = 1.5 / view.scale;
      ctx.beginPath();
      ctx.roundRect(table.x, table.y, table.width, table.height, 24);
      ctx.fill();
      ctx.stroke();

      const ease = still.matches ? 1 : 1 - Math.exp(-Math.min(64, now - lastFrame || 16) / GLIDE_MS);
      let moving = false;
      const labels: { x: number; y: number; name: string; color: string }[] = [];
      const order = all
        .map((g) => ({ g, place: placeOf(g) }))
        .sort((a, b) => Number(a.place.mine) - Number(b.place.mine) || Number(!!a.place.by) - Number(!!b.place.by) || compareDepth(a.g, b.g));
      for (const { g, place } of order) {
        const color = place.by ? avatarColor(place.by) : null;
        let top: { x: number; y: number } | null = null;
        for (const piece of g.pieces) {
          const at = shown.get(piece) ?? { x: place.dx, y: place.dy };
          if (place.mine) {
            at.x = place.dx;
            at.y = place.dy;
          } else {
            at.x += (place.dx - at.x) * ease;
            at.y += (place.dy - at.y) * ease;
            if (Math.hypot(place.dx - at.x, place.dy - at.y) > 0.3) moving = true;
            else {
              at.x = place.dx;
              at.y = place.dy;
            }
          }
          shown.set(piece, at);
          const picture = pictures[piece];
          if (!picture) continue;
          ctx.drawImage(picture.canvas, picture.x + at.x, picture.y + at.y, picture.width, picture.height);
          if (color) {
            ctx.save();
            ctx.translate(at.x, at.y);
            ctx.strokeStyle = color;
            ctx.lineWidth = 2.5 / view.scale;
            ctx.stroke(paths[piece]!);
            ctx.restore();
          }
          const cell = pieceCell(spec, piece);
          if (!top || cell.y + at.y < top.y) top = { x: cell.x + cell.width / 2 + at.x, y: cell.y + at.y };
        }
        const name = place.by ? people.find((m) => m._id === place.by)?.name : null;
        if (top && color && name) labels.push({ ...top, name, color });
      }

      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.font = "600 12px Figtree, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const l of labels) {
        const x = l.x * view.scale + view.x;
        const y = l.y * view.scale + view.y - 16;
        const w = ctx.measureText(l.name).width + 16;
        ctx.fillStyle = l.color;
        ctx.beginPath();
        ctx.roundRect(x - w / 2, y - 10, w, 20, 10);
        ctx.fill();
        ctx.fillStyle = "#4A1024";
        ctx.fillText(l.name, x, y + 0.5);
      }

      lastFrame = moving ? now : 0;
      if (moving) wake();
    }

    const resize = () => {
      const box = canvas.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const ratio = window.devicePixelRatio || 1;
      size = { width: box.width, height: box.height };
      canvas.width = Math.round(box.width * ratio);
      canvas.height = Math.round(box.height * ratio);
      if (fitted || view.scale < fitScale()) fit();
      else keepInView();
      // Setting the size clears the canvas, so draw now rather than flash.
      cancelAnimationFrame(frame);
      draw(performance.now());
    };

    const startSending = () => {
      let sent = { x: NaN, y: NaN, at: performance.now() };
      let busy = false;
      window.clearInterval(sendTimer);
      sendTimer = window.setInterval(() => {
        if (!held || busy) return;
        const quiet = held.dx === sent.x && held.dy === sent.y;
        if (quiet && performance.now() - sent.at < KEEP_HOLD_MS) return;
        sent = { x: held.dx, y: held.dy, at: performance.now() };
        busy = true;
        latest.current
          .drag({ groupId: held.groupId, dx: held.dx, dy: held.dy })
          .catch(() => {})
          .finally(() => {
            busy = false;
          });
      }, SEND_MS);
    };

    const pickUp = (g: Group, at: { x: number; y: number }) => {
      const mine: Held = { groupId: g._id, pieces: g.pieces, dx: g.dx, dy: g.dy, fromX: at.x - g.dx, fromY: at.y - g.dy };
      held = mine;
      landing = null;
      if (latest.current.solo) return;
      const letGo = () => {
        if (held === mine) held = null;
        if (landing?.held === mine) landing = null;
        wake();
      };
      latest.current.grab({ groupId: g._id }).then((ok) => {
        if (!ok) letGo();
      }, letGo);
      startSending();
    };

    const putDown = () => {
      window.clearInterval(sendTimer);
      if (!held) return;
      const done = held;
      held = null;
      const mine = { held: done, before: latest.current.groups };
      landing = mine;
      latest.current
        .drop({ groupId: done.groupId, dx: done.dx, dy: done.dy })
        .catch((e) => showError("Couldn't move that piece", e))
        .finally(() => {
          if (landing === mine) landing = null;
          wake();
        });
      wake();
    };

    const point = (e: PointerEvent | WheelEvent) => {
      const box = canvas.getBoundingClientRect();
      return { x: e.clientX - box.left, y: e.clientY - box.top };
    };
    const canPick = (g: Group) => !g.heldBy || g.heldBy === latest.current.meId;

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || pointers.size >= 2) return;
      canvas.setPointerCapture(e.pointerId);
      const p = point(e);
      pointers.set(e.pointerId, p);
      if (pointers.size === 2) {
        // A second finger means zooming, not moving a piece.
        putDown();
        return;
      }
      const at = toTable(p);
      const hit = groupAt(polygons, latest.current.groups, at.x, at.y, canPick);
      if (hit) pickUp(hit, at);
      canvas.style.cursor = "grabbing";
      wake();
    };
    const onMove = (e: PointerEvent) => {
      const p = point(e);
      const before = pointers.get(e.pointerId);
      if (!before) {
        const at = toTable(p);
        canvas.style.cursor = groupAt(polygons, latest.current.groups, at.x, at.y, canPick) ? "grab" : "default";
        return;
      }
      if (pointers.size === 2) {
        const other = [...pointers].find(([id]) => id !== e.pointerId)![1];
        const spread = (a: typeof p) => Math.max(1, Math.hypot(a.x - other.x, a.y - other.y));
        view.x += (p.x - before.x) / 2;
        view.y += (p.y - before.y) / 2;
        pointers.set(e.pointerId, p);
        zoomAt(spread(p) / spread(before), (p.x + other.x) / 2, (p.y + other.y) / 2);
        return;
      }
      pointers.set(e.pointerId, p);
      if (held) {
        const at = toTable(p);
        Object.assign(held, clampOffset(spec, held.pieces, at.x - held.fromX, at.y - held.fromY));
      } else {
        view.x += p.x - before.x;
        view.y += p.y - before.y;
        fitted = false;
        keepInView();
      }
      wake();
    };
    const onUp = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId)) return;
      if (held && e.type === "pointerup") onMove(e);
      pointers.delete(e.pointerId);
      putDown();
      canvas.style.cursor = "default";
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = point(e);
      const lines = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1;
      zoomAt(Math.exp(-e.deltaY * lines * (e.ctrlKey ? 0.01 : 0.0016)), p.x, p.y);
    };

    controls.current = { fit, zoom: (by) => zoomAt(by, size.width / 2, size.height / 2), wake };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      putDown();
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.current = null;
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("wheel", onWheel);
    };
  }, [cut, pictures]);

  return (
    <>
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-[22px]">
        <canvas
          ref={canvasRef}
          role="img"
          aria-hidden={peek}
          aria-label={`Jigsaw puzzle. ${puzzleProgressLabel(puzzle.pieceCount, groups.length)}.`}
          className="absolute inset-0 h-full w-full touch-none select-none"
        />
        {peek ? (
          <button
            type="button"
            className="absolute inset-0 cursor-pointer"
            style={{ backgroundColor: c.bg }}
            aria-label="Return to puzzle"
            onClick={() => setPeek(false)}
          >
            <img src={image.src} alt="The finished picture" className="h-full w-full object-contain" />
          </button>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center justify-between gap-2">
        <Button
          small
          kind={peek ? "primary" : "secondary"}
          icon={peek ? "back" : "eye"}
          title={peek ? "Back to puzzle" : "View photo"}
          onPress={() => setPeek((p) => !p)}
        />
        {!peek ? (
          <div className="flex gap-1">
            <IconButton name="minus" label="Zoom out" onPress={() => controls.current?.zoom(1 / 1.4)} />
            <IconButton name="plus" label="Zoom in" onPress={() => controls.current?.zoom(1.4)} />
            <IconButton name="fit" label="Show the whole table" onPress={() => controls.current?.fit()} />
          </div>
        ) : null}
      </div>
    </>
  );
}
