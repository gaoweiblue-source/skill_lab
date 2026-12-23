import { BALANCE as B } from "../data/balance";
import type { CaveId } from "../data/caves";
import { ITEMS, type Bag, type ItemId } from "../data/items";
import { generateFloor } from "../gen/floor";
import { bagWeight, canPack, fits, withItem } from "./bag";
import { at, DIRS, distance, hasSight, inMap, xOf, yOf } from "./grid";
import { Rng } from "./rng";
import { idleCost, stepCost, type StepContext } from "./survival";
import { STATS, type Action, type Floor, type GameEvent, type GameState, type Pile, type Reject, type Stat, type Stats, type StepResult } from "./types";

export const floorOf = (s: GameState): Floor => s.floors[s.layer - 1];

/** 出入口和水源要留空，不能扎营或堆东西。 */
export const canCamp = (s: GameState): boolean => floorOf(s).tiles[s.pos] === ".";

const nearFire = (floor: Floor, pos: number): boolean => floor.fires.some((f) => distance(f, pos) <= B.fireRadius);

export const lampLit = (s: GameState): boolean => s.lampOn && s.bag.lamp > 0 && (s.lampFuel > 0 || s.bag.oil > 0);

export const isLit = (s: GameState): boolean => lampLit(s) || nearFire(floorOf(s), s.pos);

export function feltTemp(s: GameState, pos = s.pos): number {
  const floor = floorOf(s);
  return floor.temps[pos] + (s.bag.cloak > 0 ? B.cloakWarmth : 0) + (nearFire(floor, pos) ? B.fireWarmth : 0);
}

export const contextOf = (s: GameState): StepContext => ({
  temp: feltTemp(s),
  load: bagWeight(s.bag),
  sinceRest: s.sinceRest,
  lit: isLit(s),
  layer: s.layer,
});

