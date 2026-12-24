import { BALANCE as B } from "../data/balance";
import { CAVES, type CaveId } from "../data/caves";
import { BEAST } from "../data/dangers";
import { bagWeight, gearWarmth, withItem } from "./bag";
import { layerOf } from "./floors";
import { at, distance, hasSight, inMap, xOf, yOf } from "./grid";
import { hasLamp, rulesOf } from "./rules";
import type { StepContext } from "./survival";
import { ENDINGS } from "../data/story";
import { GEAR } from "../data/story-rules";
import { STATS, type Beast, type Floor, type GameEvent, type GameState, type Stats } from "./types";

export const floorOf = (s: GameState): Floor => s.floors[s.layer - 1];

export const withFloor = (s: GameState, patch: Partial<Floor>): GameState => ({
  ...s,
  floors: s.floors.map((f, i) => (i === s.layer - 1 ? { ...f, ...patch } : f)),
});

/** 这一趟在火心前选过的话，选的是什么。 */
export const endingOf = (s: GameState) => (s.story?.ending ? ENDINGS[s.story.ending] : undefined);

/** 灯里养着火，不用再添油。 */
export const hasEmber = (s: GameState): boolean => !!endingOf(s)?.ember;

/** 脚下这一层是哪种洞窟。火被取尽以后，洞里全结了冰。 */
export const caveOf = (s: GameState): CaveId => (endingOf(s)?.chill ? "ice" : layerOf(s, s.layer).cave);

/** 空地：不是出入口、水源、危险地形或事件点。扎营和放东西只能在空地上。 */
export function isClear(floor: Floor, pos: number): boolean {
  return (
    floor.tiles[pos] === "." &&
    !floor.sites.some((site) => site.pos === pos) &&
    !floor.spots?.some((spot) => spot.pos === pos) &&
    !floor.hazards.some((h) => !h.spent && h.cells.includes(pos))
  );
}

export const canCamp = (s: GameState): boolean => isClear(floorOf(s), s.pos);

export const nearFire = (floor: Floor, pos: number): boolean =>
  floor.fires.some((f) => distance(f, pos) <= B.fireRadius);

export const oilLeft = (s: GameState): number => s.lampFuel + s.bag.oil * rulesOf(s).oilSteps;

export const lampLit = (s: GameState): boolean => s.lampOn && hasLamp(s.bag, s.story?.worn) && (hasEmber(s) || oilLeft(s) > 0);

export const isLit = (s: GameState): boolean => lampLit(s) || nearFire(floorOf(s), s.pos);

export function feltTemp(s: GameState, pos = s.pos): number {
  const floor = floorOf(s);
  // 灯里养着火，冷的地方贴着它能暖一点。
  const ember = hasEmber(s) && lampLit(s) && floor.temps[pos] < B.coldBelow ? GEAR.emberWarmth : 0;
  return floor.temps[pos] + ember + gearWarmth(s.bag, floor.temps[pos], rulesOf(s).oneCoat, s.story?.worn) + (nearFire(floor, pos) ? B.fireWarmth : 0);
}

export const contextOf = (s: GameState): StepContext => ({
  temp: feltTemp(s),
  load: bagWeight(s.bag, s.story?.worn) + (s.bag.cen > 0 ? GEAR.cenLoad : 0),
  share: s.bag.cen > 0 ? GEAR.cenShare : 1,
  sinceRest: s.sinceRest,
  lit: isLit(s),
  layer: s.layer,
  gloom: CAVES[caveOf(s)].gloom,
  rules: rulesOf(s),
});

