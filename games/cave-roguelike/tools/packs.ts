import type { CaveId } from "../src/data/caves";
import { makeBag, STANDARD_PACK, type Bag } from "../src/data/items";

const 守夜包: Bag = { ...STANDARD_PACK, wood: 3, oil: 4, ration: 3, water: 3 };
const 多水包: Bag = { ...STANDARD_PACK, wood: 1, water: 7, ration: 3 };
const 御寒包: Bag = { ...STANDARD_PACK, cloak: 1, water: 3 };

/** 只用初始物品。 */
export const PACKS: Record<string, Bag> = {
  标准包: STANDARD_PACK,
  守夜包,
  多水包,
  御寒包,
  不带灯: { ...STANDARD_PACK, lamp: 0, oil: 0 },
  "无帐篷柴火": { ...STANDARD_PACK, tent: 0, wood: 0, tinder: 0, ration: 6, water: 6 },
  少食水: { ...STANDARD_PACK, ration: 1, water: 1 },
  空包: makeBag({}),
};

/** 用上后来解锁的物品。 */
export const NEW_PACKS: Record<string, Bag> = {
  苦茶守夜包: { ...守夜包, wood: 2, tea: 2 },
  肉干御寒包: { ...御寒包, ration: 2, jerky: 2 },
  披风多水包: { ...多水包, wood: 0, water: 6, mantle: 1 },
  睡袋轻装包: { ...STANDARD_PACK, tent: 0, bedroll: 1, wood: 3, water: 5 },
};

/** 每个洞窟最合适的背包：初始物品的，和全部解锁之后的。 */
export const BEST: Record<CaveId, string> = { limestone: "守夜包", ice: "御寒包", hot: "多水包" };
export const NEW_BEST: Record<CaveId, string> = { limestone: "苦茶守夜包", ice: "肉干御寒包", hot: "披风多水包" };

/** 爬山搜索（tools/climb.ts）找到的最强背包，用来看上限。溶洞和冰窟放开新物品后也没找到更强的。 */
export const PEAKS: Record<CaveId, { initial: Bag; full: Bag }> = {
  limestone: {
    initial: makeBag({ tent: 1, lamp: 1, oil: 4, tinder: 1, wood: 4, ration: 3, water: 2, herb: 1 }),
    full: makeBag({ tent: 1, lamp: 1, oil: 4, tinder: 1, wood: 4, ration: 3, water: 2, herb: 1 }),
  },
  ice: {
    initial: makeBag({ tent: 1, lamp: 1, oil: 4, tinder: 1, wood: 3, ration: 6, herb: 1, cloak: 1 }),
    full: makeBag({ tent: 1, lamp: 1, oil: 4, tinder: 1, wood: 3, ration: 6, herb: 1, cloak: 1 }),
  },
  hot: {
    initial: makeBag({ tent: 1, lamp: 1, oil: 3, tinder: 1, wood: 1, ration: 2, water: 9, herb: 1 }),
    full: makeBag({ tent: 1, lamp: 1, oil: 3, tinder: 1, wood: 1, ration: 2, water: 9, tea: 1 }),
  },
};
