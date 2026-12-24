import { BEAST, BEASTS, HAZARDS, PHANTOM, VENT_CYCLE, VENT_ERUPTS } from "../data/dangers";
import type { Harm } from "../data/equipment";
import { GEAR } from "../data/story-rules";
import { bagWeight } from "./bag";
import { at, DIRS, distance, flood, hasSight, inMap, pathTo, xOf, yOf } from "./grid";
import { Rng } from "./rng";
import { hasLamp, rulesOf } from "./rules";
import { applyStats, beastVisible, burnOil, floorOf, hasEmber, isClear, lampLit, nearFire, oilLeft, withFloor } from "./state";
import type { Beast, GameEvent, GameState, Hazard, Reject, Stats } from "./types";

export const hazardAt = (s: GameState, pos: number): Hazard | undefined =>
  floorOf(s).hazards.find((h) => !h.spent && h.cells.includes(pos));

/** 走到 to 会踏进一片看得见、还有效的危险地形；已经站在里面就不算。 */
export function entersHazard(s: GameState, to: number): Hazard | undefined {
  const hazard = hazardAt(s, to);
  if (!hazard || !floorOf(s).seen[to] || hazard.cells.includes(s.pos)) return undefined;
  return hazard.kind === "thinIce" && iceHolds(s) ? undefined : hazard;
}

export const beastAt = (s: GameState, pos: number): Beast | undefined => floorOf(s).beasts.find((b) => b.pos === pos);

export const ventPhase = (s: GameState, hazard: Hazard): number => (s.turns + hazard.offset) % VENT_CYCLE;

export const iceHolds = (s: GameState): boolean => bagWeight(s.bag, s.story?.worn) <= rulesOf(s).iceHolds;

/** 护具挡掉一部分以后，这一下有多疼。 */
function guarded(s: GameState, harm: Harm, damage: Partial<Stats>): Partial<Stats> {
  const factor = rulesOf(s).guard[harm] ?? 1;
  return factor === 1 ? damage : Object.fromEntries(Object.entries(damage).map(([stat, n]) => [stat, n * factor]));
}

/** 危险地形对现在的你有多疼。薄冰没有护具挡得住。 */
export const hazardDamage = (s: GameState, kind: Hazard["kind"]): Partial<Stats> =>
  kind === "thinIce" ? HAZARDS[kind].damage : guarded(s, kind, HAZARDS[kind].damage);

export const beastDamage = (s: GameState, kind: Beast["kind"]): Partial<Stats> => guarded(s, kind, BEASTS[kind].damage);

/** 踩上落石区和薄冰的瞬间结算，整片随之失效。喷口在回合末结算。 */
export function triggerHazard(s: GameState, from: number, events: GameEvent[]): GameState {
  const hazard = hazardAt(s, s.pos);
  if (!hazard || hazard.kind === "vent") return s;
  if (hazard.kind === "thinIce" && iceHolds(s)) {
    if (!hazard.cells.includes(from)) events.push({ type: "iceHeld" });
    return s;
  }
  const damage = hazardDamage(s, hazard.kind);
  events.push({ type: "hurt", by: hazard.kind, damage });
  const hazards = floorOf(s).hazards.map((h) => (h === hazard ? { ...h, spent: true } : h));
  return applyStats(withFloor(s, { hazards }), damage, events);
}

const scare = (b: Beast): Beast => ({ ...b, mood: "scared", timer: BEAST.fleeTurns });

/** 迎面撞上野兽：受伤并把它吓跑，两者交换位置。 */
export function pushThrough(s: GameState, beast: Beast, from: number, events: GameEvent[]): GameState {
  const swap = (b: Beast): GameState =>
    withFloor(s, { beasts: floorOf(s).beasts.map((o) => (o === beast ? { ...b, pos: from } : o)) });
  if (beast.mood === "scared" || floorOf(s).hushed) return swap(beast);
  const damage = beastDamage(s, beast.kind);
  events.push({ type: "hurt", by: beast.kind, damage });
  return applyStats(swap(scare(beast)), damage, events);
}

