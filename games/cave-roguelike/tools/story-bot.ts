import { begin, canCamp, floorOf, interactionAt, nearFire, step } from "../src/core/game";
import { withItem } from "../src/core/bag";
import { dress, equip, fitsIn } from "../src/core/equip";
import { depart, type Story } from "../src/core/journey";
import { distance, DIRS, flood, pathTo, route, xOf, yOf } from "../src/core/grid";
import { walkCost } from "../src/core/dangers";
import { blockOf, canPass, spotHere, spotOpen } from "../src/core/spots";
import { isClear } from "../src/core/state";
import { Rng } from "../src/core/rng";
import type { Action, GameState, Spot } from "../src/core/types";
import { GEAR_SLOTS, HANDS, LAMP_IDS, SLOTS } from "../src/data/equipment";
import { ALL_ITEM_IDS, type Bag, type ItemId } from "../src/data/items";
import { CHAPTERS, sidesOf, SPOTS, type ChapterId, type EndingId, type SpotDef, type SpotId } from "../src/data/story";
import { RECIPES, type Recipe, type RecipeId } from "../src/data/recipes";
import { decide, type BotOptions } from "./bot";

export interface StoryBotOptions extends BotOptions {
  /** 顺手拼哪些东西，按这个顺序试。 */
  craft?: readonly RecipeId[];
  /** 去拿支线。 */
  sides?: boolean;
  /** 到了火心前选哪一样，不写就是分火。 */
  ending?: EndingId;
  /** 在洞里按冷热换装；走岔时也会顺手换错。 */
  swap?: boolean;
}

/** 隔这么多回合看一眼身上的装备合不合适。 */
const SWAP_EVERY = 5;

/** 气温变了就换一件更合适的。 */
function rewear(s: GameState): Action | null {
  if (!canCamp(s) || s.turns % SWAP_EVERY !== 0) return null;
  const { worn } = s.story!;
  const want = dress(s.bag, floorOf(s).temps[s.pos]);
  for (const slot of SLOTS) {
    const item = want[slot];
    // 左右手之间不用倒来倒去；灯钩和手里要分清。
    if (!item || worn[slot] === item || (HANDS.includes(slot) && HANDS.some((hand) => worn[hand] === item))) continue;
    // 这只手里的东西还要留着，就换另一只手。
    const keep = HANDS.includes(slot) && !!worn[slot] && HANDS.some((hand) => want[hand] === worn[slot]);
    const target = keep ? HANDS.find((hand) => hand !== slot)! : slot;
    if (typeof equip(s.bag, worn, target, item) !== "string") return { type: "equip", slot: target, item };
  }
  return null;
}

/** 手滑：随便卸一件，或换上包里任意一件能穿的。 */
function fumble(s: GameState, rng: Rng): Action | null {
  if (!canCamp(s)) return null;
  const slot = rng.pick(SLOTS);
  const item = rng.pick([null, ...ALL_ITEM_IDS.filter((id) => s.bag[id] > 0 && GEAR_SLOTS[id]?.includes(slot))]);
  return typeof equip(s.bag, s.story!.worn, slot, item) === "string" ? null : { type: "equip", slot, item };
}

/** 背包满了又缺主线材料时，按这个顺序丢。 */
const ROOM: readonly ItemId[] = ["emptyBag", "coin", "crystal", "fossil", "moss", "wax", "glowcap", "hide", "wood", "water", "ration"];
const MAX_TURNS = 5000;
export const CRAFTS: readonly RecipeId[] = ["grapple", "waxBrick", "strap", "rig", "lens", "minerLamp", "salve"];

/** 还差哪些素材才能拼出 want，以及现在就能拼的下一步。 */
export function planFor(have: Bag, want: ItemId): { missing: ItemId[]; next: Recipe | null } {
  const bag = { ...have };
  const missing: ItemId[] = [];
  let next: Recipe | null = null;
  const obtain = (item: ItemId): void => {
    if (bag[item] > 0) return void bag[item]--;
    const r = RECIPES.find((o) => o.id === item);
    if (!r) return void missing.push(item);
    const before = missing.length;
    const ready = bag[r.a] > 0 && bag[r.b] > (r.a === r.b ? 1 : 0);
    obtain(r.a);
    obtain(r.b);
    if (ready && before === missing.length) next ??= r;
  };
  obtain(want);
  return { missing, next };
}

/** 主路上还没过的第一道关卡。 */
function gateLeft(s: GameState): SpotDef | undefined {
  const { chapter, done } = s.story!;
  return CHAPTERS[chapter].layers.flatMap((l) => l.spots).filter((o) => o.at === "goal" && SPOTS[o.id].needs && !done.includes(o.id)).map((o) => SPOTS[o.id])[0];
}

