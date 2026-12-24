import { NEW_STORY, type Story } from "../src/core/journey";
import { makeBag, STANDARD_PACK, type Bag, type ItemId } from "../src/data/items";
import { NO_ATTRS, type Attrs } from "../src/data/story-rules";
import { PACKS } from "./packs";

/** 每章合适的背包，机器人和测试都用这几份。 */
export const ECHO_PACK: Bag = { ...PACKS.守夜包, grapple: 1 };
export const ICE_PACK: Bag = { ...STANDARD_PACK, wood: 3, oil: 3, ration: 6, water: 2, cloak: 1 };
export const HOT_PACK: Bag = { ...STANDARD_PACK, wood: 0, oil: 3, ration: 2, water: 6, herb: 2, mantle: 1 };
/** 斗篷和披风都带着，外加老岑的灯。 */
export const RIFT_PACK: Bag = { ...STANDARD_PACK, wood: 1, oil: 3, ration: 4, water: 3, cloak: 1, mantle: 1, cenLamp: 1 };

/** 两件外衣，多带的水里有一袋要泼石门。 */
export const HEART_PACK: Bag = { ...STANDARD_PACK, wood: 1, oil: 2, ration: 2, water: 5, herb: 2, cloak: 1, mantle: 1, undying: 1, lamp: 0 };
/** 打算取尽：回来全是冰，饿得快，水换成口粮。 */
export const TAKE_PACK: Bag = { ...HEART_PACK, ration: 4, water: 4, herb: 1 };

/** 按计划走到某一章门口时的样子：预期的点数、分法和仓库。 */
export function storyAt(chapter: "echo" | "ice" | "hot" | "rift" | "heart"): Story {
  if (chapter === "echo") return { ...NEW_STORY, cleared: ["prologue"], points: 1, attrs: { ...NO_ATTRS, nerve: 1 }, stash: { grapple: 1 } };
  if (chapter === "ice") return { ...NEW_STORY, cleared: ["prologue", "echo"], points: 2, attrs: { ...NO_ATTRS, nerve: 1, body: 1 }, stash: { grapple: 1, cloak: 1 } };
  if (chapter === "heart")
    return {
      ...NEW_STORY,
      cleared: ["prologue", "echo", "ice", "hot", "rift"],
      done: ["echo-page", "hot-page", "rift-cen"],
      points: 9,
      attrs: { ...NO_ATTRS, nerve: 3, body: 3, leg: 3 },
      stash: { grapple: 1, cloak: 1, mantle: 1, undying: 1 },
      choices: { "hot-done": "tell" },
    };
  if (chapter === "rift") return { ...NEW_STORY, cleared: ["prologue", "echo", "ice", "hot"], points: 7, attrs: { ...NO_ATTRS, nerve: 2, body: 3, leg: 2 }, stash: { grapple: 1, cloak: 1, mantle: 1, cenLamp: 1 }, choices: { "hot-done": "tell" } };
  return { ...NEW_STORY, cleared: ["prologue", "echo", "ice"], points: 5, attrs: { ...NO_ATTRS, nerve: 1, body: 2, leg: 2 }, stash: { grapple: 1, cloak: 1, mantle: 1 } };
}

type GearChapter = "echo" | "ice" | "hot";

/** 到这一章时身上原有的装备、大致凑得齐的新装备，和每格最好的新装备。 */
const WORN_NOW: Record<GearChapter, ItemId[]> = { echo: ["lamp", "grapple"], ice: ["lamp", "cloak"], hot: ["lamp", "mantle"] };
const COMMON: Record<GearChapter, ItemId[]> = { echo: ["wraps"], ice: ["hat", "furCoat", "wraps", "boots", "strap"], hot: ["hat", "linen", "wraps", "boots", "strap", "staff"] };
const BEST: Record<GearChapter, ItemId[]> = {
  echo: ["lampHelm", "jadeCoat", "greaves", "cramponBoots", "ironStaff", "frame"],
  ice: ["lampHelm", "jadeCoat", "greaves", "cramponBoots", "ironStaff", "warmer", "frame"],
  hot: ["lampHelm", "iceShirt", "greaves", "cramponBoots", "ironStaff", "frame"],
};
/** 重返这一章时实际最多能分到的属性。 */
const MOST_ATTRS: Record<GearChapter, Attrs> = {
  echo: { leg: 0, body: 1, nerve: 2, craft: 0 },
  ice: { leg: 1, body: 2, nerve: 2, craft: 0 },
  hot: { leg: 2, body: 3, nerve: 2, craft: 0 },
};

/** 口粮、水、柴、灯油、草药：按各套装备搜出来的吃喝配法。 */
type Supplies = [number, number, number, number, number];
const SUPPLIES: Record<GearChapter, [none: Supplies, common: Supplies, best: Supplies, most: Supplies]> = {
  echo: [[3, 2, 4, 4, 3], [2, 2, 4, 5, 3], [2, 2, 3, 5, 1], [2, 2, 3, 5, 1]],
  ice: [[8, 2, 2, 5, 3], [7, 2, 2, 3, 1], [7, 2, 1, 4, 1], [7, 2, 1, 4, 1]],
  hot: [[3, 7, 1, 5, 0], [2, 7, 0, 4, 0], [2, 7, 0, 5, 0], [2, 6, 1, 3, 1]],
};

export function gearRuns(chapter: GearChapter): { title: string; story: Story; bag: Bag; swap: boolean }[] {
  const base = storyAt(chapter);
  const run = (title: string, extra: ItemId[], [ration, water, wood, oil, herb]: Supplies, attrs = base.attrs) => {
    const gear = Object.fromEntries([...WORN_NOW[chapter], ...extra].map((id) => [id, 1]));
    return {
      title,
      story: { ...base, points: 16, attrs, stash: { ...base.stash, ...gear } },
      bag: makeBag({ tent: 1, tinder: 1, ration, water, wood, oil, herb, ...gear }),
      swap: extra.length > 0,
    };
  };
  const [none, common, best, most] = SUPPLIES[chapter];
  return [
    run("不穿新装备", [], none),
    run("常见装备", COMMON[chapter], common),
    run("最强装备", BEST[chapter], best),
    run("最强装备加最多属性", BEST[chapter], most, MOST_ATTRS[chapter]),
  ];
}
