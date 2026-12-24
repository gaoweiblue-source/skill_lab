import { BALANCE } from "../data/balance";
import { HANDS, SLOTS, WORN_WEIGHT, type Worn } from "../data/equipment";
import { ALL_ITEM_IDS as ITEM_IDS, ITEMS, type Bag, type ItemId } from "../data/items";

const round = (n: number): number => Math.round(n * 10) / 10;

export const wornCount = (worn: Worn, item: ItemId): number => SLOTS.filter((slot) => worn[slot] === item).length;

/** 背包里装着的：带着的减去穿在身上和拿在手里的。 */
export function carried(bag: Bag, worn?: Worn): Bag {
  if (!worn) return bag;
  const rest = { ...bag };
  for (const slot of SLOTS) {
    const item = worn[slot];
    if (item && rest[item] > 0) rest[item]--;
  }
  return rest;
}

/** 全身负重。穿着的打折，拿在手里和背着的算全重。 */
export function bagWeight(bag: Bag, worn: Worn = {}): number {
  const eased = SLOTS.reduce((sum, slot) => {
    const item = worn[slot];
    return item && !HANDS.includes(slot) ? sum + ITEMS[item].weight * (1 - WORN_WEIGHT) : sum;
  }, 0);
  return round(ITEM_IDS.reduce((sum, id) => sum + ITEMS[id].weight * bag[id], 0) - eased);
}

const BAGS: readonly ItemId[] = ["water", "emptyBag", "coldWater"];

export function bagSlots(all: Bag, worn?: Worn): number {
  const bag = carried(all, worn);
  // 满袋和空袋是同一种容器，合在一起堆叠，这样喝水不会让背包突然超格。
  const bags = Math.ceil((bag.water + bag.emptyBag + bag.coldWater) / ITEMS.water.stack);
  return ITEM_IDS.reduce(
    (sum, id) =>
      BAGS.includes(id) ? sum : sum + Math.ceil(bag[id] / ITEMS[id].stack) * ITEMS[id].slots,
    bags,
  );
}

export const fits = (bag: Bag, worn?: Worn): boolean =>
  bagWeight(bag, worn) <= BALANCE.maxWeight && bagSlots(bag, worn) <= BALANCE.maxSlots;

/**
 * 衣物在这个气温下让体感变化多少。故事里传 worn，只算穿在身上的。
 * oneCoat：几件里只算最合适的一件，否则全部叠加。
 */
export function gearWarmth(bag: Bag, temp: number, oneCoat: boolean, worn?: Worn): number {
  const on = (id: ItemId) => (worn ? worn.cloak === id : bag[id] > 0);
  const coats = [...(on("cloak") ? [BALANCE.cloakWarmth] : []), ...(on("mantle") ? [BALANCE.mantleWarmth] : [])];
  if (!oneCoat || coats.length < 2) return coats.reduce((sum, n) => sum + n, 0);
  const harsh = (n: number) => Math.max(BALANCE.coldBelow - temp - n, temp + n - BALANCE.hotAbove, 0);
  return coats.reduce((best, n) => (harsh(n) < harsh(best) ? n : best));
}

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
  return ITEM_IDS.filter((id) => id !== "emptyBag" && id !== "coldWater").flatMap((id) => {
    const units: ItemId[] = new Array(bag[id]).fill(id);
    if (id === "water") units.push(...new Array<ItemId>(bag.coldWater).fill("coldWater"), ...new Array<ItemId>(bag.emptyBag).fill("emptyBag"));
    const { stack, slots } = ITEMS[id];
    return Array.from({ length: Math.ceil(units.length / stack) }, (_, i) => ({
      items: units.slice(i * stack, (i + 1) * stack),
      slots,
    }));
  });
}
