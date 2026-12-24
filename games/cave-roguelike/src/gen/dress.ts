import { at, DIRS, distance, flood, inMap, pathTo, xOf, yOf } from "../core/grid";
import type { Rng } from "../core/rng";
import type { Floor, Pile, Spot } from "../core/types";
import type { Place, StoryLayer } from "../data/story";

const NEAR = 3;
const SIDE = 7;

/** 一头冷一头热的层：离目标越近，气温越接近 tempTo。不抽随机数。 */
function slope(floor: Floor, { temp, tempTo }: StoryLayer, goal: number): number[] {
  if (tempTo === undefined) return floor.temps;
  return floor.temps.map((t, p) => {
    const near = distance(p, floor.up);
    // 加 0 把 -0 变成 0，否则存成 JSON 再读回来会不一致。
    return Math.round((t + ((tempTo - temp) * near) / (near + distance(p, goal))) * 10) / 10 + 0;
  });
}

/** 在生成好的一层里摆上故事内容。用单独的随机数，不影响地图本身。 */
export function dress(floor: Floor, layer: StoryLayer, rng: Rng, goal: number): Floor {
  const open = (p: number) => floor.tiles[p] !== "#";
  const search = flood(floor.up, open);
  const path = pathTo(search, goal);
  const taken = new Set([floor.up, goal, ...floor.springs, ...floor.piles, ...floor.sites].map((p) => (typeof p === "number" ? p : p.pos)));
  for (const h of floor.hazards) for (const c of h.cells) taken.add(c);
  const homes = floor.beasts.map((b) => b.home);
  // 只用四面都走得通的格子，摆上东西也不会堵路。
  const free = search.order.filter((p) => floor.tiles[p] === "." && !taken.has(p) && DIRS.every(([dx, dy]) => inMap(xOf(p) + dx, yOf(p) + dy) && open(at(xOf(p) + dx, yOf(p) + dy))));
  const pathDist = (p: number) => Math.min(...path.map((q) => distance(p, q)));

  const take = (rank: (p: number) => number, slack = 0): number => {
    const left = free.filter((p) => !taken.has(p));
    const ranked = left.map((p) => [p, rank(p)] as const).sort((a, b) => a[1] - b[1]);
    const good = ranked.filter(([, r]) => r <= ranked[0][1] + slack);
    const [pos] = rng.pick(good);
    taken.add(pos);
    return pos;
  };

  const spots: Spot[] = [];
  const placeSpot = (place: Place): number => {
    if (place === "goal") return goal;
    // 和挡在前面的那一处同格，不抽随机数，加进来也不会挪动别的东西。
    if (typeof place === "object" && "behind" in place) return spots.find((o) => o.id === place.behind)!.pos;
    if (place === "side") return take((p) => -Math.min(SIDE, pathDist(p)) - Math.min(SIDE, ...homes.map((h) => distance(h, p))));
    return take((p) => distance(p, path[Math.round(place.path * (path.length - 1))]));
  };
  for (const { id, at: place } of layer.spots) spots.push({ id, pos: placeSpot(place) });

  const piles: Pile[] = layer.items.flatMap(({ item, count, at: place }) =>
    Array.from({ length: count }, () => {
      const nest = place === "nest" && homes.length ? homes[homes.length - 1] : null;
      const pos =
        nest !== null
          ? take((p) => Math.max(0, distance(p, nest) - 2))
          : place === "near"
            ? take((p) => Math.max(0, pathDist(p) - NEAR) + (homes.some((h) => distance(h, p) < 5) ? 5 : 0))
            : take(() => 0);
      return { pos, item, count: 1 };
    }),
  );
  return { ...floor, temps: slope(floor, layer, goal), piles: [...floor.piles, ...piles], spots };
}