function moveBeasts(s: GameState, rng: Rng, events: GameEvent[]): GameState {
  const floor = floorOf(s);
  if (!floor.beasts.length || floor.hushed) return s;
  const open = (p: number) => floor.tiles[p] !== "#";
  const free = (p: number) => open(p) && !nearFire(floor, p);
  const taken = new Set(floor.beasts.map((b) => b.pos));
  const hits: Beast[] = [];
  const { wakeRange } = rulesOf(s);

  const go = (b: Beast, to: number | undefined): Beast => {
    if (to === undefined || (to !== s.pos && taken.has(to))) return b;
    taken.delete(b.pos);
    taken.add(to);
    return { ...b, pos: to };
  };

  const act = (b: Beast): Beast => {
    if (b.mood === "scared") {
      if (b.pos === b.home) return b.timer > 1 ? { ...b, timer: b.timer - 1 } : { ...b, mood: "calm", timer: 0 };
      const step = pathTo(flood(b.pos, open), b.home)[0];
      return go({ ...b, timer: Math.max(0, b.timer - 1) }, step === s.pos ? undefined : step);
    }
    if (b.kind === "bats") {
      if (rng.next() >= BEAST.roamChance) return b;
      const [dx, dy] = rng.pick(DIRS);
      const x = xOf(b.pos) + dx;
      const y = yOf(b.pos) + dy;
      if (!inMap(x, y) || !free(at(x, y)) || distance(at(x, y), b.home) > BEAST.roam) return b;
      if (at(x, y) !== s.pos) return go(b, at(x, y));
      hits.push(b);
      return scare(b);
    }
    if (b.mood === "calm") {
      if (distance(b.pos, s.pos) > wakeRange || !hasSight(floor.tiles, b.pos, s.pos) || nearFire(floor, s.pos)) return b;
      events.push({ type: "roused" });
      return { ...b, mood: "alert" };
    }
    if (nearFire(floor, s.pos)) return scare(b);
    const path = pathTo(flood(b.pos, free), s.pos);
    if (!path.length || path.length > BEAST.leash || distance(b.home, s.pos) > BEAST.leash) {
      events.push({ type: "shaken" });
      return scare(b);
    }
    if (s.turns % BEAST.restEvery === 0) return b;
    if (path[0] !== s.pos) return go(b, path[0]);
    hits.push(b);
    return scare(b);
  };

  let next = withFloor(s, { beasts: floor.beasts.map(act) });
  for (const b of hits) {
    const damage = beastDamage(s, b.kind);
    events.push({ type: "hurt", by: b.kind, damage });
    next = applyStats(next, damage, events);
  }
  return next;
}

/** 精神过低时的幻觉：假晶石走近就消失，脚步声再磨掉一点精神。 */
function haunt(s: GameState, rng: Rng, events: GameEvent[]): GameState {
  if (s.stats.spirit >= rulesOf(s).phantomBelow) return s.phantoms.length ? { ...s, phantoms: [] } : s;
  const left = s.phantoms.filter((p) => distance(p, s.pos) > 1.5);
  if (left.length < s.phantoms.length) {
    events.push({ type: "phantomGone" });
    return { ...s, phantoms: left };
  }
  if (rng.next() >= PHANTOM.chance) return s;
  if (rng.next() < 0.5) {
    events.push({ type: "phantom", kind: "steps" });
    return applyStats(s, { spirit: PHANTOM.steps }, events);
  }
  const floor = floorOf(s);
  const spots = floor.seen.flatMap((seen, p) => {
    const d = distance(p, s.pos);
    return seen && d >= 3 && d <= 6 && isClear(floor, p) && !floor.piles.some((q) => q.pos === p) && !s.phantoms.includes(p) ? [p] : [];
  });
  if (!spots.length || s.phantoms.length >= PHANTOM.max) return s;
  events.push({ type: "phantom", kind: "light" });
  return { ...s, phantoms: [...s.phantoms, rng.pick(spots)] };
}

