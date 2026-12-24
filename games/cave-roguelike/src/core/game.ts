import { BALANCE as B } from "../data/balance";
import type { CaveId } from "../data/caves";
import { ITEMS, type Bag, type ItemId } from "../data/items";
import { isKept } from "../data/recipes";
import type { SiteKind } from "../data/sites";
import type { SpotId } from "../data/story";
import { GEAR } from "../data/story-rules";
import { canPack, withItem, wornCount } from "./bag";
import { beastAt, beastTooClose, endTurn, flare, hush, pushThrough, smoke, triggerHazard } from "./dangers";
import { makeFloor } from "./floors";
import { equip, fitsIn, withBag } from "./equip";
import { at, DIRS, inMap, xOf, yOf } from "./grid";
import { hasLamp, rulesOf } from "./rules";
import { choose, siteHere } from "./sites";
import { combine, spotHere, visit } from "./spots";
import { applyStats, burnOil, canCamp, contextOf, feltTemp, floorOf, hasEmber, isClear, look, withFloor } from "./state";
import { idleCost, stepCost } from "./survival";
import { STATS, type Action, type GameEvent, type GameState, type Pile, type Reject, type Stats, type StepResult } from "./types";
import { TOOLS, USABLE, USE } from "./use";

export * from "./state";

export function newGame(seed: number, cave: CaveId, bag: Bag, id = String(seed)): GameState {
  if (!canPack(bag)) throw new Error("背包超出限制");
  return begin({ id, seed, cave, rng: seed | 0, bag });
}

/** 站在洞口的起始状态，两种模式共用。 */
export function begin({ id, seed, cave, rng, bag, story }: Pick<GameState, "id" | "seed" | "cave" | "rng" | "bag" | "story">): GameState {
  const floor = makeFloor({ seed, cave, story }, 1);
  const state: GameState = {
    id,
    seed,
    cave,
    status: "exploring",
    causes: [],
    rng,
    layer: 1,
    floors: [floor],
    pos: floor.up,
    stats: { food: B.statMax, water: B.statMax, strength: B.statMax, spirit: B.statMax },
    bag: { ...bag },
    tentUses: ITEMS.tent.durability! + Math.floor((story?.attrs.craft ?? 0) / GEAR.craftPerTent),
    bedrollUses: ITEMS.bedroll.durability!,
    tinderUses: ITEMS.tinder.durability!,
    lampOn: true,
    lampFuel: 0,
    phantoms: [],
    turns: 0,
    steps: 0,
    sinceRest: 0,
    camps: 0,
    ...(story && { story }),
  };
  return look(state, []);
}

const negate = (cost: Stats): Stats => ({
  food: -cost.food,
  water: -cost.water,
  strength: -cost.strength,
  spirit: -cost.spirit,
});

/** 原地花掉一个回合。 */
function idle(s: GameState, events: GameEvent[]): GameState {
  const next = burnOil(applyStats(s, negate(idleCost(contextOf(s))), events), 1, events);
  return look(endTurn(next, events), events);
}

function move(s: GameState, dx: number, dy: number, events: GameEvent[]): GameState | Reject {
  if (Math.abs(dx) + Math.abs(dy) !== 1) return "wall";
  const x = xOf(s.pos) + dx;
  const y = yOf(s.pos) + dy;
  const to = at(x, y);
  if (!inMap(x, y) || floorOf(s).tiles[to] === "#") return "wall";
  events.push({ type: "moved" });
  const beast = beastAt(s, to);
  let next: GameState = beast ? pushThrough(s, beast, s.pos, events) : s;
  next = { ...next, pos: to };
  const cost = stepCost(contextOf(next));
  next = { ...next, steps: s.steps + 1, sinceRest: s.sinceRest + 1 };
  next = burnOil(applyStats(next, negate(cost), events), 1, events);
  if (next.status === "exploring") next = triggerHazard(next, s.pos, events);
  return look(endTurn(next, events), events);
}

function changeLayer(s: GameState, layer: number, events: GameEvent[]): GameState {
  // 离开后篝火熄灭，野兽各自回窝，回来时不会被堵在出口。
  const beasts = floorOf(s).beasts.map((b) => ({ ...b, pos: b.home, mood: "calm" as const, timer: 0 }));
  let next: GameState = { ...withFloor(s, { fires: [], beasts, ...(floorOf(s).hushed && { hushed: false }) }), phantoms: [] };
  const descending = layer > s.layer;
  if (layer > next.floors.length) {
    next = { ...next, floors: [...next.floors, makeFloor(next, layer)] };
  }
  const floor = next.floors[layer - 1];
  next = { ...next, layer, pos: descending ? floor.up : floor.down! };
  events.push({ type: "layer", layer });
  return look(next, events);
}

export type Interaction =
  | { type: "pick"; item: ItemId; fits: boolean }
  | { type: "site"; kind: SiteKind }
  | { type: "spot"; id: SpotId }
  | { type: "drink" | "fill"; left: number }
  | { type: "down" | "up" | "exit" };

const filledBag = (bag: Bag, count: number): Bag => withItem(withItem(bag, "emptyBag", -count), "water", count);

