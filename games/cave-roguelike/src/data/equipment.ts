import type { ItemId } from "./items";

/**
 * 故事模式里身上的格子。名字会写进存档，发布后不能改。
 * hook 是灯盔上的灯钩，只有戴着灯盔时才有。
 */
export const SLOTS = ["head", "hook", "top", "legs", "cloak", "left", "right", "shoes", "back"] as const;
export type Slot = (typeof SLOTS)[number];
export type Worn = Readonly<Partial<Record<Slot, ItemId>>>;

/** 装备页上画出来的八格。 */
export const DOLL: readonly Slot[] = SLOTS.filter((slot) => slot !== "hook");
export const HANDS: readonly Slot[] = ["left", "right"];
/** 重量算全重、东西可以在它们之间挪的格子。 */
export const HELD: readonly Slot[] = ["left", "right", "hook"];
/** 穿着的东西重量打几折；拿在手里、挂在灯钩上的算全重。 */
export const WORN_WEIGHT = 0.5;

export const SLOT_NAMES: Record<Slot, string> = { head: "头盔", hook: "灯钩", top: "上衣", legs: "裤子", cloak: "斗篷", left: "左手", right: "右手", shoes: "鞋", back: "背包" };

export const SLOT_ABOUT: Record<Slot, string> = {
  head: "少受落石和蝙蝠的伤",
  hook: "挂一盏灯",
  top: "贴身穿，防冷或防热",
  legs: "少受咬伤和烫伤",
  cloak: "大幅御寒或隔热",
  left: "灯要拿在手里才亮",
  right: "灯要拿在手里才亮",
  shoes: "走久了没那么累",
  back: "能多背一些",
};

/** 从差到好排。 */
export const LAMP_IDS: readonly ItemId[] = ["lamp", "minerLamp", "everLamp", "undying"];
/** 带灯钩的头盔。 */
export const HOOK_HELMET: ItemId = "lampHelm";

const LAMP_SLOTS: readonly Slot[] = [...HANDS, "hook"];

/** 能穿戴的东西各占哪些格。钩绳和骨镐放背包里也能用，拿在手里只是省一个格子。 */
export const GEAR_SLOTS: Partial<Record<ItemId, readonly Slot[]>> = {
  hat: ["head"],
  lampHelm: ["head"],
  linen: ["top"],
  iceShirt: ["top"],
  furCoat: ["top"],
  jadeCoat: ["top"],
  wraps: ["legs"],
  greaves: ["legs"],
  cloak: ["cloak"],
  mantle: ["cloak"],
  lamp: LAMP_SLOTS,
  minerLamp: LAMP_SLOTS,
  everLamp: LAMP_SLOTS,
  undying: LAMP_SLOTS,
  grapple: HANDS,
  pick: HANDS,
  staff: HANDS,
  ironStaff: HANDS,
  warmer: HANDS,
  boots: ["shoes"],
  cramponBoots: ["shoes"],
  strap: ["back"],
  rig: ["back"],
  frame: ["back"],
};

export const fitsSlot = (item: ItemId, slot: Slot): boolean => !!GEAR_SLOTS[item]?.includes(slot);

export type Harm = "rockfall" | "bats" | "crawler" | "vent";

/** 装备给的好处。衣物和手炉只在冷处或热处起作用，不会帮倒忙。 */
export interface GearEffect {
  /** 冷处体感回升几度。 */
  warm?: number;
  /** 热处体感降几度。 */
  cool?: number;
  /** 哪些伤害打折，乘几。 */
  guard?: Partial<Record<Harm, number>>;
  /** 久不扎营多费的力气乘几。 */
  fatigue?: number;
  /** 扎营后多走几步才开始累。 */
  grace?: number;
  /** 薄冰承重几 kg。 */
  iceHolds?: number;
  /** 穴居兽靠到几格内才惊醒。 */
  wake?: number;
  maxWeight?: number;
  maxSlots?: number;
}

const HEAD_GUARD = { rockfall: 0.5, bats: 0.5 };
const LEG_GUARD = { crawler: 0.5, vent: 0.5 };

export const EFFECTS: Partial<Record<ItemId, GearEffect>> = {
  hat: { guard: HEAD_GUARD },
  lampHelm: { guard: HEAD_GUARD },
  linen: { cool: 2 },
  iceShirt: { cool: 4 },
  furCoat: { warm: 2 },
  jadeCoat: { warm: 4 },
  wraps: { guard: LEG_GUARD },
  greaves: { guard: LEG_GUARD, wake: 1 },
  staff: { fatigue: 0.7 },
  ironStaff: { fatigue: 0.5 },
  warmer: { warm: 3 },
  boots: { grace: 40 },
  cramponBoots: { grace: 40, iceHolds: 16 },
  rig: { guard: { rockfall: 0.5 } },
  frame: { maxWeight: 22, maxSlots: 16 },
};

/** 全身衣物加起来，体感最多回升和最多降几度。 */
export const WARMTH_CAP = 9;
export const COOLING_CAP = 6;
