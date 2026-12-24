import { CHAPTERS, SPOTS, type SpotDef } from "../data/story";
import { ALL_ITEM_IDS, type Bag, type ItemId } from "../data/items";
import { fits, withItem } from "./bag";
import { recipeOf } from "./craft";
import { canCamp, floorOf, nearFire, withFloor } from "./state";
import type { GameEvent, GameState, Pile, Reject, Spot, Trip } from "./types";

const itemsOf = (bag: Partial<Bag>): [ItemId, number][] => ALL_ITEM_IDS.flatMap((id) => (bag[id] ? [[id, bag[id]] as [ItemId, number]] : []));

/** 这个地点还有没有事可做。目标物在身上时就不用再拿；倒下后没捡回来，可以重新拿一份。 */
export function spotOpen(s: GameState, spot: Spot): boolean {
  const { gives } = SPOTS[spot.id];
  if (spot.id === "lost") return s.story!.lost !== null;
  return gives ? s.bag[gives] === 0 : !s.story!.done.includes(spot.id);
}

/** 脚下的地点；同一处有好几样时按顺序来，所以关卡挡在营地前面。 */
export const spotHere = (s: GameState): Spot | undefined => floorOf(s).spots?.find((spot) => spot.pos === s.pos && spotOpen(s, spot));

export const canPass = (s: GameState, def: SpotDef): boolean => !def.needs || def.needs.some((id) => s.bag[id] > 0);

const withTrip = (s: GameState, patch: Partial<Trip>): GameState => ({ ...s, story: { ...s.story!, ...patch } });

/** 读字条、过关卡、拿目标物、捡回遗落包。 */
export function visit(s: GameState, events: GameEvent[]): GameState | Reject {
  const spot = s.story && spotHere(s);
  if (!spot) return "nothing";
  const story = s.story!;
  const def = SPOTS[spot.id];
  if (!canPass(s, def)) return "needTool";
  if (spot.id === "lost") {
    const { items } = story.lost!;
    let { bag } = s;
    const piles: Pile[] = [...floorOf(s).piles];
    for (const [item, count] of itemsOf(items)) {
      let left = item === CHAPTERS[story.chapter].item && bag[item] ? 0 : count;
      while (left > 0 && fits(withItem(bag, item, 1))) {
        bag = withItem(bag, item, 1);
        left--;
      }
      if (left) piles.push({ pos: s.pos, item, count: left });
    }
    events.push({ type: "recovered", items });
    return withFloor(withTrip({ ...s, bag }, { lost: null }), { piles });
  }
  if (def.gives) {
    const bag = withItem(s.bag, def.gives, 1);
    if (!fits(bag)) return "tooHeavy";
    events.push({ type: "visited", id: spot.id, learned: null });
    return { ...s, bag };
  }
  const learned = def.teaches && !story.recipes.includes(def.teaches) ? def.teaches : null;
  events.push({ type: "visited", id: spot.id, learned });
  return withTrip(s, { done: [...story.done, spot.id], recipes: learned ? [...story.recipes, learned] : story.recipes });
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
  if (!fits(bag)) return "tooHeavy";
  const { recipes } = s.story;
  const first = !recipes.includes(recipe.id);
  events.push({ type: "combined", a, b, item: recipe.id, first });
  return withTrip({ ...s, bag }, first ? { recipes: [...recipes, recipe.id] } : {});
}
