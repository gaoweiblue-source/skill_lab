import { bagWeight, withItem } from "../src/core/bag";
import { fitsIn } from "../src/core/equip";
import { beastTooClose, canFlare, hazardAt, ventPhase, walkCost } from "../src/core/dangers";
import { canBurn, canCamp, canPitch, canUnroll, floorOf, interactionAt, newGame, oilLeft, step } from "../src/core/game";
import { DIRS, distance, flood, inMap, at, pathTo, route, xOf, yOf, type Flood } from "../src/core/grid";
import { canAfford, optionsLeft } from "../src/core/sites";
import type { Action, GameState, Site } from "../src/core/types";
import type { CaveId } from "../src/data/caves";
import { VENT_ERUPTS } from "../src/data/dangers";
import { LOOT_IDS, type Bag, type ItemId } from "../src/data/items";
import type { SiteOptionId } from "../src/data/sites";

export interface BotOptions {
  /** 从不扎营，用来检验力量会不会致死。 */
  neverCamp?: boolean;
  /** 沿途顺手捡晶石。 */
  loot?: boolean;
  /** 对危险视而不见，走最短路硬闯，用来衡量危险有多重。 */
  careless?: boolean;
  /** 故事模式用：现在要去哪；undefined 表示还不知道，继续探路。 */
  goal?: (s: GameState) => number | undefined;
  /** 再重也要捡的东西。 */
  need?: (item: ItemId) => boolean;
}

const MAX_TURNS = 5000;
const DETOUR = 10;
/** 装不下遗物时按这个顺序丢东西。 */
const MAKE_ROOM: ItemId[] = ["emptyBag", "coin", "crystal", "pearl", "fossil", "opal", "wood", "water", "oil", "ration", "jerky", "tea", "herb", "bedroll", "tent"];

/** 沿路走一步；前面是喷口就等到能一口气穿过去再走。 */
const walk = (s: GameState, search: Flood, target: number, careless = false): Action => {
  const path = pathTo(search, target);
  const vent = (p: number) => {
    const h = hazardAt(s, p);
    return h?.kind === "vent" ? h : null;
  };
  if (!careless && !vent(s.pos)) {
    for (const [i, p] of path.entries()) {
      const h = vent(p);
      if (!h) break;
      if (ventPhase({ ...s, turns: s.turns + i + 1 }, h) === VENT_ERUPTS) return { type: "wait" };
    }
  }
  return { type: "move", dx: xOf(path[0]) - xOf(s.pos), dy: yOf(path[0]) - yOf(s.pos) };
};

/** 在某个事件点想选的选项；不想碰就返回 undefined。 */
function wish(s: GameState, site: Site, opts: BotOptions): SiteOptionId | undefined {
  const { stats, bag } = s;
  const floor = floorOf(s);
  const goalKnown = floor.down !== null ? floor.seen[floor.down] : floor.piles.some((p) => p.item === "relic" && floor.seen[p.pos]);
  const want: Record<SiteOptionId, boolean> = {
    search: stats.spirit > 45,
    mourn: stats.spirit <= 45,
    follow: !goalKnown && bag.relic === 0 && stats.spirit > 45,
    fill: stats.water <= 60 || bag.emptyBag > 0,
    dive: !!opts.loot && stats.strength > 60,
  };
  return optionsLeft(site).find((o) => want[o.id] && canAfford(s, o))?.id;
}

