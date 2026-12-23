import type { BeastKind, HazardKind } from "./dangers";
import type { ItemId } from "./items";
import type { SiteKind } from "./sites";

export type CaveId = "limestone" | "ice" | "hot";

export interface CaveDef {
  name: string;
  desc: string;
  baseTemp: number;
  tempPerLayer: number;
  /** 精神消耗倍率：溶洞的压力来自黑暗和岔路。 */
  gloom: number;
  gem: ItemId;
  springs: readonly [number, number];
  springUses: number;
  /** 每层各放一片。 */
  hazards: readonly HazardKind[];
  beasts: readonly BeastKind[];
  sites: readonly SiteKind[];
}

export const LAYERS = 3;

/** 机器人走完全程的步数中位数，备包界面用作参照。 */
export const TYPICAL_STEPS = 340;

export const CAVES: Record<CaveId, CaveDef> = {
  limestone: {
    name: "溶洞",
    desc: "温度宜人，但岔路多、蝙蝠多，最磨人的是黑暗。",
    baseTemp: 14,
    tempPerLayer: -1,
    gloom: 2.2,
    gem: "fossil",
    springs: [1, 2],
    springUses: 3,
    hazards: ["rockfall", "rockfall"],
    beasts: ["bats", "bats", "crawler"],
    sites: ["pack", "voice", "lake"],
  },
  ice: {
    name: "冰窟",
    desc: "越深越冷，食物和力量掉得很快。背太重会踩破薄冰。",
    baseTemp: -2,
    tempPerLayer: -5,
    gloom: 1,
    gem: "pearl",
    springs: [1, 2],
    springUses: 3,
    hazards: ["thinIce", "thinIce", "rockfall"],
    beasts: ["crawler"],
    sites: ["pack", "voice", "lake"],
  },
  hot: {
    name: "热泉",
    desc: "越深越热，水掉得飞快，能喝的水源却很少。",
    baseTemp: 38,
    tempPerLayer: 5,
    gloom: 1,
    gem: "opal",
    springs: [1, 1],
    springUses: 1,
    hazards: ["vent", "vent", "rockfall"],
    beasts: ["bats", "crawler"],
    sites: ["pack", "voice"],
  },
};

export const CAVE_IDS = Object.keys(CAVES) as CaveId[];

export const layerTemp = (cave: CaveId, layer: number): number =>
  CAVES[cave].baseTemp + CAVES[cave].tempPerLayer * (layer - 1);
