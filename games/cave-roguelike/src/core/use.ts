import { BALANCE } from "../data/balance";
import type { ItemId } from "../data/items";
import type { Stat, Stats } from "./types";

/** 吃喝一份，四要素各变多少。 */
export const USE: Partial<Record<ItemId, Partial<Stats>>> = BALANCE.use;

/** 能吃能用的东西，各自主要补哪一项。 */
export const USABLE: Partial<Record<ItemId, Stat>> = { ration: "food", jerky: "food", water: "water", herb: "strength", tea: "spirit", salve: "strength", soup: "food", stew: "food", coldWater: "water", clearTea: "spirit" };

/** 不补四要素、但能直接用的东西。 */
export const TOOLS: readonly ItemId[] = ["smoke", "incense"];
export const canUse = (id: ItemId): boolean => id in USABLE || TOOLS.includes(id);
