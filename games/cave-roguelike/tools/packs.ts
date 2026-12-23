import { makeBag, STANDARD_PACK, type Bag } from "../src/data/items";

export const PACKS: Record<string, Bag> = {
  标准包: STANDARD_PACK,
  御寒包: { ...STANDARD_PACK, cloak: 1, water: 3 },
  不带灯: { ...STANDARD_PACK, lamp: 0, oil: 0 },
  "无帐篷柴火": { ...STANDARD_PACK, tent: 0, wood: 0, tinder: 0, ration: 6, water: 6 },
  少食水: { ...STANDARD_PACK, ration: 1, water: 1 },
  空包: makeBag({}),
};
