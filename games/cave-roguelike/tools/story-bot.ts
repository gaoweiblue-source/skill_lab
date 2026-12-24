import { recipeOf } from "../src/core/craft";
import { begin, canCamp, floorOf, interactionAt, nearFire, step } from "../src/core/game";
import { fits, withItem } from "../src/core/bag";
import { depart, type Story } from "../src/core/journey";
import { DIRS, flood, pathTo, route } from "../src/core/grid";
import { walkCost } from "../src/core/dangers";
import { canPass, spotHere, spotOpen } from "../src/core/spots";
import { Rng } from "../src/core/rng";
import type { Action, GameState } from "../src/core/types";
import type { Bag, ItemId } from "../src/data/items";
import { CHAPTERS, SPOTS, type ChapterId } from "../src/data/story";
import { RECIPES, type RecipeId } from "../src/data/recipes";
import { decide, type BotOptions } from "./bot";

export interface StoryBotOptions extends BotOptions {
  /** 顺手拼哪些东西，按这个顺序试。 */
  craft?: readonly RecipeId[];
}

/** 背包满了又缺主线材料时，按这个顺序丢。 */
const ROOM: readonly ItemId[] = ["emptyBag", "coin", "crystal", "fossil", "moss", "wax", "glowcap", "hide", "wood", "water", "ration"];
const MAX_TURNS = 5000;
export const CRAFTS: readonly RecipeId[] = ["grapple", "waxBrick", "strap", "rig", "lens", "minerLamp", "salve"];

/** 手上有工具，或已经有的东西能当场拼出工具。 */
const hasTool = (s: GameState) => canPass(s, SPOTS["pro-cliff"]);

export function goalFor(s: GameState): number | undefined {
  const floor = floorOf(s);
  const { chapter } = s.story!;
  if (s.bag[CHAPTERS[chapter].item] > 0) return floor.up;
  const target = floor.down ?? floor.spots!.find((o) => o.id === CHAPTERS[chapter].goal)!.pos;
  const gate = floor.spots!.find((o) => o.pos === target && SPOTS[o.id].kind === "cliff");
  if (!gate || !spotOpen(s, gate) || hasTool(s)) return target;
  // 缺工具：先去捡看见过的麻绳和铁片，都没有就继续探路。
  return floor.piles.find((p) => floor.seen[p.pos] && ((p.item === "rope" && !s.bag.rope) || (p.item === "iron" && !s.bag.iron)))?.pos;
}

/** 在普通机器人之上，会读字条、过关卡、拼东西、吃拼出来的食物。 */
export function decideStory(s: GameState, opts: StoryBotOptions = {}): Action {
  const { bag, stats } = s;
  const spot = spotHere(s);
  if (spot && canPass(s, SPOTS[spot.id])) return { type: "visit" };
  const gated = CHAPTERS[s.story!.chapter].layers.some((l) => l.spots.some((o) => SPOTS[o.id].kind === "cliff" && !s.story!.done.includes(o.id)));
  const lacks = gated && !hasTool(s);
  if (canCamp(s)) {
    // 过断崖的工具没到手前，麻绳和铁片不挪作他用。
    for (const id of lacks ? (["grapple"] as const) : (opts.craft ?? CRAFTS)) {
      const r = RECIPES.find((o) => o.id === id)!;
      if (bag[r.a] > 0 && bag[r.b] > 0 && recipeOf(r.a, r.b) && !(id === "grapple" && !lacks) && !(id === "salve" && bag.herb < 2) && fits(withItem(withItem(withItem(bag, r.a, -1), r.b, -1), id, 1)) && (!r.hot || nearFire(floorOf(s), s.pos))) return { type: "combine", a: r.a, b: r.b };
    }
  }
  const need = (item: ItemId) => lacks && (item === "rope" || item === "iron") && bag[item] === 0;
  const here = interactionAt(s);
  if (here?.type === "pick" && !here.fits && need(here.item)) return { type: "drop", item: ROOM.find((id) => bag[id] > 0)! };
  if (stats.strength <= 45 && bag.salve > 0) return { type: "use", item: "salve" };
  if (stats.food <= 60 && bag.stew > 0) return { type: "use", item: "stew" };
  if (stats.food <= 65 && bag.soup > 0) return { type: "use", item: "soup" };
  const notes = floorOf(s).spots!.filter((o) => floorOf(s).seen[o.pos] && spotOpen(s, o) && canPass(s, SPOTS[o.id]) && !SPOTS[o.id].gives && s.bag[CHAPTERS[s.story!.chapter].item] === 0);
  return decide(s, { loot: true, ...opts, need, goal: (now) => nearest(now, notes.map((o) => o.pos)) ?? goalFor(now) });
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

/** clumsy：每回合有这么大的机会乱走一步，用来模拟不熟练的玩家。 */
export function finish(start: GameState, opts: StoryBotOptions = {}, clumsy = 0): StoryPlay {
  let state = start;
  const actions: Action[] = [];
  const slips = new Rng(start.rng ^ 0x1234567);
  while (state.status === "exploring" && actions.length < MAX_TURNS) {
    let action = decideStory(state, opts);
    if (clumsy && slips.next() < clumsy) {
      const [dx, dy] = slips.pick(DIRS);
      action = { type: "move", dx, dy };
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