/** 只依据玩家已探索到的信息做决定；会吃喝、扎营、取水、拿遗物后返程，不会提前撤退。 */
export function decide(s: GameState, opts: BotOptions = {}): Action {
  const floor = floorOf(s);
  const { stats, bag } = s;
  if (stats.food <= 55 && bag.jerky > 0 && stats.water > 35) return { type: "use", item: "jerky" };
  if (stats.food <= 65 && bag.ration > 0) return { type: "use", item: "ration" };
  if (stats.water <= 60 && bag.water > 0) return { type: "use", item: "water" };

  if (stats.spirit <= 50 && bag.tea > 0 && stats.water > 40) return { type: "use", item: "tea" };

  const chased = floor.beasts.some((b) => b.mood === "alert" && distance(b.pos, s.pos) <= 2);
  if (!opts.careless && chased && canFlare(s) && oilLeft(s) > 100) return { type: "flare" };

  const bedroll = !canPitch(s) && canUnroll(s);
  const comfy = canPitch(s) || bedroll || canBurn(s);
  if (!opts.neverCamp && canCamp(s) && !beastTooClose(s) && s.sinceRest > 30 && stats.food > 20 && stats.water > 20) {
    if (stats.strength <= 40 || (stats.spirit <= 40 && comfy)) return { type: "camp", tent: canPitch(s), bedroll, fire: canBurn(s) };
  }
  if (stats.strength <= 30 && bag.herb > 0) return { type: "use", item: "herb" };

  const useful = (item: ItemId) => opts.need?.(item) || (!LOOT_IDS.includes(item) && item !== "tent" && bagWeight(bag) < 16);
  const here = interactionAt(s);
  if (here?.type === "site") {
    const option = wish(s, floor.sites.find((site) => site.pos === s.pos)!, opts);
    if (option) return { type: "choose", option };
  }
  if (here?.type === "fill" || (here?.type === "drink" && stats.water <= 70)) return { type: "interact" };
  if (here?.type === "pick" && here.fits && (here.item === "relic" || (opts.loot && LOOT_IDS.includes(here.item)) || useful(here.item))) return { type: "interact" };

  if (here?.type === "pick" && here.item === "relic") {
    return { type: "drop", item: MAKE_ROOM.find((id) => bag[id] > 0)! };
  }

  const search = opts.careless
    ? flood(s.pos, (p) => floor.seen[p] === 1 && floor.tiles[p] !== "#")
    : route(s.pos, walkCost(s));
  const toward = (target: number) => walk(s, search, target, opts.careless);
  const near = (positions: number[], limit = DETOUR) =>
    positions.filter((p) => search.dist[p] > 0 && search.dist[p] <= limit).sort((a, b) => search.dist[a] - search.dist[b])[0];

  if (bag.emptyBag > 0 || stats.water <= 50) {
    const spring = near(floor.springs.filter((p) => p.left > 0).map((p) => p.pos));
    if (spring !== undefined) return toward(spring);
  }
  const site = near(floor.sites.filter((o) => wish(s, o, opts)).map((o) => o.pos));
  if (site !== undefined) return toward(site);
  const wanted = (item: ItemId) => (opts.loot && item !== "relic" && LOOT_IDS.includes(item) && bagWeight(bag) < 17) || useful(item);
  const pile = near(floor.piles.filter((p) => wanted(p.item) && fitsIn(s, withItem(bag, p.item, 1))).map((p) => p.pos));
  if (pile !== undefined) return toward(pile);

  const goal = opts.goal ? opts.goal(s) : bag.relic > 0 ? floor.up : (floor.down ?? floor.piles.find((p) => p.item === "relic")?.pos ?? floor.up);
  if (s.pos === goal) return { type: "interact" };
  if (goal !== undefined && search.dist[goal] > 0) return toward(goal);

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
  return toward(frontier);
}

export function play(seed: number, cave: CaveId, bag: Bag, opts: BotOptions = {}): { state: GameState; actions: Action[]; lost: number } {
  let state = newGame(seed, cave, bag);
  const actions: Action[] = [];
  let lost = 0;
  while (state.status === "exploring" && actions.length < MAX_TURNS) {
    const action = decide(state, opts);
    const result = step(state, action);
    if (result.events[0]?.type === "rejected") throw new Error(`机器人做了无效操作 ${JSON.stringify({ seed, action, result: result.events })}`);
    actions.push(action);
    for (const e of result.events) if (e.type === "hurt") for (const v of Object.values(e.damage)) lost -= v;
    state = result.state;
  }
  return { state, actions, lost };
}