/** 把过风口要用的灯拿到手里、点着。 */
function ready(s: GameState, gate: SpotDef): Action | null {
  if (blockOf(s, gate) === "light") return { type: "toggleLamp" };
  if (!canCamp(s)) return null;
  const { worn } = s.story!;
  const item = gate.needs!.find((id) => s.bag[id] > 0)!;
  const slot = [...HANDS].sort((a, b) => Number(!!worn[b] && LAMP_IDS.includes(worn[b]!)) - Number(!!worn[a] && LAMP_IDS.includes(worn[a]!))).find((hand) => typeof equip(s.bag, worn, hand, item) !== "string");
  return slot ? { type: "equip", slot, item } : null;
}

const canDo = (s: GameState, def: SpotDef) => canPass(s, def) && s.stats.strength > (def.effort ?? 0);

export function goalFor(s: GameState, sides = false): number | undefined {
  const floor = floorOf(s);
  const { chapter } = s.story!;
  const behind = (gate: SpotId, id: SpotId) => CHAPTERS[chapter].layers.some((l) => l.spots.some((p) => p.id === id && typeof p.at === "object" && "behind" in p.at && p.at.behind === gate));
  // 同一格有几处时，只看轮到的那一处：侧室没凿开，就还拿不到里面的东西。
  const front = (o: Spot) => floor.spots!.find((p) => p.pos === o.pos && spotOpen(s, p)) === o;
  const side = sides ? floor.spots!.find((o) => sidesOf(chapter).some((id) => id === o.id || behind(o.id, id)) && front(o) && canDo(s, SPOTS[o.id])) : undefined;
  if (side) return side.pos;
  if (s.bag[CHAPTERS[chapter].item] > 0) return floor.up;
  // 走完的章节重返，只为更深处还没拿的支线。
  if (s.story!.done.includes(CHAPTERS[chapter].goal)) {
    const deeper = CHAPTERS[chapter].layers.slice(s.layer).some((l) => l.spots.some((o) => sidesOf(chapter).includes(o.id) && !s.story!.done.includes(o.id) && !s.bag[SPOTS[o.id].gives!]));
    return sides && deeper ? floor.down! : floor.up;
  }
  const target = floor.down ?? floor.spots!.find((o) => o.id === CHAPTERS[chapter].goal)!.pos;
  const gate = floor.spots!.find((o) => o.pos === target && SPOTS[o.id].needs && spotOpen(s, o));
  const block = gate ? blockOf(s, SPOTS[gate.id]) : null;
  if (!block || block === "hold" || block === "light") return target;
  // 缺工具或灯油：先去捡看见过的材料，都没有就继续探路。
  const { missing } = block === "oil" ? { missing: ["oil"] as ItemId[] } : planFor(s.bag, SPOTS[gate!.id].needs![0]);
  return floor.piles.find((p) => floor.seen[p.pos] && missing.includes(p.item))?.pos;
}

/** 在普通机器人之上，会读字条、过关卡、拼东西、吃拼出来的食物。 */
export function decideStory(s: GameState, opts: StoryBotOptions = {}): Action {
  const { bag, stats } = s;
  const spot = spotHere(s);
  if (spot && canDo(s, SPOTS[spot.id])) return SPOTS[spot.id].endings ? { type: "visit", pick: opts.ending ?? "split" } : { type: "visit" };
  const change = opts.swap ? rewear(s) : null;
  if (change) return change;
  const gate = gateLeft(s);
  const block = gate ? blockOf(s, gate) : null;
  const flame = block === "hold" || block === "light" ? ready(s, gate!) : null;
  if (flame) return flame;
  const lacks = block === "tool";
  const plan = lacks ? planFor(bag, gate!.needs![0]) : { missing: block === "oil" ? ["oil" as ItemId] : [], next: null };
  const makes = (r: Recipe) => fitsIn(s, withItem(withItem(withItem(bag, r.a, -1), r.b, -1), r.id, 1)) && (!r.hot || nearFire(floorOf(s), s.pos));
  if (canCamp(s)) {
    if (plan.next && makes(plan.next)) return { type: "combine", a: plan.next.a, b: plan.next.b };
    // 过关卡的工具没到手前，材料不挪作他用。
    for (const id of lacks ? [] : (opts.craft ?? CRAFTS)) {
      const r = RECIPES.find((o) => o.id === id)!;
      if (id === "grapple" || (id === "salve" && bag.herb < 2)) continue;
      if (bag[r.a] > 0 && bag[r.b] > (r.a === r.b ? 1 : 0) && makes(r)) return { type: "combine", a: r.a, b: r.b };
    }
  }
  const need = (item: ItemId) => plan.missing.includes(item);
  const here = interactionAt(s);
  // 要的东西落在不能放东西的地方（比如事件点上），得先在旁边腾出格子。
  const awkward = canCamp(s) && floorOf(s).piles.some((p) => floorOf(s).seen[p.pos] && need(p.item) && distance(p.pos, s.pos) <= 2 && !isClear(floorOf(s), p.pos) && !fitsIn(s, withItem(bag, p.item, 1)));
  if (!awkward && here?.type === "pick" && !here.fits && need(here.item) && !canCamp(s)) {
    const { floors, layer, pos } = s;
    const search = flood(pos, (p) => floors[layer - 1].tiles[p] !== "#");
    const [next] = pathTo(search, search.order.find((p) => isClear(floors[layer - 1], p))!);
    return { type: "move", dx: xOf(next) - xOf(pos), dy: yOf(next) - yOf(pos) };
  }
  if (awkward || (here?.type === "pick" && !here.fits && need(here.item))) return { type: "drop", item: ROOM.find((id) => bag[id] > 0 && !gate!.needs!.some((tool) => partsIn(tool).includes(id)))! };
  if (stats.strength <= 45 && bag.salve > 0) return { type: "use", item: "salve" };
  if (stats.food <= 60 && bag.stew > 0) return { type: "use", item: "stew" };
  if (stats.food <= 65 && bag.soup > 0) return { type: "use", item: "soup" };
  // 过关卡要用的那一袋别喝了。
  if (stats.water <= 60 && bag.coldWater > (gate?.needs?.includes("coldWater") ? 1 : 0)) return { type: "use", item: "coldWater" };
  const notes = floorOf(s).spots!.filter((o) => floorOf(s).seen[o.pos] && spotOpen(s, o) && canDo(s, SPOTS[o.id]) && !SPOTS[o.id].gives && s.bag[CHAPTERS[s.story!.chapter].item] === 0);
  return decide(s, { loot: true, ...opts, need, goal: (now) => nearest(now, notes.map((o) => o.pos)) ?? goalFor(now, opts.sides) });
}

