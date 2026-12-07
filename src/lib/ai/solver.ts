import type { SceneNode } from "@/lib/scene/types";
import { openingNodes, slabNode, wallNode, yawOf, type Point } from "./nodes";
import type { RoomSpec, SceneSpec } from "./spec";

const WALL_HEIGHT = 3.0;
const SLAB_THICKNESS = 0.2;
const LEVEL_HEIGHT = WALL_HEIGHT + SLAB_THICKNESS;
const PUBLIC_TYPES = new Set(["living", "kitchen", "dining", "hall", "utility", "open"]);
const EXTERIOR_THICKNESS = 0.23;
const INTERIOR_THICKNESS = 0.12;
const DOOR_WIDTH = 0.9;
const WINDOW_WIDTH = 1.5;
const BATH_AREA = 4;
const MIN_PIECE = 0.05;
const EPS = 1e-6;

const MATERIAL_WORDS: Record<string, string> = {
  brick: "mat-brick",
  timber: "mat-timber",
  wood: "mat-timber",
  wooden: "mat-timber",
  glass: "mat-glass",
  concrete: "mat-concrete",
  stone: "mat-stone",
  marble: "mat-stone",
  plaster: "mat-plaster",
  stucco: "mat-plaster",
  metal: "mat-metal",
  steel: "mat-metal",
};

export interface Footprint {
  x: number;
  z: number;
  width: number;
  depth: number;
}

export interface SolveOptions {
  idPrefix?: string;
  footprint?: Footprint;
}

export interface SolveResult {
  nodes: SceneNode[];
  assumptions: string[];
}

interface Rect {
  id: string;
  type: RoomSpec["type"];
  x: number;
  y: number;
  w: number;
  d: number;
}

interface Piece {
  horizontal: boolean;
  coord: number;
  a: number;
  b: number;
  owners: string[];
  hasOpening: boolean;
}

function resolveMaterial(word: string | undefined, fallback: string, label: string, notes: string[]): string {
  if (!word) {
    notes.push(`No ${label} material stated; using ${fallback.replace("mat-", "")}.`);
    return fallback;
  }
  const hit = MATERIAL_WORDS[word.trim().toLowerCase()];
  if (hit) return hit;
  notes.push(`Unknown ${label} material "${word}"; using ${fallback.replace("mat-", "")}.`);
  return fallback;
}

function expandRooms(spec: SceneSpec, notes: string[]): RoomSpec[] {
  const unit = spec.building.unit === "ft" ? 0.09290304 : 1;
  const rooms: RoomSpec[] = [];
  for (const room of spec.rooms) {
    rooms.push({ ...room, area: room.area * unit });
    if (room.attached_bath) {
      rooms.push({ id: `${room.id}-bath`, type: "bathroom", area: BATH_AREA, adjacent: [room.id] });
      notes.push(`Attached bathroom of ${BATH_AREA} m² added next to ${room.id}.`);
    }
  }
  return rooms;
}

