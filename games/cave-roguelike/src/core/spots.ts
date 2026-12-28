import { isPlot } from "../data/recipes";
import { HELD } from "../data/equipment";
import { ENDINGS, SPOTS, type EndingId, type SpotDef } from "../data/story";
import { ALL_ITEM_IDS, type Bag, type ItemId } from "../data/items";
import { withItem } from "./bag";
import { recipeOf } from "./craft";
import { fitsIn, withBag } from "./equip";
import { applyStats, canCamp, floorOf, hasEmber, nearFire, oilLeft, withFloor } from "./state";
import type { GameEvent, GameState, Pile, Reject, Spot, Trip } from "./types";

const itemsOf = (bag: Partial<Bag>): [ItemId, number][] => ALL_ITEM_IDS.flatMap((id) => (bag[id] ? [[id, bag[id]] as [ItemId, number]] : []));

/** 这个地点还有没有事可做。目标物在身上时就不用再拿；倒下后没捡回来，可以重新拿一份。 */
export function spotOpen(s: GameState, spot: Spot): boolean {
  const { gives, endings } = SPOTS[spot.id];
  if (endings) return !s.story!.ending;
  return !s.story!.done.includes(spot.id) && (!gives || s.bag[gives] === 0);
}

/** 脚下的地点；同一处有好几样时按顺序来，所以关卡挡在营地前面。 */
export const spotHere = (s: GameState): Spot | undefined => floorOf(s).spots?.find((spot) => spot.pos === s.pos && spotOpen(s, spot));

const holding = (s: GameState, ids: readonly ItemId[]): boolean => HELD.some((slot) => ids.some((id) => s.story?.worn[slot] === id));

/** 过这道关卡还差什么：没有工具、灯没拿在手里、灯里没油、灯没点着。 */
export type Block = "tool" | "hold" | "oil" | "light";
export function blockOf(s: GameState, def: SpotDef): Block | null {
  if (!def.needs) return null;
  if (!def.needs.some((id) => s.bag[id] > 0)) return "tool";
  if (!def.flame) return null;
  if (!holding(s, def.needs)) return "hold";
  if (!hasEmber(s) && oilLeft(s) <= 0) return "oil";
  return s.lampOn ? null : "light";
}

export const canPass = (s: GameState, def: SpotDef): boolean => blockOf(s, def) === null;

const withTrip = (s: GameState, patch: Partial<Trip>): GameState => ({ ...s, story: { ...s.story!, ...patch } });

/** 用得上的那件工具。 */
export const toolFor = (s: GameState, def: SpotDef): ItemId | undefined => def.needs?.find((id) => s.bag[id] > 0);

/** 这个地点现在有哪几页：有一页要手里提着某样东西才听得到。 */
export const pagesOf = (s: GameState, { pages, also }: SpotDef): readonly string[] => (also && holding(s, [also.item]) ? [...pages.slice(0, -1), also.page, ...pages.slice(-1)] : pages);

/** 选这个结局还差哪几处没办到。 */
export const endingLacks = (s: GameState, id: EndingId) => (ENDINGS[id].needs ?? []).filter((o) => !s.story!.done.includes(o));

/** 在火心前选定：火进灯里，山变冷，或者什么都不动。 */
function decide(s: GameState, id: EndingId, events: GameEvent[]): GameState | Reject {
  if (endingLacks(s, id).length) return "needTool";
  const { ember, chill } = ENDINGS[id];
  events.push({ type: "ended", id });
  // 冻住的喷口不会再喷。
  const floors = chill ? s.floors.map((f, i) => ({ ...f, temps: f.temps.map(() => chill[i]), hazards: f.hazards.filter((h) => h.kind !== "vent") })) : s.floors;
  return { ...withTrip(s, { ending: id }), floors, lampOn: s.lampOn || ember };
}

/** 读字条、过关卡、拿目标物、捡回遗落包；在火心前要说选哪一样。 */
export function visit(s: GameState, events: GameEvent[], pick?: EndingId): GameState | Reject {
  const spot = s.story && spotHere(s);
  if (!spot) return "nothing";
  const story = s.story!;
  const def = SPOTS[spot.id];
  if (!canPass(s, def)) return "needTool";
  if (def.effort && s.stats.strength <= def.effort) return "tooWeak";
  if (def.endings) return pick ? decide(withTrip(s, { done: [...new Set([...story.done, spot.id])] }), pick, events) : "choose";
  if (spot.id === "lost") {
    const { items } = story.lost!;
    let { bag } = s;
    const piles: Pile[] = [...floorOf(s).piles];
    for (const [item, count] of itemsOf(items)) {
      let left = isPlot(item) && bag[item] ? 0 : count;
      while (left > 0 && fitsIn(s, withItem(bag, item, 1))) {
        bag = withItem(bag, item, 1);
        left--;
      }
      if (left) piles.push({ pos: s.pos, item, count: left });
    }
    events.push({ type: "recovered", items });
    return withFloor(withTrip(withBag(s, bag), { lost: null }), { piles, spots: floorOf(s).spots!.filter((o) => o.id !== "lost") });
  }
  if (def.gives) {
    events.push({ type: "visited", id: spot.id, learned: null });
    return withBag(s, withItem(s.bag, def.gives, 1));
  }
  const learned = def.teaches && !story.recipes.includes(def.teaches) ? def.teaches : null;
  events.push({ type: "visited", id: spot.id, learned });
  const tool = def.spends && toolFor(s, def);
  // 泼出去的是水，袋子还在。
  const bag = tool ? withItem(withItem(s.bag, tool, -1), "emptyBag", tool === "coldWater" ? 1 : 0) : s.bag;
  const next = withTrip(withBag(s, bag), { done: [...story.done, spot.id], recipes: learned ? [...story.recipes, learned] : story.recipes });
  return def.effort ? applyStats(next, { strength: -def.effort }, events) : next;
}

/** 把两件东西拼成一件。拼不成就什么都不消耗，也不花回合。 */
export function combine(s: GameState, a: ItemId, b: ItemId, events: GameEvent[]): GameState | Reject {
  if (!s.story) return "notUsable";
  if (s.bag[a] <= 0 || s.bag[b] <= (a === b ? 1 : 0)) return "noItem";
  const recipe = recipeOf(a, b);
  if (!recipe) return "noBlend";
  if (!canCamp(s)) return "badSpot";
  if (recipe.hot && !nearFire(floorOf(s), s.pos)) return "needFire";
  const bag = withItem(withItem(withItem(s.bag, a, -1), b, -1), recipe.id, 1);
  if (!fitsIn(s, bag)) return "tooHeavy";
  const { recipes } = s.story;
  const first = !recipes.includes(recipe.id);
  events.push({ type: "combined", a, b, item: recipe.id, first });
  return withTrip(withBag(s, bag), first ? { recipes: [...recipes, recipe.id] } : {});
}
