import { bagWeight, fits, withItem } from "../src/core/bag";
import { canBurn, canCamp, canPitch, floorOf, interactionAt, newGame, step } from "../src/core/game";
import { DIRS, flood, inMap, at, pathTo, xOf, yOf, type Flood } from "../src/core/grid";
import type { Action, GameState } from "../src/core/types";
import type { CaveId } from "../src/data/caves";
import type { Bag, ItemId } from "../src/data/items";

export interface BotOptions {
  /** 从不扎营，用来检验力量会不会致死。 */
  neverCamp?: boolean;
  /** 沿途顺手捡晶石。 */
  loot?: boolean;
}

const MAX_TURNS = 5000;
const DETOUR = 10;
/** 装不下遗物时按这个顺序丢东西。 */
const MAKE_ROOM: ItemId[] = ["emptyBag", "crystal", "wood", "water", "oil", "ration", "herb", "tent"];

const toward = (s: GameState, search: Flood, target: number): Action => {
  const next = pathTo(search, target)[0];
  return { type: "move", dx: xOf(next) - xOf(s.pos), dy: yOf(next) - yOf(s.pos) };
};

/** 只依据玩家已探索到的信息做决定；会吃喝、扎营、取水、拿遗物后返程，不会提前撤退。 */
export function decide(s: GameState, opts: BotOptions = {}): Action {
  const floor = floorOf(s);
  const { stats, bag } = s;
  if (stats.food <= 65 && bag.ration > 0) return { type: "use", item: "ration" };
  if (stats.water <= 60 && bag.water > 0) return { type: "use", item: "water" };

  const comfy = canPitch(s) || canBurn(s);
  if (!opts.neverCamp && canCamp(s) && s.sinceRest > 30 && stats.food > 20 && stats.water > 20) {
    if (stats.strength <= 40 || (stats.spirit <= 40 && comfy)) return { type: "camp", tent: canPitch(s), fire: canBurn(s) };
  }
  if (stats.strength <= 30 && bag.herb > 0) return { type: "use", item: "herb" };

  const here = interactionAt(s);
  if (here?.type === "fill" || (here?.type === "drink" && stats.water <= 70)) return { type: "interact" };
  if (here?.type === "pick" && here.fits && (here.item === "relic" || opts.loot)) return { type: "interact" };

  if (here?.type === "pick" && here.item === "relic") {
    return { type: "drop", item: MAKE_ROOM.find((id) => bag[id] > 0)! };
  }

  const search = flood(s.pos, (p) => floor.seen[p] === 1 && floor.tiles[p] !== "#");
  const near = (positions: number[], limit = DETOUR) =>
    positions.filter((p) => search.dist[p] > 0 && search.dist[p] <= limit).sort((a, b) => search.dist[a] - search.dist[b])[0];

  if (bag.emptyBag > 0 || stats.water <= 50) {
    const spring = near(floor.springs.filter((p) => p.left > 0).map((p) => p.pos));
    if (spring !== undefined) return toward(s, search, spring);
  }
  if (opts.loot && fits(withItem(bag, "crystal", 1)) && bagWeight(bag) < 17) {
    const pile = near(floor.piles.filter((p) => p.item === "crystal").map((p) => p.pos));
    if (pile !== undefined) return toward(s, search, pile);
  }

  const goal = bag.relic > 0 ? floor.up : (floor.down ?? floor.piles.find((p) => p.item === "relic")?.pos ?? floor.up);
  if (s.pos === goal) return { type: "interact" };
  if (search.dist[goal] > 0) return toward(s, search, goal);

  const frontier = search.order.find(
    (p) =>
      p !== s.pos &&
      DIRS.some(([dx, dy]) => {
        const x = xOf(p) + dx;
        const y = yOf(p) + dy;
        return inMap(x, y) && !floor.seen[at(x, y)];
      }),
  );
  if (frontier === undefined) return { type: "wait" };
  return toward(s, search, frontier);
}

export function play(seed: number, cave: CaveId, bag: Bag, opts: BotOptions = {}): { state: GameState; actions: Action[] } {
  let state = newGame(seed, cave, bag);
  const actions: Action[] = [];
  while (state.status === "exploring" && actions.length < MAX_TURNS) {
    const action = decide(state, opts);
    const result = step(state, action);
    if (result.events[0]?.type === "rejected") throw new Error(`机器人做了无效操作 ${JSON.stringify({ seed, action, result: result.events })}`);
    actions.push(action);
    state = result.state;
  }
  return { state, actions };
}

