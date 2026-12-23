import type { Stats } from "../core/types";

export const HAZARD_KINDS = ["rockfall", "thinIce", "vent"] as const;
export type HazardKind = (typeof HAZARD_KINDS)[number];

export const BEAST_KINDS = ["bats", "crawler"] as const;
export type BeastKind = (typeof BEAST_KINDS)[number];

export interface HazardDef {
  name: string;
  desc: string;
  damage: Partial<Stats>;
  /** 一片占几格。 */
  size: readonly [number, number];
}

/** 单次伤害都低于警告线，状态良好时不会被一下打死。 */
export const HAZARDS: Record<HazardKind, HazardDef> = {
  rockfall: { name: "松动的岩顶", desc: "踩上去会落石", damage: { strength: -16 }, size: [3, 5] },
  thinIce: { name: "薄冰", desc: "负重超过 12 kg 会踩破", damage: { strength: -14, spirit: -8 }, size: [4, 7] },
  vent: { name: "热气喷口", desc: "冒泡后下一步喷发，看准间隙再过", damage: { water: -18 }, size: [2, 3] },
};

export const ICE_HOLDS = 12;
/** 喷口周期：0、1 平静，2 冒泡预警，3 喷发。 */
export const VENT_CYCLE = 4;
export const VENT_WARNING = 2;
export const VENT_ERUPTS = 3;

export interface BeastDef {
  name: string;
  desc: string;
  damage: Partial<Stats>;
}

export const BEASTS: Record<BeastKind, BeastDef> = {
  bats: { name: "蝙蝠群", desc: "在附近乱飞，撞上会受惊", damage: { strength: -5, spirit: -13 } },
  crawler: { name: "穴居兽", desc: "靠近 3 格会惊醒追来，但跑不过你", damage: { strength: -22 } },
};

export const BEAST = {
  wakeRange: 3,
  /** 追出这么远就放弃。 */
  leash: 9,
  /** 眼睛会反光，这个距离内有视线就能发现，不受灯光限制。 */
  eyesRange: 6,
  roam: 3,
  roamChance: 0.6,
  /** 每 3 回合歇 1 回合，所以能甩掉。 */
  restEvery: 3,
  fleeTurns: 25,
  flareRange: 5,
  flareOil: 40,
} as const;

export const PHANTOM = { chance: 0.1, max: 3, steps: -1.5 } as const;
