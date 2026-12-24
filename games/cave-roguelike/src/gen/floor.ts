import { at, CELLS, DIRS, distance, flood, inMap, MAP_H, MAP_W, pathTo, xOf, yOf } from "../core/grid";
import type { Rng } from "../core/rng";
import type { Beast, Floor, Hazard, Pile, Site, Tile } from "../core/types";
import { CAVES, rogueLayer, type CaveId, type LayerSpec } from "../data/caves";
import { HAZARDS, VENT_CYCLE } from "../data/dangers";
import type { ItemId } from "../data/items";
import { SUPPLIES, type SiteKind } from "../data/sites";

const OPEN_CHANCE = 0.55;
const SMOOTH_PASSES = 4;
const MIN_OPEN = CELLS * 0.3;
const GOAL_MIN = 25;
const GOAL_MAX = 45;
const TRIES = 60;
const ON_PATH = 0.65;
/** 相邻两处危险的最小间隔，保证不会连着踩。 */
export const HAZARD_GAP = 5;
const SECOND_SITE = 0.4;
const LOOSE_SUPPLY = 0.5;
const TEMP_NOISE = 4;
const NOISE_CELL = 8;

function carve(rng: Rng): boolean[] {
  const inside = (x: number, y: number) => x > 0 && y > 0 && x < MAP_W - 1 && y < MAP_H - 1;
  let open: boolean[] = Array.from({ length: CELLS }, (_, p) => inside(xOf(p), yOf(p)) && rng.next() < OPEN_CHANCE);
  for (let pass = 0; pass < SMOOTH_PASSES; pass++) {
    const before = open;
    open = before.map((_, p) => {
      if (!inside(xOf(p), yOf(p))) return false;
      let walls = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!before[at(xOf(p) + dx, yOf(p) + dy)]) walls++;
      return walls < 5;
    });
  }
  return open;
}

function largestRegion(open: boolean[]): number[] {
  const visited = new Set<number>();
  let best: number[] = [];
  for (let p = 0; p < CELLS; p++) {
    if (!open[p] || visited.has(p)) continue;
    const { order } = flood(p, (n) => open[n]);
    order.forEach((n) => visited.add(n));
    if (order.length > best.length) best = order;
  }
  return best;
}

/** 双线性插值的粗网格噪声，保证相邻格温差平缓。 */
function temperatureField(rng: Rng, center: number): number[] {
  const cols = Math.ceil(MAP_W / NOISE_CELL) + 1;
  const rows = Math.ceil(MAP_H / NOISE_CELL) + 1;
  const knots = Array.from({ length: cols * rows }, () => (rng.next() * 2 - 1) * TEMP_NOISE);
  return Array.from({ length: CELLS }, (_, p) => {
    const gx = xOf(p) / NOISE_CELL;
    const gy = yOf(p) / NOISE_CELL;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const fx = gx - x0;
    const fy = gy - y0;
    const knot = (x: number, y: number) => knots[y * cols + x];
    const top = knot(x0, y0) * (1 - fx) + knot(x0 + 1, y0) * fx;
    const bottom = knot(x0, y0 + 1) * (1 - fx) + knot(x0 + 1, y0 + 1) * fx;
    // 加 0 把 -0 变成 0，否则存成 JSON 再读回来会不一致。
    return Math.round((center + top * (1 - fy) + bottom * fy) * 10) / 10 + 0;
  });
}

function siteLoot(rng: Rng, kind: SiteKind, gem: ItemId): Site["loot"] {
  if (kind === "pack") {
    return [
      { item: rng.pick(SUPPLIES), count: 1 },
      { item: rng.pick(SUPPLIES), count: 1 },
      { item: "coin", count: rng.int(1, 3) },
    ];
  }
  if (kind === "lake") return [{ item: gem, count: 1 }, { item: "crystal", count: rng.int(1, 2) }];
  return [];
}

export const generateFloor = (rng: Rng, cave: CaveId, layer: number): Floor => buildFloor(rng, rogueLayer(cave, layer));

