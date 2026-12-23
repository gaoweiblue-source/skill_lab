import { at, CELLS, DIRS, flood, inMap, MAP_H, MAP_W, xOf, yOf } from "../core/grid";
import type { Rng } from "../core/rng";
import type { Floor, Tile } from "../core/types";
import { LAYERS, layerTemp, type CaveId } from "../data/caves";

const OPEN_CHANCE = 0.55;
const SMOOTH_PASSES = 4;
const MIN_OPEN = CELLS * 0.3;
const GOAL_MIN = 25;
const GOAL_MAX = 45;
const SPRING_USES = 3;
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

export function generateFloor(rng: Rng, cave: CaveId, layer: number): Floor {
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

    const free = region.filter((p) => p !== up && p !== goal);
    const take = () => free.splice(rng.int(0, free.length - 1), 1)[0];
    const springs = Array.from({ length: rng.int(1, 2) }, () => ({ pos: take(), left: SPRING_USES }));
    const piles: Floor["piles"] = Array.from({ length: rng.int(2, 4) }, () => ({ pos: take(), item: "crystal", count: 1 }));

    const last = layer === LAYERS;
    if (last) piles.push({ pos: goal, item: "relic", count: 1 });

    const tiles: Tile[] = Array.from({ length: CELLS }, (_, p) => (open.has(p) ? "." : "#"));
    tiles[up] = "<";
    if (!last) tiles[goal] = ">";
    for (const spring of springs) tiles[spring.pos] = "~";

    return {
      tiles: tiles.join(""),
      temps: temperatureField(rng, layerTemp(cave, layer)),
      seen: new Array(CELLS).fill(0),
      up,
      down: last ? null : goal,
      springs,
      piles,
      fires: [],
    };
  }
}
