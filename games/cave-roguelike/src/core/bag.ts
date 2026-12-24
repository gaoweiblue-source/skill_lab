import { BALANCE } from "../data/balance";
import { ALL_ITEM_IDS as ITEM_IDS, ITEMS, type Bag, type ItemId } from "../data/items";

const round = (n: number): number => Math.round(n * 10) / 10;

export const bagWeight = (bag: Bag): number =>
  round(ITEM_IDS.reduce((sum, id) => sum + ITEMS[id].weight * bag[id], 0));

export function bagSlots(bag: Bag): number {
  // 满袋和空袋是同一种容器，合在一起堆叠，这样喝水不会让背包突然超格。
  const bags = Math.ceil((bag.water + bag.emptyBag) / ITEMS.water.stack);
  return ITEM_IDS.reduce(
    (sum, id) =>
      id === "water" || id === "emptyBag" ? sum : sum + Math.ceil(bag[id] / ITEMS[id].stack) * ITEMS[id].slots,
    bags,
  );
}

export const fits = (bag: Bag): boolean =>
  bagWeight(bag) <= BALANCE.maxWeight && bagSlots(bag) <= BALANCE.maxSlots;

/** 身上的衣物让体感温度变化多少。 */
export const gearWarmth = (bag: Bag): number => (bag.cloak > 0 ? BALANCE.cloakWarmth : 0) + (bag.mantle > 0 ? BALANCE.mantleWarmth : 0);

export const withItem = (bag: Bag, item: ItemId, delta: number): Bag => ({ ...bag, [item]: bag[item] + delta });

export const canPack = (bag: Bag): boolean =>
  fits(bag) && ITEM_IDS.every((id) => Number.isInteger(bag[id]) && bag[id] >= 0 && bag[id] <= ITEMS[id].packMax);

export const bagScore = (bag: Bag): number => ITEM_IDS.reduce((sum, id) => sum + (ITEMS[id].score ?? 0) * bag[id], 0);

export interface BagCell {
  items: ItemId[];
  slots: number;
}

/** 把背包摊成一格格的堆叠，供界面绘制。 */
export function bagCells(bag: Bag): BagCell[] {
  return ITEM_IDS.filter((id) => id !== "emptyBag").flatMap((id) => {
    const units: ItemId[] = new Array(bag[id]).fill(id);
    if (id === "water") units.push(...new Array<ItemId>(bag.emptyBag).fill("emptyBag"));
    const { stack, slots } = ITEMS[id];
    return Array.from({ length: Math.ceil(units.length / stack) }, (_, i) => ({
      items: units.slice(i * stack, (i + 1) * stack),
      slots,
    }));
  });
}