/** 玩家行动之后，轮到洞窟行动。 */
export function endTurn(s: GameState, events: GameEvent[]): GameState {
  if (s.status !== "exploring") return s;
  let next: GameState = { ...s, turns: s.turns + 1 };
  const vent = hazardAt(next, next.pos);
  if (vent?.kind === "vent" && ventPhase(next, vent) === VENT_ERUPTS) {
    const damage = hazardDamage(next, "vent");
    events.push({ type: "hurt", by: "vent", damage });
    next = applyStats(next, damage, events);
  }
  const rng = new Rng(next.rng);
  next = moveBeasts(next, rng, events);
  if (next.status === "exploring") next = haunt(next, rng, events);
  return { ...next, rng: rng.state };
}

/** 这个距离内知道在哪、还没吓跑的野兽。 */
const beastsWithin = (s: GameState, range: number): Beast[] =>
  floorOf(s).beasts.filter((b) => b.mood !== "scared" && distance(b.pos, s.pos) <= range && (b.mood === "alert" || beastVisible(s, b)));

export const canFlare = (s: GameState): boolean => lampLit(s) && (hasEmber(s) || oilLeft(s) >= BEAST.flareOil);

export function flare(s: GameState, events: GameEvent[]): GameState | Reject {
  if (!hasLamp(s.bag, s.story?.worn)) return "noLamp";
  if (!s.lampOn) return "lampOff";
  if (!canFlare(s)) return "noOil";
  const near = beastsWithin(s, BEAST.flareRange);
  if (!near.length) return "noBeast";
  events.push({ type: "flared", count: near.length });
  const beasts = floorOf(s).beasts.map((b) => (near.includes(b) ? scare(b) : b));
  return burnOil(withFloor(s, { beasts }), BEAST.flareOil, events);
}

/** 熏包：不用灯油，把近处的野兽吓回窝。 */
export function smoke(s: GameState, events: GameEvent[]): GameState | Reject {
  const near = floorOf(s).hushed ? [] : beastsWithin(s, GEAR.smokeRange);
  if (!near.length) return "noBeast";
  events.push({ type: "smoked", count: near.length });
  return withFloor(s, { beasts: floorOf(s).beasts.map((b) => (near.includes(b) ? scare(b) : b)) });
}

/** 安魂香：这一层的野兽原地睡下，直到离开这一层。 */
export function hush(s: GameState, events: GameEvent[]): GameState | Reject {
  const floor = floorOf(s);
  if (!floor.beasts.length || floor.hushed) return "noBeast";
  events.push({ type: "hushed" });
  return withFloor(s, { hushed: true, beasts: floor.beasts.map((b) => ({ ...b, mood: "calm" as const, timer: 0 })) });
}

/** 正在追人的野兽离得太近，没法安心休息。 */
export const beastTooClose = (s: GameState): boolean =>
  floorOf(s).beasts.some((b) => b.mood === "alert" && distance(b.pos, s.pos) <= BEAST.leash);

/** 自动寻路时某格的代价：绕开已知的危险，实在绕不开才穿过。只使用玩家已看到的信息。 */
export function walkCost(s: GameState): (pos: number) => number {
  const floor = floorOf(s);
  const extra = new Map<number, number>();
  const add = (p: number, n: number) => extra.set(p, Math.max(n, extra.get(p) ?? 0));
  for (const h of floor.hazards) {
    if (h.spent || (h.kind === "thinIce" && iceHolds(s))) continue;
    for (const p of h.cells) if (floor.seen[p]) add(p, h.kind === "vent" ? 3 : 25);
  }
  for (const b of floor.hushed ? [] : floor.beasts) {
    // 看不见时只记得熟睡的穴居兽在哪。
    const known = beastVisible(s, b) || (b.spotted && b.kind === "crawler" && b.mood === "calm");
    if (!known || b.mood === "scared") continue;
    const reach = b.kind === "crawler" ? rulesOf(s).wakeRange : 2;
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const x = xOf(b.pos) + dx;
        const y = yOf(b.pos) + dy;
        if (inMap(x, y) && Math.hypot(dx, dy) <= reach) add(at(x, y), Math.round(12 / (1 + Math.hypot(dx, dy))));
      }
    }
  }
  return (p) => (floor.seen[p] && floor.tiles[p] !== "#" ? 1 + (extra.get(p) ?? 0) : 0);
}
