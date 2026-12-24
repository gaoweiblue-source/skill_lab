import type { ItemId } from "./items";

/** 故事模式里身上的八个格子。名字会写进存档，发布后不能改。 */
export const SLOTS = ["head", "top", "legs", "cloak", "left", "right", "shoes", "back"] as const;
export type Slot = (typeof SLOTS)[number];
export type Worn = Readonly<Partial<Record<Slot, ItemId>>>;

export const HANDS: readonly Slot[] = ["left", "right"];
/** 穿着的东西重量打几折；拿在手里的算全重。 */
export const WORN_WEIGHT = 0.5;

export const SLOT_NAMES: Record<Slot, string> = { head: "头盔", top: "上衣", legs: "裤子", cloak: "斗篷", left: "左手", right: "右手", shoes: "鞋", back: "背包" };

export const SLOT_ABOUT: Record<Slot, string> = {
  head: "护住脑袋",
  top: "冷热里的内层",
  legs: "护住腿脚",
  cloak: "大幅御寒或隔热",
  left: "灯要拿在手里才亮",
  right: "灯要拿在手里才亮",
  shoes: "走得稳，走得久",
  back: "背得动，带得下",
};

export const LAMP_IDS: readonly ItemId[] = ["lamp", "minerLamp", "everLamp"];

/** 能穿戴的东西各占哪些格。钩绳和骨镐放背包里也能用，拿在手里只是省一个格子。 */
export const GEAR_SLOTS: Partial<Record<ItemId, readonly Slot[]>> = {
  cloak: ["cloak"],
  mantle: ["cloak"],
  lamp: HANDS,
  minerLamp: HANDS,
  everLamp: HANDS,
  grapple: HANDS,
  pick: HANDS,
  strap: ["back"],
  rig: ["back"],
};

export const fitsSlot = (item: ItemId, slot: Slot): boolean => !!GEAR_SLOTS[item]?.includes(slot);
