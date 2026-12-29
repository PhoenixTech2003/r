import {
  boardSize,
  clampOffset,
  compareDepth,
  groupAt,
  outlinePath,
  outlinePolygon,
  pieceOutlines,
  puzzleProgressLabel,
  tableRect,
  type PuzzleSpec,
} from "@r/shared";
import {
  Canvas,
  Group as SkiaGroup,
  ImageShader,
  Path,
  RoundedRect,
  Skia,
  useImage,
  type SkImage,
  type SkPath,
} from "@shopify/react-native-skia";
import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { makeMutable, useDerivedValue, useReducedMotion, withTiming, type SharedValue } from "react-native-reanimated";
import { showError } from "@/components/Dialog";
import { avatarColor, Button, IconButton, Text } from "@/components/ui";
import type { Id } from "@/lib/api";
import { useColors } from "@/theme/ThemeProvider";
import type { Drag, Group, Puzzle } from "./usePuzzle";

/** Others see a drag this often. */
const SEND_MS = 125;
/** Holding still also has to be reported now and then, or the server lets go. */
const KEEP_HOLD_MS = 4000;
const MAX_ZOOM = 6;

type Held = { groupId: Id<"puzzleGroups">; pieces: number[]; dx: number; dy: number; fromX: number; fromY: number };

type Props = {
  puzzle: Puzzle;
  groups: Group[];
  drags: Drag[];
  solo: boolean;
  meId: string;
  grab: (args: { groupId: Id<"puzzleGroups"> }) => Promise<boolean>;
  drag: (args: { groupId: Id<"puzzleGroups">; dx: number; dy: number }) => Promise<unknown>;
  drop: (args: { groupId: Id<"puzzleGroups">; dx: number; dy: number }) => Promise<unknown>;
  style?: StyleProp<ViewStyle>;
};

/** The jigsaw table: drag pieces, drag the table to move around, pinch to zoom. */
export function PuzzleBoard({ puzzle, style, ...rest }: Props) {
  // Storage URLs can change each time the puzzle refreshes, and reloading the
  // photo would reset the table in the middle of a game. Only retrying takes a new one.
  const [source, setSource] = useState({ url: puzzle.imageUrl, attempt: 0 });
  return (
    <View style={[{ gap: 8 }, style]}>
      {source.url ? (
        <PhotoLoader
          key={source.attempt}
          url={source.url}
          puzzle={puzzle}
          onRetry={() => setSource((s) => ({ url: puzzle.imageUrl, attempt: s.attempt + 1 }))}
          {...rest}
        />
      ) : (
        <Centered>
          <Text style={{ textAlign: "center" }}>Couldn’t load the puzzle’s photo.</Text>
        </Centered>
      )}
    </View>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 20 }}>{children}</View>;
}

type TableProps = Omit<Props, "style"> & { url: string };

function PhotoLoader({ onRetry, ...rest }: TableProps & { onRetry: () => void }) {
  const c = useColors();
  const [failed, setFailed] = useState(false);
  const image = useImage(rest.url, () => setFailed(true));
  if (image) return <Table image={image} {...rest} />;
  return (
    <Centered>
      {failed ? (
        <>
          <Text style={{ textAlign: "center" }}>Couldn’t load the puzzle’s photo.</Text>
          <Button small title="Try again" onPress={onRetry} />
        </>
      ) : (
        <ActivityIndicator color={c.text} accessibilityLabel="Loading puzzle" />
      )}
    </Centered>
  );
}

type Spot = { x: SharedValue<number>; y: SharedValue<number> };

function Piece({
  path,
  spot,
  image,
  width,
  height,
  holder,
}: {
  path: SkPath;
  spot: Spot;
  image: SkImage;
  width: number;
  height: number;
  holder: string | null;
}) {
  const transform = useDerivedValue(() => [{ translateX: spot.x.get() }, { translateY: spot.y.get() }]);
  return (
    <SkiaGroup transform={transform}>
      <Path path={path}>
        <ImageShader image={image} fit="fill" x={0} y={0} width={width} height={height} />
      </Path>
      <Path
        path={path}
        style="stroke"
        strokeWidth={holder ? 6 : 1.6}
        color={holder ? avatarColor(holder) : "rgba(30,13,22,0.45)"}
      />
    </SkiaGroup>
  );
}

/** What the touch handling needs from the latest render. */
type Live = Pick<Props, "groups" | "drags" | "solo" | "meId" | "grab" | "drag" | "drop"> & { still: boolean };

/**
 * The board's shapes, where everything is drawn, and what the fingers are
 * doing. It writes straight to shared values, so moving a piece never
 * re-renders the board.
 */