/** 当前能直接看见的格子。 */
export function visibleCells(s: GameState): number[] {
  const { tiles } = floorOf(s);
  const rules = rulesOf(s);
  // 挂在灯盔上的灯照得近，但篝火旁不受影响。
  const range = !isLit(s) ? rules.sightDark : nearFire(floorOf(s), s.pos) ? Math.max(rules.sightLit, B.sightLit) : rules.sightLit;
  const cells: number[] = [];
  for (let dy = -range; dy <= range; dy++) {
    for (let dx = -range; dx <= range; dx++) {
      const x = xOf(s.pos) + dx;
      const y = yOf(s.pos) + dy;
      if (dx * dx + dy * dy > range * range + 1 || !inMap(x, y)) continue;
      if (hasSight(tiles, s.pos, at(x, y))) cells.push(at(x, y));
    }
  }
  return cells;
}

/** 野兽的眼睛会反光，比灯光照到的距离更远。 */
export const beastVisible = (s: GameState, b: Beast): boolean =>
  distance(b.pos, s.pos) <= BEAST.eyesRange && hasSight(floorOf(s).tiles, s.pos, b.pos);

/** 更新已探索区域，并报告新看到的东西。 */
export function look(s: GameState, events: GameEvent[]): GameState {
  const floor = floorOf(s);
  const visible = visibleCells(s);
  let next = s;

  const fresh = visible.filter((p) => !floor.seen[p]);
  if (fresh.length) {
    const seen = floor.seen.slice();
    for (const p of fresh) {
      if (p === floor.down) events.push({ type: "found", what: "down" });
      if (floor.tiles[p] === "~") events.push({ type: "found", what: "spring" });
      for (const pile of floor.piles) if (pile.pos === p) events.push({ type: "found", what: pile.item });
      for (const site of floor.sites) if (site.pos === p) events.push({ type: "found", what: site.kind });
      for (const spot of floor.spots ?? []) if (spot.pos === p && !events.some((e) => e.type === "spotSeen")) events.push({ type: "spotSeen", id: spot.id });
      for (const h of floor.hazards) {
        if (!h.spent && h.cells.includes(p) && !h.cells.some((c) => seen[c])) events.push({ type: "hazardSeen", kind: h.kind });
      }
      seen[p] = 1;
    }
    next = withFloor(next, { seen });
  }

  const inView = floor.beasts.filter((b) => !b.spotted && beastVisible(s, b));
  if (inView.length) {
    // 转过弯就把它惊醒时，只报惊醒。
    for (const b of inView) if (b.mood !== "alert") events.push({ type: "spotted", kind: b.kind });
    next = withFloor(next, { beasts: floor.beasts.map((b) => (inView.includes(b) ? { ...b, spotted: true } : b)) });
  }
  return next;
}

/** 结算四要素变化；任一项归零就结束这一局。 */
export function applyStats(s: GameState, delta: Partial<Stats>, events: GameEvent[]): GameState {
  if (s.status !== "exploring") return s;
  const stats = { ...s.stats };
  for (const k of STATS) stats[k] = Math.min(B.statMax, stats[k] + (delta[k] ?? 0));
  const causes = STATS.filter((k) => stats[k] <= 0);
  for (const k of causes) stats[k] = 0;
  if (causes.length) {
    events.push({ type: "died", causes });
    return { ...s, stats, status: "dead", causes };
  }
  for (const k of STATS) if (s.stats[k] >= B.warnBelow && stats[k] < B.warnBelow) events.push({ type: "low", stat: k });
  return { ...s, stats };
}

/** 从灯里和油瓶里扣掉若干步的灯油，瓶子按需自动打开。 */
export function burnOil(s: GameState, amount: number, events: GameEvent[]): GameState {
  if (!lampLit(s) || hasEmber(s)) return s;
  let { lampFuel, bag } = s;
  const { oilSteps } = rulesOf(s);
  while (lampFuel < amount && bag.oil > 0) {
    bag = withItem(bag, "oil", -1);
    lampFuel += oilSteps;
    events.push({ type: "oilAdded", left: bag.oil });
  }
  const next = { ...s, bag, lampFuel: Math.max(0, lampFuel - amount) };
  if (!lampLit(next)) events.push({ type: "oilOut" });
  return next;
}