function orderByAdjacency(rooms: RoomSpec[]): RoomSpec[] {
  const byId = new Map(rooms.map((r) => [r.id, r]));
  const links = new Map<string, Set<string>>(rooms.map((r) => [r.id, new Set()]));
  for (const room of rooms) {
    for (const ref of room.adjacent ?? []) {
      if (byId.has(ref)) {
        links.get(room.id)!.add(ref);
        links.get(ref)!.add(room.id);
      }
    }
  }
  const seen = new Set<string>();
  const ordered: RoomSpec[] = [];
  const start = [...rooms].sort((a, b) => b.area - a.area);
  for (const root of start) {
    if (seen.has(root.id)) continue;
    const queue = [root.id];
    seen.add(root.id);
    while (queue.length) {
      const id = queue.shift()!;
      ordered.push(byId.get(id)!);
      for (const next of links.get(id)!) {
        if (!seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      }
    }
  }
  return ordered;
}

function packRooms(rooms: RoomSpec[]): { rects: Rect[]; width: number; depth: number } {
  const total = rooms.reduce((sum, r) => sum + r.area, 0);
  const rowCount = rooms.length <= 2 ? 1 : 2;
  const width = Math.sqrt(total * (rowCount === 1 ? 2.5 : 1.8));
  const target = total / rowCount;
  const rows: RoomSpec[][] = [[]];
  let rowArea = 0;
  for (const room of rooms) {
    const current = rows[rows.length - 1];
    if (current.length && rowArea + room.area / 2 > target && rows.length < rowCount) {
      rows.push([]);
      rowArea = 0;
    }
    rows[rows.length - 1].push(room);
    rowArea += room.area;
  }
  const rects: Rect[] = [];
  let y = 0;
  for (const row of rows) {
    const depth = row.reduce((sum, r) => sum + r.area, 0) / width;
    let x = 0;
    for (const room of row) {
      const w = room.area / depth;
      rects.push({ id: room.id, type: room.type, x, y, w, d: depth });
      x += w;
    }
    y += depth;
  }
  return { rects, width, depth: y };
}

function fitFootprint(rects: Rect[], width: number, depth: number, footprint?: Footprint): Rect[] {
  if (!footprint) return rects;
  const sx = footprint.width / width;
  const sy = footprint.depth / depth;
  return rects.map((r) => ({
    ...r,
    x: footprint.x + r.x * sx,
    y: footprint.z + r.y * sy,
    w: r.w * sx,
    d: r.d * sy,
  }));
}

function buildPieces(rects: Rect[]): Piece[] {
  const lines = new Map<string, { horizontal: boolean; coord: number; spans: { a: number; b: number; id: string }[] }>();
  const snap = (v: number) => Math.round(v * 1e4) / 1e4;
  const add = (horizontal: boolean, rawCoord: number, rawA: number, rawB: number, id: string) => {
    const coord = snap(rawCoord);
    const key = `${horizontal ? "h" : "v"}:${coord}`;
    const line = lines.get(key) ?? { horizontal, coord, spans: [] };
    line.spans.push({ a: snap(rawA), b: snap(rawB), id });
    lines.set(key, line);
  };
  for (const r of rects) {
    add(true, r.y, r.x, r.x + r.w, r.id);
    add(true, r.y + r.d, r.x, r.x + r.w, r.id);
    add(false, r.x, r.y, r.y + r.d, r.id);
    add(false, r.x + r.w, r.y, r.y + r.d, r.id);
  }
  const pieces: Piece[] = [];
  for (const line of lines.values()) {
    const cuts = [...new Set(line.spans.flatMap((s) => [s.a, s.b]))].sort((p, q) => p - q);
    let current: Piece | null = null;
    for (let i = 0; i + 1 < cuts.length; i++) {
      const a = cuts[i];
      const b = cuts[i + 1];
      const owners = line.spans.filter((s) => s.a <= a + EPS && s.b >= b - EPS).map((s) => s.id).sort();
      if (!owners.length) {
        current = null;
        continue;
      }
      if (current && current.owners.join() === owners.join() && Math.abs(current.b - a) < EPS) {
        current.b = b;
      } else {
        current = { horizontal: line.horizontal, coord: line.coord, a, b, owners, hasOpening: false };
        pieces.push(current);
      }
    }
  }
  return pieces;
}

function sideOf(piece: Piece, rect: Rect): "north" | "south" | "east" | "west" {
  if (piece.horizontal) return Math.abs(piece.coord - rect.y) < EPS ? "north" : "south";
  return Math.abs(piece.coord - rect.x) < EPS ? "west" : "east";
}

function pointOnPiece(piece: Piece, t: number): Point {
  return piece.horizontal ? [t, piece.coord] : [piece.coord, t];
}

function assignLevels(rooms: RoomSpec[], floors: number, notes: string[]): RoomSpec[][] {
  if (floors <= 1) return [orderByAdjacency(rooms)];
  const shared = rooms.filter((r) => PUBLIC_TYPES.has(r.type));
  const upstairs = rooms.filter((r) => !PUBLIC_TYPES.has(r.type));
  const upper = Math.min(floors - 1, upstairs.length);
  if (upper === 0 || !shared.length) {
    notes.push(`Only the ground floor has rooms; ${floors} floors were requested.`);
    return [orderByAdjacency(rooms)];
  }
  if (upper < floors - 1) notes.push(`Only ${upper + 1} floors have rooms; ${floors} were requested.`);
  const levels: RoomSpec[][] = [shared, ...Array.from({ length: upper }, () => [] as RoomSpec[])];
  const levelOf = new Map<string, number>();
  upstairs.forEach((room, i) => {
    const parent = room.id.endsWith("-bath") ? levelOf.get(room.adjacent?.[0] ?? "") : undefined;
    const level = parent ?? 1 + (i % upper);
    levelOf.set(room.id, level);
    levels[level].push(room);
  });
  return levels.map(orderByAdjacency);
}

function footprintOf(rects: Rect[]): Footprint {
  const x0 = Math.min(...rects.map((r) => r.x));
  const y0 = Math.min(...rects.map((r) => r.y));
  const x1 = Math.max(...rects.map((r) => r.x + r.w));
  const y1 = Math.max(...rects.map((r) => r.y + r.d));
  return { x: x0, z: y0, width: x1 - x0, depth: y1 - y0 };
}

interface LevelContext {
  nextId: (tag: string) => string;
  notes: string[];
  exteriorMat: string;
  floorMat: string;
}

function solveLevel(
  spec: SceneSpec,
  rooms: RoomSpec[],
  level: number,
  footprint: Footprint | undefined,
  ctx: LevelContext,
): { nodes: SceneNode[]; footprint: Footprint } {
  const { nextId, notes, exteriorMat, floorMat } = ctx;
  const baseY = level * LEVEL_HEIGHT;
  const packed = packRooms(rooms);
  const rects = fitFootprint(packed.rects, packed.width, packed.depth, footprint);
  const rectById = new Map(rects.map((r) => [r.id, r]));
  const isOpen = (id: string) => rectById.get(id)!.type === "open";

  const pieces = buildPieces(rects).filter((p) => !p.owners.every(isOpen));
  const nodes: SceneNode[] = [];
  const thicknessOf = (p: Piece) => (p.owners.length === 1 ? EXTERIOR_THICKNESS : INTERIOR_THICKNESS);
  const wallMatOf = (p: Piece) => (p.owners.length === 1 ? exteriorMat : "mat-plaster");

  const placements: { piece: Piece; kind: "door" | "window"; t: number; width: number }[] = [];
  const place = (piece: Piece | undefined, kind: "door" | "window", width: number, label: string) => {
    if (!piece || piece.hasOpening) {
      notes.push(`Skipped ${kind} for ${label}: no free wall segment.`);
      return;
    }
    const length = piece.b - piece.a;
    const fitted = Math.min(width, length - 0.6);
    if (fitted < 0.6) {
      notes.push(`Skipped ${kind} for ${label}: wall segment too short.`);
      return;
    }
    piece.hasOpening = true;
    placements.push({ piece, kind, t: (piece.a + piece.b) / 2, width: fitted });
  };

  const longest = (list: Piece[]) => [...list].sort((p, q) => q.b - q.a - (p.b - p.a))[0];
  const exteriorOf = (id: string, side?: string) =>
    pieces.filter((p) => p.owners.length === 1 && p.owners[0] === id && (!side || sideOf(p, rectById.get(id)!) === side));

  for (const opening of spec.openings ?? []) {
    const rect = rectById.get(opening.room);
    if (!rect) continue;
    const onSide = pieces.filter((p) => p.owners.includes(opening.room) && sideOf(p, rect) === opening.wall && !p.hasOpening);
    const exterior = onSide.filter((p) => p.owners.length === 1);
    if (opening.kind === "door" && level > 0) {
      const inner = longest(onSide.filter((p) => p.owners.length === 2));
      if (inner) place(inner, "door", opening.width ?? DOOR_WIDTH, `${opening.room} ${opening.wall}`);
      continue;
    }
    const pool = opening.kind === "window" ? exterior : exterior.length ? exterior : onSide;
    place(longest(pool.length ? pool : exteriorOf(opening.room).filter((p) => !p.hasOpening)), opening.kind, opening.width ?? (opening.kind === "door" ? DOOR_WIDTH : WINDOW_WIDTH), `${opening.room} ${opening.wall}`);
  }

  const first = rooms.find((r) => r.type !== "open") ?? rooms[0];
  const declared = new Set(rooms.flatMap((r) => (r.adjacent ?? []).map((o) => [r.id, o].sort().join("|"))));
  const linked = new Set([first.id]);
  while (linked.size < rooms.length) {
    const candidates = pieces.filter(
      (p) => p.owners.length === 2 && !p.hasOpening && p.b - p.a >= DOOR_WIDTH + 0.6 && p.owners.filter((o) => linked.has(o)).length === 1,
    );
    if (!candidates.length) break;
    const score = (p: Piece) => (declared.has(p.owners.join("|")) ? 1000 : 0) + (p.b - p.a);
    const choice = [...candidates].sort((p, q) => score(q) - score(p))[0];
    place(choice, "door", DOOR_WIDTH, choice.owners.join("/"));
    choice.owners.forEach((o) => linked.add(o));
  }

  const southMost = Math.max(...exteriorOf(first.id).filter((p) => p.horizontal).map((p) => p.coord), -Infinity);
  const entrance = exteriorOf(first.id).filter((p) => p.horizontal && p.coord === southMost && !p.hasOpening);
  if (level === 0) {
    place(longest(entrance) ?? longest(exteriorOf(first.id).filter((p) => !p.hasOpening)), "door", DOOR_WIDTH, `entrance of ${first.id}`);
  }

  for (const room of rooms) {
    if (room.type === "open" || room.type === "hall") continue;
    const hasWindow = placements.some((pl) => pl.kind === "window" && pl.piece.owners.includes(room.id));
    if (hasWindow) continue;
    const free = longest(exteriorOf(room.id).filter((p) => !p.hasOpening && p.b - p.a >= WINDOW_WIDTH));
    if (free) place(free, "window", WINDOW_WIDTH, room.id);
  }

  for (const piece of pieces) {
    const thickness = thicknessOf(piece);
    const material = wallMatOf(piece);
    const pad = piece.horizontal ? thickness / 2 : 0;
    const placement = placements.find((pl) => pl.piece === piece);
    const spans: [number, number][] = placement
      ? [
          [piece.a - pad, placement.t - placement.width / 2],
          [placement.t + placement.width / 2, piece.b + pad],
        ]
      : [[piece.a - pad, piece.b + pad]];
    for (const [a, b] of spans) {
      if (b - a < MIN_PIECE) continue;
      nodes.push(
        wallNode({
          id: nextId("wall"),
          from: pointOnPiece(piece, a),
          to: pointOnPiece(piece, b),
          height: WALL_HEIGHT,
          thickness,
          materialId: material,
          source: "ai",
          baseY,
        }),
      );
    }
    if (placement) {
      const centre = pointOnPiece(piece, placement.t);
      const dir = piece.horizontal ? [1, 0] : [0, 1];
      nodes.push(
        ...openingNodes({
          id: nextId(placement.kind),
          kind: placement.kind,
          centre,
          yaw: yawOf(dir[0], dir[1]),
          width: placement.width,
          thickness,
          wallHeight: WALL_HEIGHT,
          wallMaterialId: material,
          source: "ai",
          baseY,
        }),
      );
    }
  }

  for (const rect of rects) {
    const polygon: Point[] = [
      [rect.x, rect.y],
      [rect.x + rect.w, rect.y],
      [rect.x + rect.w, rect.y + rect.d],
      [rect.x, rect.y + rect.d],
    ];
    const open = rect.type === "open";
    const wet = rect.type === "bathroom" || rect.type === "kitchen";
    nodes.push(
      slabNode({
        id: nextId("floor"),
        type: "floor",
        polygon,
        thickness: 0.1,
        baseY: level === 0 ? 0 : baseY + 0.02,
        materialId: open || wet ? "mat-stone" : floorMat,
        source: "ai",
      }),
    );
    if (!open) {
      nodes.push(
        slabNode({
          id: nextId("roof"),
          type: "roof",
          polygon,
          thickness: SLAB_THICKNESS,
          baseY: baseY + WALL_HEIGHT,
          materialId: "mat-concrete",
          source: "ai",
        }),
      );
    }
  }

  return { nodes, footprint: footprintOf(rects) };
}

export function solveLayout(spec: SceneSpec, options: SolveOptions = {}): SolveResult {
  const prefix = options.idPrefix ?? "ai";
  const notes: string[] = [];
  const exteriorMat = resolveMaterial(spec.materials?.exterior_wall, "mat-plaster", "exterior wall", notes);
  const floorMat = resolveMaterial(spec.materials?.floor, "mat-timber", "floor", notes);
  let counter = 0;
  const ctx: LevelContext = { nextId: (tag) => `${prefix}-${tag}-${counter++}`, notes, exteriorMat, floorMat };
  const levels = assignLevels(expandRooms(spec, notes), spec.building.floors, notes);
  const nodes: SceneNode[] = [];
  let footprint = options.footprint;
  levels.forEach((rooms, level) => {
    const out = solveLevel(spec, rooms, level, footprint, ctx);
    nodes.push(...out.nodes);
    footprint = footprint ?? out.footprint;
  });
  return { nodes, assumptions: notes };
}
