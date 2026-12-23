export const MAP_W = 40;
export const MAP_H = 24;
export const CELLS = MAP_W * MAP_H;

export const DIRS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;

export const at = (x: number, y: number): number => y * MAP_W + x;
export const xOf = (pos: number): number => pos % MAP_W;
export const yOf = (pos: number): number => Math.floor(pos / MAP_W);
export const inMap = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;

export const distance = (a: number, b: number): number => Math.hypot(xOf(a) - xOf(b), yOf(a) - yOf(b));

const NEIGHBORS: readonly number[][] = Array.from({ length: CELLS }, (_, p) =>
  DIRS.filter(([dx, dy]) => inMap(xOf(p) + dx, yOf(p) + dy)).map(([dx, dy]) => at(xOf(p) + dx, yOf(p) + dy)),
);

export interface Flood {
  dist: Int32Array;
  prev: Int32Array;
  order: number[];
}

/** 从 start 出发的广度优先搜索；dist 为 -1 表示到不了。 */
export function flood(start: number, passable: (pos: number) => boolean): Flood {
  const dist = new Int32Array(CELLS).fill(-1);
  const prev = new Int32Array(CELLS).fill(-1);
  const order = [start];
  dist[start] = 0;
  for (let i = 0; i < order.length; i++) {
    const cur = order[i];
    for (const next of NEIGHBORS[cur]) {
      if (dist[next] >= 0 || !passable(next)) continue;
      dist[next] = dist[cur] + 1;
      prev[next] = cur;
      order.push(next);
    }
  }
  return { dist, prev, order };
}

const MAX_COST = 64;

/** 带代价的最短路；cost 返回进入某格的整数代价（1 到 64），0 表示走不了。order 按总代价从近到远。 */
export function route(start: number, cost: (pos: number) => number): Flood {
  const dist = new Int32Array(CELLS).fill(-1);
  const prev = new Int32Array(CELLS).fill(-1);
  const settled = new Uint8Array(CELLS);
  const order: number[] = [];
  const buckets: number[][] = [[start]];
  dist[start] = 0;
  for (let d = 0; d < buckets.length; d++) {
    for (const cur of buckets[d] ?? []) {
      if (settled[cur]) continue;
      settled[cur] = 1;
      order.push(cur);
      for (const next of NEIGHBORS[cur]) {
        if (settled[next]) continue;
        const step = Math.min(MAX_COST, cost(next));
        if (step <= 0 || (dist[next] >= 0 && dist[next] <= d + step)) continue;
        dist[next] = d + step;
        prev[next] = cur;
        (buckets[d + step] ??= []).push(next);
      }
    }
  }
  return { dist, prev, order };
}

/** 从搜索起点到 target 的路径，不含起点；到不了时返回空数组。 */
export function pathTo(search: Flood, target: number): number[] {
  if (search.dist[target] < 0) return [];
  const path: number[] = [];
  for (let cur = target; search.prev[cur] >= 0; cur = search.prev[cur]) path.push(cur);
  return path.reverse();
}

/** 两格之间没有岩壁遮挡（两端不算）。 */
export function hasSight(tiles: string, from: number, to: number): boolean {
  let x = xOf(from);
  let y = yOf(from);
  const tx = xOf(to);
  const ty = yOf(to);
  const dx = Math.abs(tx - x);
  const dy = Math.abs(ty - y);
  const sx = Math.sign(tx - x);
  const sy = Math.sign(ty - y);
  let err = dx - dy;
  while (x !== tx || y !== ty) {
    if (at(x, y) !== from && tiles[at(x, y)] === "#") return false;
    const e2 = err * 2;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
  }
  return true;
}