/** 脚下的物品堆；有多堆时优先拿得动的，避免被重物挡住。 */
function pileHere(s: GameState): Pile | undefined {
  const here = floorOf(s).piles.filter((p) => p.pos === s.pos);
  return here.find((p) => fitsIn(s, withItem(s.bag, p.item, 1))) ?? here[0];
}

/** 脚下能做的事，按拾取、事件、取水、上下楼的顺序取第一个。 */
export function interactionAt(s: GameState): Interaction | null {
  const floor = floorOf(s);
  const pile = pileHere(s);
  if (pile) return { type: "pick", item: pile.item, fits: fitsIn(s, withItem(s.bag, pile.item, 1)) };
  const site = siteHere(s);
  if (site) return { type: "site", kind: site.kind };
  const spot = spotHere(s);
  if (spot) return { type: "spot", id: spot.id };
  const spring = floor.springs.find((p) => p.pos === s.pos);
  if (spring && spring.left > 0) {
    if (s.bag.emptyBag > 0 && fitsIn(s, filledBag(s.bag, 1))) return { type: "fill", left: spring.left };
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
      while (count < pile.count && fitsIn(s, withItem(bag, pile.item, 1))) {
        bag = withItem(bag, pile.item, 1);
        count++;
      }
      if (!count) return "tooHeavy";
      const left = pile.count - count;
      const piles = floor.piles.flatMap((p) => (p !== pile ? [p] : left ? [{ ...p, count: left }] : []));
      events.push({ type: "picked", item: pile.item, count });
      return idle(withFloor(withBag(s, bag), { piles }), events);
    }
    case "site":
    case "spot":
      return "choose";
    case "fill":
    case "drink": {
      let count = target.type === "fill" ? Math.min(target.left, s.bag.emptyBag) : 1;
      while (target.type === "fill" && !fitsIn(s, filledBag(s.bag, count))) count--;
      const springs = floor.springs.map((p) => (p.pos === s.pos ? { ...p, left: p.left - count } : p));
      let next = withFloor(s, { springs });
      if (target.type === "fill") {
        next = { ...next, bag: filledBag(s.bag, count) };
        events.push({ type: "filled", count });
      } else {
        const before = s.stats.water;
        next = applyStats(next, B.use.water, events);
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

function consume(s: GameState, item: ItemId, events: GameEvent[]): GameState | Reject {
  const stat = USABLE[item];
  if (!stat && !TOOLS.includes(item)) return "notUsable";
  if (s.bag[item] <= 0) return "noItem";
  if (!stat) {
    const next = (item === "smoke" ? smoke : hush)(s, events);
    return typeof next === "string" ? next : idle({ ...next, bag: withItem(next.bag, item, -1) }, events);
  }
  if (s.stats[stat] >= B.statMax) return "statFull";
  const effect = USE[item]!;
  // 苦茶和肉干会耗水，快渴死时不让用，免得一次误点送命。
  if (STATS.some((k) => s.stats[k] + (effect[k] ?? 0) <= 0)) return "tooWeak";
  let bag = withItem(s.bag, item, -1);
  if (item === "water" || item === "coldWater") bag = withItem(bag, "emptyBag", 1);
  const next = applyStats({ ...s, bag }, effect, events);
  events.push({ type: "used", item, stat, gain: Math.round(next.stats[stat] - s.stats[stat]) });
  return idle(next, events);
}

function drop(s: GameState, item: ItemId, events: GameEvent[]): GameState | Reject {
  if (s.bag[item] <= 0) return "noItem";
  if (isKept(item)) return "plotItem";
  if (s.story && s.bag[item] <= wornCount(s.story.worn, item)) return "worn";
  if (!canCamp(s)) return "badSpot";
  const floor = floorOf(s);
  const same = floor.piles.find((p) => p.pos === s.pos && p.item === item);
  const piles = same
    ? floor.piles.map((p) => (p === same ? { ...p, count: p.count + 1 } : p))
    : [...floor.piles, { pos: s.pos, item, count: 1 }];
  events.push({ type: "dropped", item });
  return withFloor(withBag(s, withItem(s.bag, item, -1)), { piles });
}

export interface CampChoice {
  tent: boolean;
  /** 睡袋和帐篷只能用一样。 */
  bedroll?: boolean;
  fire: boolean;
  brick?: boolean;
}

/** 这次生火烧什么：默认烧柴，没柴或点名时烧苔蜡块。 */
export const fuelOf = (s: GameState, brick = false): "wood" | "waxBrick" => (s.bag.waxBrick > 0 && (brick || s.bag.wood <= 0) ? "waxBrick" : "wood");

/** 扎营对四要素的影响，界面预览和实际结算共用。 */
export function campDelta(s: GameState, { tent, fire, bedroll = false, brick }: CampChoice): Stats {
  const c = B.camp;
  const heat = fuelOf(s, brick) === "wood" ? c.fire : c.brick;
  const shelter = s.bag.warmTent > 0 ? c.warmTent : c.tent;
  const exposed = !tent && !bedroll && !fire && feltTemp(s) < c.exposedBelow;
  const strength = c.base.strength + (tent ? shelter.strength : 0) + (bedroll ? c.bedroll.strength : 0) + (fire ? heat.strength : 0) + (exposed ? c.exposedStrength : 0);
  const spirit = c.base.spirit + (tent ? shelter.spirit : 0) + (bedroll ? c.bedroll.spirit : 0) + (fire ? heat.spirit : 0);
  const { rest } = rulesOf(s);
  const boost = (n: number) => (n > 0 && rest !== 1 ? Math.round(n * rest) : n);
  return { food: -c.cost.food, water: -c.cost.water, strength: boost(strength), spirit: boost(spirit) };
}

export const canPitch = (s: GameState): boolean => (s.bag.tent > 0 || s.bag.warmTent > 0) && s.tentUses > 0;
export const canUnroll = (s: GameState): boolean => s.bag.bedroll > 0 && s.bedrollUses > 0;
export const canBurn = (s: GameState): boolean => (s.bag.wood > 0 || s.bag.waxBrick > 0) && s.bag.tinder > 0 && s.tinderUses > 0;

/** 篝火生在旁边的空地上；四周都没空地才生在脚下。 */
function fireSpot(s: GameState): number {
  const floor = floorOf(s);
  const taken = [...floor.fires, ...floor.piles.map((p) => p.pos)];
  const spots = DIRS.map(([dx, dy]) => at(xOf(s.pos) + dx, yOf(s.pos) + dy));
  return spots.find((p) => isClear(floor, p) && !taken.includes(p)) ?? s.pos;
}

function camp(s: GameState, choice: CampChoice, events: GameEvent[]): GameState | Reject {
  if (!canCamp(s)) return "badSpot";
  if (beastTooClose(s)) return "beastNear";
  if (choice.tent && !canPitch(s)) return "noTent";
  if (choice.bedroll && (choice.tent || !canUnroll(s))) return "noBedroll";
  if (choice.fire && !canBurn(s)) return "noFire";
  const delta = campDelta(s, choice);
  let next: GameState = { ...s, sinceRest: 0, camps: s.camps + 1 };
  events.push({ type: "camped", tent: choice.tent, fire: choice.fire, bedroll: !!choice.bedroll });
  if (choice.tent) {
    next = { ...next, tentUses: next.tentUses - 1 };
    if (next.tentUses === 0 && !next.bag.warmTent) {
      next = { ...next, bag: withItem(next.bag, "tent", -1) };
      events.push({ type: "wornOut", item: "tent" });
    }
  }
  if (choice.bedroll) {
    next = { ...next, bedrollUses: next.bedrollUses - 1 };
    if (next.bedrollUses === 0) {
      next = { ...next, bag: withItem(next.bag, "bedroll", -1) };
      events.push({ type: "wornOut", item: "bedroll" });
    }
  }
  if (choice.fire) {
    next = { ...next, tinderUses: next.tinderUses - 1, bag: withItem(next.bag, fuelOf(s, choice.brick), -1) };
    if (next.tinderUses === 0) {
      next = { ...next, bag: withItem(next.bag, "tinder", -1) };
      events.push({ type: "wornOut", item: "tinder" });
    }
    next = withFloor(next, { fires: [...floorOf(next).fires, fireSpot(next)] });
  }
  return look(endTurn(applyStats(next, delta, events), events), events);
}

function toggleLamp(s: GameState, events: GameEvent[]): GameState | Reject {
  if (!hasLamp(s.bag, s.story?.worn)) return "noLamp";
  if (!s.lampOn && !hasEmber(s) && s.lampFuel <= 0 && s.bag.oil <= 0) return "noOil";
  events.push({ type: "lamp", on: !s.lampOn });
  return look({ ...s, lampOn: !s.lampOn }, events);
}

function changeGear(s: GameState, { slot, item }: Extract<Action, { type: "equip" }>, events: GameEvent[]): GameState | Reject {
  if (!s.story) return "notUsable";
  if (!canCamp(s)) return "badSpot";
  const worn = equip(s.bag, s.story.worn, slot, item);
  if (typeof worn === "string") return worn;
  events.push({ type: "equipped", slot, item, old: s.story.worn[slot] ?? null });
  return idle({ ...s, story: { ...s.story, worn } }, events);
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
    case "equip":
      return changeGear(s, action, events);
    case "camp":
      return camp(s, action, events);
    case "flare": {
      const next = flare(s, events);
      return typeof next === "string" ? next : idle(next, events);
    }
    case "combine": {
      const next = combine(s, action.a, action.b, events);
      return typeof next === "string" ? next : idle(next, events);
    }
    case "visit": {
      const next = visit(s, events, action.pick);
      return typeof next === "string" ? next : idle(next, events);
    }
    case "choose": {
      const next = choose(s, action.option, events);
      return typeof next === "string" ? next : idle(next, events);
    }
  }
}

/** 推进一个回合。无效操作原样返回状态，不消耗回合。 */
export function step(state: GameState, action: Action): StepResult {
  const events: GameEvent[] = [];
  const result = perform(state, action, events);
  if (typeof result === "string") return { state, events: [{ type: "rejected", reason: result }] };
  return { state: result, events };
}
