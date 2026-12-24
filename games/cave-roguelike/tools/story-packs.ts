import { NEW_STORY, type Story } from "../src/core/journey";
import { STANDARD_PACK, type Bag } from "../src/data/items";
import { NO_ATTRS } from "../src/data/story-rules";
import { PACKS } from "./packs";

/** 每章合适的背包，机器人和测试都用这几份。 */
export const ECHO_PACK: Bag = { ...PACKS.守夜包, grapple: 1 };
export const ICE_PACK: Bag = { ...STANDARD_PACK, wood: 3, oil: 3, ration: 6, water: 2, cloak: 1 };
export const HOT_PACK: Bag = { ...STANDARD_PACK, wood: 0, oil: 3, ration: 2, water: 6, herb: 2, mantle: 1 };

/** 按计划走到某一章门口时的样子：预期的点数、分法和仓库。 */
export function storyAt(chapter: "echo" | "ice" | "hot"): Story {
  if (chapter === "echo") return { ...NEW_STORY, cleared: ["prologue"], points: 1, attrs: { ...NO_ATTRS, nerve: 1 }, stash: { grapple: 1 } };
  if (chapter === "ice") return { ...NEW_STORY, cleared: ["prologue", "echo"], points: 2, attrs: { ...NO_ATTRS, nerve: 1, body: 1 }, stash: { grapple: 1, cloak: 1 } };
  return { ...NEW_STORY, cleared: ["prologue", "echo", "ice"], points: 5, attrs: { ...NO_ATTRS, nerve: 1, body: 2, leg: 2 }, stash: { grapple: 1, cloak: 1, mantle: 1 } };
}