function createTable(spec: PuzzleSpec, first: Live, onLift: (groupId: string | null) => void) {
  const outlines = pieceOutlines(spec);
  const paths = outlines.map((o) => Skia.Path.MakeFromSVGString(outlinePath(o)) ?? Skia.Path.Make());
  const polygons = outlines.map((o) => outlinePolygon(o));
  const table = tableRect(spec);
  const spots: Spot[] = outlines.map(() => ({ x: makeMutable(0), y: makeMutable(0) }));
  for (const g of first.groups) {
    for (const piece of g.pieces) {
      spots[piece]?.x.set(g.dx);
      spots[piece]?.y.set(g.dy);
    }
  }
  const camera = { scale: makeMutable(1), x: makeMutable(0), y: makeMutable(0) };

  let live = first;
  let view = { scale: 1, x: 0, y: 0 };
  let size = { width: 0, height: 0 };
  let fitted = true;
  let held: Held | null = null;
  // After a drop, leave the pieces there until the new table arrives.
  let landing: { held: Held; before: Group[] } | null = null;
  let lastPan = { x: 0, y: 0 };
  let lastPinch = { scale: 1, x: 0, y: 0 };
  let timer: ReturnType<typeof setInterval> | undefined;

  /** Glides every piece that isn't under this finger to where the server has it. */
  const placePieces = () => {
    const { groups, drags, still } = live;
    if (landing && landing.before !== groups) landing = null;
    if (held && !groups.some((g) => g._id === held?.groupId)) held = null;
    const own = held ?? landing?.held;
    for (const g of groups) {
      if (own?.groupId === g._id) continue;
      const remote = g.heldBy ? drags.find((d) => d.groupId === g._id && d.userId === g.heldBy) : undefined;
      const { dx, dy } = remote ?? g;
      for (const piece of g.pieces) {
        spots[piece]?.x.set(still ? dx : withTiming(dx, { duration: 130 }));
        spots[piece]?.y.set(still ? dy : withTiming(dy, { duration: 130 }));
      }
    }
  };

  const fitScale = () => Math.min(size.width / table.width, size.height / table.height);
  const showView = () => {
    camera.scale.set(view.scale);
    camera.x.set(view.x);
    camera.y.set(view.y);
  };
  const keepInView = () => {
    // The middle of the screen always stays over the table.
    const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
    const midX = size.width / 2;
    const midY = size.height / 2;
    view.x = clamp(view.x, midX - (table.x + table.width) * view.scale, midX - table.x * view.scale);
    view.y = clamp(view.y, midY - (table.y + table.height) * view.scale, midY - table.y * view.scale);
    showView();
  };
  const fit = () => {
    const scale = fitScale();
    view = {
      scale,
      x: size.width / 2 - (table.x + table.width / 2) * scale,
      y: size.height / 2 - (table.y + table.height / 2) * scale,
    };
    fitted = true;
    showView();
  };
  const zoomAt = (by: number, x: number, y: number) => {
    const scale = Math.min(fitScale() * MAX_ZOOM, Math.max(fitScale(), view.scale * by));
    if (scale === fitScale()) return fit();
    const real = scale / view.scale;
    view = { scale, x: x - (x - view.x) * real, y: y - (y - view.y) * real };
    fitted = false;
    keepInView();
  };
  const toTable = (x: number, y: number) => ({ x: (x - view.x) / view.scale, y: (y - view.y) / view.scale });

  const letGo = (mine: Held) => {
    if (held === mine) held = null;
    if (landing?.held === mine) landing = null;
    placePieces();
  };

  const startSending = () => {
    let sent = { x: NaN, y: NaN, at: Date.now() };
    let busy = false;
    clearInterval(timer);
    timer = setInterval(() => {
      if (!held || busy) return;
      if (held.dx === sent.x && held.dy === sent.y && Date.now() - sent.at < KEEP_HOLD_MS) return;
      sent = { x: held.dx, y: held.dy, at: Date.now() };
      busy = true;
      live
        .drag({ groupId: held.groupId, dx: held.dx, dy: held.dy })
        .catch(() => {})
        .finally(() => {
          busy = false;
        });
    }, SEND_MS);
  };

  const pickUp = (x: number, y: number) => {
    lastPan = { x, y };
    const at = toTable(x, y);
    const g = groupAt(polygons, live.groups, at.x, at.y, (o) => !o.heldBy || o.heldBy === live.meId);
    if (!g) return;
    const mine: Held = { groupId: g._id, pieces: g.pieces, dx: g.dx, dy: g.dy, fromX: at.x - g.dx, fromY: at.y - g.dy };
    held = mine;
    landing = null;
    onLift(g._id);
    if (live.solo) return;
    live.grab({ groupId: g._id }).then(
      (ok) => {
        if (!ok) letGo(mine);
      },
      () => letGo(mine),
    );
    startSending();
  };

  const move = (x: number, y: number) => {
    if (held) {
      const at = toTable(x, y);
      const { dx, dy } = clampOffset(spec, held.pieces, at.x - held.fromX, at.y - held.fromY);
      held.dx = dx;
      held.dy = dy;
      for (const piece of held.pieces) {
        spots[piece]?.x.set(dx);
        spots[piece]?.y.set(dy);
      }
    } else {
      view.x += x - lastPan.x;
      view.y += y - lastPan.y;
      fitted = false;
      keepInView();
    }
    lastPan = { x, y };
  };

  const putDown = () => {
    clearInterval(timer);
    onLift(null);
    if (!held) return;
    const mine = held;
    held = null;
    landing = { held: mine, before: live.groups };
    live
      .drop({ groupId: mine.groupId, dx: mine.dx, dy: mine.dy })
      .catch((e) => showError("Couldn't move that piece", e))
      .finally(() => letGo(mine));
  };

  return {
    paths,
    spots,
    table,
    camera,
    board: boardSize(spec),
    fit,
    pickUp,
    move,
    putDown,
    zoom: (by: number) => zoomAt(by, size.width / 2, size.height / 2),
    pinchStart: (scale: number, x: number, y: number) => {
      lastPinch = { scale, x, y };
    },
    pinchMove: (scale: number, x: number, y: number) => {
      view.x += x - lastPinch.x;
      view.y += y - lastPinch.y;
      zoomAt(scale / lastPinch.scale, x, y);
      lastPinch = { scale, x, y };
    },
    resize: (width: number, height: number) => {
      size = { width, height };
      if (fitted || view.scale < fitScale()) fit();
      else keepInView();
    },
    update: (next: Live) => {
      const moved = next.groups !== live.groups || next.drags !== live.drags;
      live = next;
      if (moved) placePieces();
    },
  };
}

