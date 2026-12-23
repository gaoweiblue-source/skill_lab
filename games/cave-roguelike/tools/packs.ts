import type { CaveId } from "../src/data/caves";
import { makeBag, STANDARD_PACK, type Bag } from "../src/data/items";

export const PACKS: Record<string, Bag> = {
  标准包: STANDARD_PACK,
  守夜包: { ...STANDARD_PACK, wood: 3, oil: 4, ration: 3, water: 3 },
  多水包: { ...STANDARD_PACK, wood: 1, water: 7, ration: 3 },
  御寒包: { ...STANDARD_PACK, cloak: 1, water: 3 },
  不带灯: { ...STANDARD_PACK, lamp: 0, oil: 0 },
  "无帐篷柴火": { ...STANDARD_PACK, tent: 0, wood: 0, tinder: 0, ration: 6, water: 6 },
  少食水: { ...STANDARD_PACK, ration: 1, water: 1 },
  空包: makeBag({}),
};

/** 每个洞窟最合适的背包。 */
export const BEST: Record<CaveId, string> = { limestone: "守夜包", ice: "御寒包", hot: "多水包" };