export function buildFloor(rng: Rng, spec: LayerSpec): Floor {
  for (;;) {
    const region = largestRegion(carve(rng));
    if (region.length < MIN_OPEN) continue;
    const open = new Set(region);
    // 出入口周围至少三面可走，避免把玩家放进一格宽的死角。
    const roomy = region.filter(
      (p) => DIRS.filter(([dx, dy]) => inMap(xOf(p) + dx, yOf(p) + dy) && open.has(at(xOf(p) + dx, yOf(p) + dy))).length >= 3,
    );
    if (!roomy.length) continue;
    const up = rng.pick(roomy);
    const { dist } = flood(up, (p) => open.has(p));
    const goals = roomy.filter((p) => dist[p] >= GOAL_MIN && dist[p] <= GOAL_MAX);
    if (!goals.length) continue;
    const goal = rng.pick(goals);

    const { last } = spec;
    const def = { ...CAVES[spec.cave], ...(spec.hazards && { hazards: spec.hazards }), ...(spec.beasts && { beasts: spec.beasts }), ...(spec.sites && { sites: spec.sites }) };
    const occupied = new Set([up, goal]);
    const free = region.filter((p) => p !== up && p !== goal);
    /** 随机取一个满足条件的空格；试几次都没有就放弃。 */
    const take = (ok: (p: number) => boolean = () => true): number | null => {
      for (let i = 0; i < TRIES; i++) {
        const p = rng.pick(free);
        if (occupied.has(p) || !ok(p)) continue;
        occupied.add(p);
        return p;
      }
      return null;
    };
    const clearOf = (p: number, others: number[], gap: number) => others.every((o) => distance(p, o) >= gap);
    const between = ([min, max]: readonly [number, number]) => rng.int(min, max);

    const springs = Array.from({ length: between(def.springs) }, () => ({ pos: take()!, left: def.springUses }));

    // 危险地形：多半压在去目标的路上，彼此至少隔 5 格，出入口附近不放。
    const path = pathTo(flood(up, (p) => open.has(p)), goal);
    const hazards: Hazard[] = [];
    for (const kind of def.hazards) {
      for (let i = 0; i < TRIES; i++) {
        const center = rng.next() < ON_PATH ? rng.pick(path) : rng.pick(region);
        const size = between(HAZARDS[kind].size);
        const cells = flood(center, (p) => open.has(p)).order.slice(0, size);
        const placed = hazards.flatMap((h) => h.cells);
        if (cells.some((p) => occupied.has(p) || !clearOf(p, [up, goal], 3) || !clearOf(p, placed, HAZARD_GAP))) continue;
        cells.forEach((p) => occupied.add(p));
        hazards.push({ kind, cells, spent: false, offset: rng.int(0, VENT_CYCLE - 1) });
        break;
      }
    }

    const danger = hazards.flatMap((h) => h.cells);
    const beasts: Beast[] = [];
    const piles: Pile[] = [];
    for (const kind of def.beasts) {
      const home = take((p) => clearOf(p, [up, goal], 6) && clearOf(p, danger, HAZARD_GAP) && clearOf(p, beasts.map((b) => b.home), 8));
      if (home === null) continue;
      beasts.push({ kind, pos: home, home, mood: "calm", timer: 0, spotted: false });
      // 穴居兽守着本洞特产。
      const nest = kind === "crawler" ? take((p) => distance(p, home) < 2) : null;
      if (nest !== null) piles.push({ pos: nest, item: def.gem, count: 1 });
    }

    const kinds = [...def.sites];
    const sites = Array.from({ length: rng.next() < SECOND_SITE ? 2 : 1 }, (): Site => {
      const [kind] = kinds.splice(rng.int(0, kinds.length - 1), 1);
      return { kind, pos: take((p) => clearOf(p, [up], 4))!, done: [], loot: siteLoot(rng, kind, def.gem) };
    }).filter((site) => site.pos !== null);

    for (let i = rng.int(2, 4); i > 0; i--) piles.push({ pos: take()!, item: "crystal", count: 1 });
    if (rng.next() < LOOSE_SUPPLY) piles.push({ pos: take()!, item: rng.pick(SUPPLIES), count: 1 });
    if (last && spec.relic) piles.push({ pos: goal, item: "relic", count: 1 });

    const tiles: Tile[] = Array.from({ length: CELLS }, (_, p) => (open.has(p) ? "." : "#"));
    tiles[up] = "<";
    if (!last) tiles[goal] = ">";
    for (const spring of springs) tiles[spring.pos] = "~";

    return {
      tiles: tiles.join(""),
      temps: temperatureField(rng, spec.temp),
      seen: new Array(CELLS).fill(0),
      up,
      down: last ? null : goal,
      springs,
      piles,
      fires: [],
      hazards,
      beasts,
      sites,
    };
  }
}