function Table({ puzzle, url, image, groups, drags, solo, meId, grab, drag, drop }: TableProps & { image: SkImage }) {
  const c = useColors();
  const still = useReducedMotion();
  const [peek, setPeek] = useState(false);
  const [liftedId, setLiftedId] = useState<string | null>(null);
  // The board is keyed by puzzle, and a puzzle's cuts never change.
  const [table] = useState(() =>
    createTable(puzzle, { groups, drags, solo, meId, grab, drag, drop, still }, setLiftedId),
  );
  useEffect(() => {
    table.update({ groups, drags, solo, meId, grab, drag, drop, still });
  });
  useEffect(() => () => table.putDown(), [table]);

  const { camera } = table;
  const viewTransform = useDerivedValue(() => [
    { translateX: camera.x.get() },
    { translateY: camera.y.get() },
    { scale: camera.scale.get() },
  ]);

  // One finger moves a piece or the table. A second finger drops the piece and zooms.
  const pan = Gesture.Pan()
    .runOnJS(true)
    .maxPointers(1)
    .minDistance(0)
    .onBegin((e) => table.pickUp(e.x, e.y))
    .onUpdate((e) => table.move(e.x, e.y))
    .onFinalize((e, success) => {
      // A quick drag can end between move events. Use the release point unless cancelled.
      if (success) table.move(e.x, e.y);
      table.putDown();
    });
  const pinch = Gesture.Pinch()
    .runOnJS(true)
    .onStart((e) => table.pinchStart(e.scale, e.focalX, e.focalY))
    .onUpdate((e) => table.pinchMove(e.scale, e.focalX, e.focalY));

  const drawn = groups
    .slice()
    .sort((a, b) => Number(a._id === liftedId) - Number(b._id === liftedId) || compareDepth(a, b))
    .flatMap((g) => g.pieces.map((piece) => ({ piece, holder: g.heldBy !== meId ? g.heldBy : null })));

  return (
    <>
      <View style={{ flex: 1, borderRadius: 22, overflow: "hidden" }}>
        <GestureDetector gesture={Gesture.Simultaneous(pan, pinch)}>
          <View
            style={{ flex: 1 }}
            accessible={!peek}
            accessibilityRole="image"
            accessibilityLabel={`Jigsaw puzzle. ${puzzleProgressLabel(puzzle.pieceCount, groups.length)}.`}
            onLayout={(e) => table.resize(e.nativeEvent.layout.width, e.nativeEvent.layout.height)}
          >
            <Canvas style={{ flex: 1 }} pointerEvents="none">
              <SkiaGroup transform={viewTransform}>
                <RoundedRect {...table.table} r={24} color={c.surface} />
                {drawn.map(({ piece, holder }) => (
                  <Piece
                    key={piece}
                    path={table.paths[piece]!}
                    spot={table.spots[piece]!}
                    image={image}
                    width={table.board.width}
                    height={table.board.height}
                    holder={holder}
                  />
                ))}
              </SkiaGroup>
            </Canvas>
          </View>
        </GestureDetector>
        {peek ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Return to puzzle"
            onPress={() => setPeek(false)}
            style={{ position: "absolute", inset: 0, backgroundColor: c.bg }}
          >
            <Image source={{ uri: url }} contentFit="contain" accessibilityLabel="The finished picture" style={{ flex: 1 }} />
          </Pressable>
        ) : null}
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <Button
          small
          kind={peek ? "primary" : "secondary"}
          icon={peek ? "back" : "eye"}
          title={peek ? "Back to puzzle" : "View photo"}
          onPress={() => setPeek((p) => !p)}
        />
        {!peek ? (
          <View style={{ flexDirection: "row", gap: 4 }}>
            <IconButton name="minus" label="Zoom out" onPress={() => table.zoom(1 / 1.4)} />
            <IconButton name="plus" label="Zoom in" onPress={() => table.zoom(1.4)} />
            <IconButton name="fit" label="Show the whole table" onPress={table.fit} />
          </View>
        ) : null}
      </View>
    </>
  );
}