/** 拼出它要用到的全部原料，连中间的也算。 */
function partsIn(item: ItemId): ItemId[] {
  const r = RECIPES.find((o) => o.id === item);
  return r ? [r.a, r.b, ...partsIn(r.a), ...partsIn(r.b)] : [];
}

function nearest(s: GameState, cells: number[]): number | undefined {
  if (!cells.length) return undefined;
  const { dist } = route(s.pos, walkCost(s));
  return cells.filter((p) => dist[p] > 0 && dist[p] <= 12).sort((a, b) => dist[a] - dist[b])[0];
}

export interface StoryPlay {
  state: GameState;
  actions: Action[];
}

/** 会换装时，走岔的回合里有这么大的机会变成换错装备。 */
const FUMBLE = 0.3;

/** clumsy：每回合有这么大的机会乱走一步，用来模拟不熟练的玩家。 */
export function finish(start: GameState, opts: StoryBotOptions = {}, clumsy = 0): StoryPlay {
  let state = start;
  const actions: Action[] = [];
  const slips = new Rng(start.rng ^ 0x1234567);
  while (state.status === "exploring" && actions.length < MAX_TURNS) {
    let action = decideStory(state, opts);
    if (clumsy && slips.next() < clumsy) {
      const wrong = opts.swap && slips.next() < FUMBLE ? fumble(state, slips) : null;
      const [dx, dy] = wrong ? [0, 0] : slips.pick(DIRS);
      action = wrong ?? { type: "move", dx: dx!, dy: dy! };
    }
    const result = step(state, action);
    const [first] = result.events;
    if (first?.type === "rejected" && first.reason !== "wall") throw new Error(`机器人做了无效操作 ${JSON.stringify({ seed: state.seed, layer: state.layer, pos: state.pos, action, first })}`);
    if (result.state !== state) actions.push(action);
    state = result.state;
  }
  return { state, actions };
}

export const playStory = (story: Story, chapter: ChapterId, bag: Bag, entropy: number, opts?: StoryBotOptions, clumsy?: number): StoryPlay =>
  finish(depart(story, chapter, bag, `bot-${story.trips}-${entropy}`, entropy), opts, clumsy);

/** 同一章的层配置，换一张随机地图。 */
export function playAnywhere(story: Story, chapter: ChapterId, bag: Bag, seed: number, opts?: StoryBotOptions, clumsy?: number): StoryPlay {
  const { rng, story: trip, ...base } = depart(story, chapter, bag, `bot-${seed}`, seed);
  return finish(begin({ id: base.id, seed, cave: base.cave, rng, bag, story: trip }), opts, clumsy);
}

/** 从出口到目标的最短步数，衡量一张图有多长。 */
export function lengthOf(s: GameState): number {
  const floor = floorOf(s);
  const goal = floor.down ?? floor.spots!.find((o) => o.id === CHAPTERS[s.story!.chapter].goal)!.pos;
  return pathTo(flood(floor.up, (p) => floor.tiles[p] !== "#"), goal).length;
}