/** 当前能直接看见的格子。 */
export function visibleCells(s: GameState): number[] {
  const { tiles } = floorOf(s);
  const range = isLit(s) ? B.sightLit : B.sightDark;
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

const withFloor = (s: GameState, patch: Partial<Floor>): GameState => ({
  ...s,
  floors: s.floors.map((f, i) => (i === s.layer - 1 ? { ...f, ...patch } : f)),
});

function look(s: GameState, events: GameEvent[]): GameState {
  const floor = floorOf(s);
  const fresh = visibleCells(s).filter((p) => !floor.seen[p]);
  if (!fresh.length) return s;
  const seen = floor.seen.slice();
  for (const p of fresh) {
    seen[p] = 1;
    if (p === floor.down) events.push({ type: "found", what: "down" });
    if (floor.tiles[p] === "~") events.push({ type: "found", what: "spring" });
    for (const pile of floor.piles) if (pile.pos === p) events.push({ type: "found", what: pile.item });
  }
  return withFloor(s, { seen });
}

export function newGame(seed: number, cave: CaveId, bag: Bag, id = String(seed)): GameState {
  if (!canPack(bag)) throw new Error("背包超出限制");
  const rng = new Rng(seed);
  const floor = generateFloor(rng, cave, 1);
  const state: GameState = {
    id,
    seed,
    cave,
    status: "exploring",
    causes: [],
    rng: rng.state,
    layer: 1,
    floors: [floor],
    pos: floor.up,
    stats: { food: B.statMax, water: B.statMax, strength: B.statMax, spirit: B.statMax },
    bag: { ...bag },
    tentUses: ITEMS.tent.durability!,
    tinderUses: ITEMS.tinder.durability!,
    lampOn: true,
    lampFuel: 0,
    steps: 0,
    sinceRest: 0,
    camps: 0,
  };
  return look(state, []);
}

/** 结算四要素变化；任一项归零就结束这一局。 */
function applyStats(s: GameState, delta: Partial<Stats>, events: GameEvent[]): GameState {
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

const negate = (cost: Stats): Stats => ({
  food: -cost.food,
  water: -cost.water,
  strength: -cost.strength,
  spirit: -cost.spirit,
});

function burnOil(s: GameState, events: GameEvent[]): GameState {
  if (!lampLit(s)) return s;
  let { lampFuel, bag } = s;
  if (lampFuel <= 0) {
    bag = withItem(bag, "oil", -1);
    lampFuel = B.oilSteps;
    events.push({ type: "oilAdded", left: bag.oil });
  }
  lampFuel--;
  const next = { ...s, bag, lampFuel };
  if (!lampLit(next)) events.push({ type: "oilOut" });
  return next;
}

/** 原地花掉一个回合。 */
function idle(s: GameState, events: GameEvent[]): GameState {
  return burnOil(applyStats(s, negate(idleCost(contextOf(s))), events), events);
}

function move(s: GameState, dx: number, dy: number, events: GameEvent[]): GameState | Reject {
  if (Math.abs(dx) + Math.abs(dy) !== 1) return "wall";
  const x = xOf(s.pos) + dx;
  const y = yOf(s.pos) + dy;
  if (!inMap(x, y) || floorOf(s).tiles[at(x, y)] === "#") return "wall";
  events.push({ type: "moved" });
  let next: GameState = { ...s, pos: at(x, y) };
  const cost = stepCost(contextOf(next));
  next = { ...next, steps: s.steps + 1, sinceRest: s.sinceRest + 1 };
  return look(burnOil(applyStats(next, negate(cost), events), events), events);
}

function changeLayer(s: GameState, layer: number, events: GameEvent[]): GameState {
  let next = withFloor(s, { fires: [] });
  const descending = layer > s.layer;
  if (layer > next.floors.length) {
    const rng = new Rng(next.rng);
    const floor = generateFloor(rng, next.cave, layer);
    next = { ...next, floors: [...next.floors, floor], rng: rng.state };
  }
  const floor = next.floors[layer - 1];
  next = { ...next, layer, pos: descending ? floor.up : floor.down! };
  events.push({ type: "layer", layer });
  return look(next, events);
}

export type Interaction =
  | { type: "pick"; item: ItemId; fits: boolean }
  | { type: "drink" | "fill"; left: number }
  | { type: "down" | "up" | "exit" };

const filledBag = (bag: Bag, count: number): Bag => withItem(withItem(bag, "emptyBag", -count), "water", count);

/** 脚下的物品堆；有多堆时优先拿得动的，避免被重物挡住。 */
function pileHere(s: GameState): Pile | undefined {
  const here = floorOf(s).piles.filter((p) => p.pos === s.pos);
  return here.find((p) => fits(withItem(s.bag, p.item, 1))) ?? here[0];
}

/** 脚下能做的事，按拾取、取水、上下楼的顺序取第一个。 */
export function interactionAt(s: GameState): Interaction | null {
  const floor = floorOf(s);
  const pile = pileHere(s);
  if (pile) return { type: "pick", item: pile.item, fits: fits(withItem(s.bag, pile.item, 1)) };
  const spring = floor.springs.find((p) => p.pos === s.pos);
  if (spring && spring.left > 0) {
    if (s.bag.emptyBag > 0 && fits(filledBag(s.bag, 1))) return { type: "fill", left: spring.left };
    if (s.stats.water < B.statMax) return { type: "drink", left: spring.left };
  }
  if (s.pos === floor.down) return { type: "down" };
  if (s.pos === floor.up) return { type: s.layer === 1 ? "exit" : "up" };
  return null;
}

function interact(s: GameState, events: GameEvent[]): GameState | Reject {
  const floor = floorOf(s);
  const target = interactionAt(s);
  if (!target) return "nothing";
  switch (target.type) {
    case "pick": {
      const pile = pileHere(s)!;
      let bag = s.bag;
      let count = 0;
      while (count < pile.count && fits(withItem(bag, pile.item, 1))) {
        bag = withItem(bag, pile.item, 1);
        count++;
      }
      if (!count) return "tooHeavy";
      const left = pile.count - count;
      const piles = floor.piles.flatMap((p) => (p !== pile ? [p] : left ? [{ ...p, count: left }] : []));
      events.push({ type: "picked", item: pile.item, count });
      return idle(withFloor({ ...s, bag }, { piles }), events);
    }
    case "fill":
    case "drink": {
      let count = target.type === "fill" ? Math.min(target.left, s.bag.emptyBag) : 1;
      while (target.type === "fill" && !fits(filledBag(s.bag, count))) count--;
      const springs = floor.springs.map((p) => (p.pos === s.pos ? { ...p, left: p.left - count } : p));
      let next = withFloor(s, { springs });
      if (target.type === "fill") {
        next = { ...next, bag: filledBag(s.bag, count) };
        events.push({ type: "filled", count });
      } else {
        const before = s.stats.water;
        next = applyStats(next, { water: B.use.water }, events);
        events.push({ type: "drank", gain: Math.round(next.stats.water - before) });
      }
      return idle(next, events);
    }
    case "down":
      return changeLayer(s, s.layer + 1, events);
    case "up":
      return changeLayer(s, s.layer - 1, events);
    case "exit":
      events.push({ type: "escaped" });
      return { ...s, status: "escaped" };
  }
}

export const USABLE: Partial<Record<ItemId, Stat>> = { ration: "food", water: "water", herb: "strength" };

function consume(s: GameState, item: ItemId, events: GameEvent[]): GameState | Reject {
  const stat = USABLE[item];
  if (!stat) return "notUsable";
  if (s.bag[item] <= 0) return "noItem";
  if (s.stats[stat] >= B.statMax) return "statFull";
  let bag = withItem(s.bag, item, -1);
  if (item === "water") bag = withItem(bag, "emptyBag", 1);
  const next = applyStats({ ...s, bag }, { [stat]: B.use[item as keyof typeof B.use] }, events);
  events.push({ type: "used", item, stat, gain: Math.round(next.stats[stat] - s.stats[stat]) });
  return idle(next, events);
}

function drop(s: GameState, item: ItemId, events: GameEvent[]): GameState | Reject {
  if (s.bag[item] <= 0) return "noItem";
  if (!canCamp(s)) return "badSpot";
  const floor = floorOf(s);
  const same = floor.piles.find((p) => p.pos === s.pos && p.item === item);
  const piles = same
    ? floor.piles.map((p) => (p === same ? { ...p, count: p.count + 1 } : p))
    : [...floor.piles, { pos: s.pos, item, count: 1 }];
  events.push({ type: "dropped", item });
  return withFloor({ ...s, bag: withItem(s.bag, item, -1) }, { piles });
}

export interface CampChoice {
  tent: boolean;
  fire: boolean;
}

/** 扎营对四要素的影响，界面预览和实际结算共用。 */
export function campDelta(s: GameState, { tent, fire }: CampChoice): Stats {
  const c = B.camp;
  const exposed = !tent && !fire && feltTemp(s) < c.exposedBelow;
  return {
    food: -c.cost.food,
    water: -c.cost.water,
    strength:
      c.base.strength +
      (tent ? c.tent.strength : 0) +
      (fire ? c.fire.strength : 0) +
      (exposed ? c.exposedStrength : 0),
    spirit: c.base.spirit + (tent ? c.tent.spirit : 0) + (fire ? c.fire.spirit : 0),
  };
}

export const canPitch = (s: GameState): boolean => s.bag.tent > 0 && s.tentUses > 0;
export const canBurn = (s: GameState): boolean => s.bag.wood > 0 && s.bag.tinder > 0 && s.tinderUses > 0;

/** 篝火生在旁边的空地上；四周都没空地才生在脚下。 */
function fireSpot(s: GameState): number {
  const { tiles, fires, piles } = floorOf(s);
  const taken = [...fires, ...piles.map((p) => p.pos)];
  const spots = DIRS.map(([dx, dy]) => at(xOf(s.pos) + dx, yOf(s.pos) + dy));
  return spots.find((p) => tiles[p] === "." && !taken.includes(p)) ?? s.pos;
}

function camp(s: GameState, choice: CampChoice, events: GameEvent[]): GameState | Reject {
  if (!canCamp(s)) return "badSpot";
  if (choice.tent && !canPitch(s)) return "noTent";
  if (choice.fire && !canBurn(s)) return "noFire";
  const delta = campDelta(s, choice);
  let next: GameState = { ...s, sinceRest: 0, camps: s.camps + 1 };
  events.push({ type: "camped", tent: choice.tent, fire: choice.fire });
  if (choice.tent) {
    next = { ...next, tentUses: next.tentUses - 1 };
    if (next.tentUses === 0) {
      next = { ...next, bag: withItem(next.bag, "tent", -1) };
      events.push({ type: "wornOut", item: "tent" });
    }
  }
  if (choice.fire) {
    next = { ...next, tinderUses: next.tinderUses - 1, bag: withItem(next.bag, "wood", -1) };
    if (next.tinderUses === 0) {
      next = { ...next, bag: withItem(next.bag, "tinder", -1) };
      events.push({ type: "wornOut", item: "tinder" });
    }
    next = withFloor(next, { fires: [...floorOf(next).fires, fireSpot(next)] });
  }
  return look(applyStats(next, delta, events), events);
}

function toggleLamp(s: GameState, events: GameEvent[]): GameState | Reject {
  if (s.bag.lamp <= 0) return "noLamp";
  if (!s.lampOn && s.lampFuel <= 0 && s.bag.oil <= 0) return "noOil";
  events.push({ type: "lamp", on: !s.lampOn });
  return look({ ...s, lampOn: !s.lampOn }, events);
}

function perform(s: GameState, action: Action, events: GameEvent[]): GameState | Reject {
  if (s.status !== "exploring") return "over";
  switch (action.type) {
    case "move":
      return move(s, action.dx, action.dy, events);
    case "wait":
      return idle(s, events);
    case "interact":
      return interact(s, events);
    case "use":
      return consume(s, action.item, events);
    case "drop":
      return drop(s, action.item, events);
    case "toggleLamp":
      return toggleLamp(s, events);
    case "camp":
      return camp(s, action, events);
  }
}

/** 推进一个回合。无效操作原样返回状态，不消耗回合。 */
export function step(state: GameState, action: Action): StepResult {
  const events: GameEvent[] = [];
  const result = perform(state, action, events);
  if (typeof result === "string") return { state, events: [{ type: "rejected", reason: result }] };
  return { state: result, events };
}
