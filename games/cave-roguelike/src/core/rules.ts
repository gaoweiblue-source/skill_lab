import { BALANCE as B } from "../data/balance";
import { LAMP_IDS, type Worn } from "../data/equipment";
import type { Bag, ItemId } from "../data/items";
import { GEAR, type Attrs } from "../data/story-rules";
import { dress } from "./equip";
import type { GameState } from "./types";

/** 会因角色属性和随身装备而变的规则常数。肉鸽模式永远是 BASE。 */
export interface Rules {
  /** 负重超过上限的这个比例后开始吃力。 */
  freeLoadRatio: number;
  fatigueSteps: number;
  /** 冷热额外消耗的倍率。 */
  weather: number;
  /** 精神消耗的倍率。 */
  calm: number;
  /** 扎营恢复的倍率。 */
  rest: number;
  sightLit: number;
  sightDark: number;
  darkSpirit: number;
  oilSteps: number;
  /** 落石伤害的倍率。 */
  rockfall: number;
  /** 精神低于多少会看见幻觉。 */
  phantomBelow: number;
  /** 翻找遇难者的背包会不会心里发毛。 */
  searchFear: boolean;
  /** 几件衣服只算最合适的一件，不叠加。 */
  oneCoat: boolean;
}

export const BASE: Rules = {
  freeLoadRatio: B.freeLoadRatio,
  fatigueSteps: B.fatigueSteps,
  weather: 1,
  calm: 1,
  rest: 1,
  sightLit: B.sightLit,
  sightDark: B.sightDark,
  darkSpirit: B.darkSpirit,
  oilSteps: B.oilSteps,
  rockfall: 1,
  phantomBelow: B.warnBelow,
  searchFear: true,
  oneCoat: false,
};

const holds = (worn: Worn, ...ids: ItemId[]) => ids.some((id) => worn.left === id || worn.right === id);

/** 故事模式：属性先生效，再看身上穿了什么、手里拿了什么、包里带了什么。没说穿什么就按能穿的都穿上。 */
export function rulesFor(attrs: Attrs, bag: Bag, worn: Worn = dress(bag)): Rules {
  const has = (...ids: ItemId[]) => ids.some((id) => bag[id] > 0);
  const strap = worn.back === "strap" || worn.back === "rig" ? GEAR.strapLoad : 0;
  const glow = has("glowBag") || holds(worn, "everLamp");
  return {
    freeLoadRatio: B.freeLoadRatio + (attrs.leg * GEAR.legLoad + strap) / B.maxWeight,
    fatigueSteps: B.fatigueSteps + attrs.leg * GEAR.legFatigue,
    weather: 1 - attrs.body * GEAR.bodyWeather,
    calm: 1 - attrs.nerve * GEAR.nerveCalm,
    rest: 1 + attrs.craft * GEAR.craftRest,
    sightLit: holds(worn, "minerLamp", "everLamp") ? GEAR.minerSight : B.sightLit,
    sightDark: glow ? GEAR.glowSight : B.sightDark,
    darkSpirit: glow ? GEAR.glowDark : B.darkSpirit,
    oilSteps: B.oilSteps * (holds(worn, "everLamp") ? GEAR.everOil : 1),
    rockfall: worn.back === "rig" ? GEAR.rigRockfall : 1,
    phantomBelow: has("charm") ? GEAR.charmPhantom : B.warnBelow,
    searchFear: !has("offering"),
    oneCoat: true,
  };
}

export const rulesOf = (s: GameState): Rules => (s.story ? rulesFor(s.story.attrs, s.bag, s.story.worn) : BASE);

/** 能点的灯。故事里只有拿在手里的算。 */
export const hasLamp = (bag: Bag, worn?: Worn): boolean => (worn ? holds(worn, ...LAMP_IDS) : LAMP_IDS.some((id) => bag[id] > 0));

/** 背到多重以内不额外费力，单位千克。 */
export const easyWeight = (s: GameState): number => Math.round(rulesOf(s).freeLoadRatio * B.maxWeight * 10) / 10;
