import { BALANCE as B } from "../data/balance";
import type { Bag, ItemId } from "../data/items";
import { GEAR, type Attrs } from "../data/story-rules";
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

/** 故事模式：属性先生效，再看背包里带了什么。同类装备只算最好的一件。 */
export function rulesFor(attrs: Attrs, bag: Bag): Rules {
  const has = (...ids: ItemId[]) => ids.some((id) => bag[id] > 0);
  const strap = has("strap", "rig") ? GEAR.strapLoad : 0;
  const glow = has("glowBag", "everLamp");
  return {
    freeLoadRatio: B.freeLoadRatio + (attrs.leg * GEAR.legLoad + strap) / B.maxWeight,
    fatigueSteps: B.fatigueSteps + attrs.leg * GEAR.legFatigue,
    weather: 1 - attrs.body * GEAR.bodyWeather,
    calm: 1 - attrs.nerve * GEAR.nerveCalm,
    rest: 1 + attrs.craft * GEAR.craftRest,
    sightLit: has("minerLamp", "everLamp") ? GEAR.minerSight : B.sightLit,
    sightDark: glow ? GEAR.glowSight : B.sightDark,
    darkSpirit: glow ? GEAR.glowDark : B.darkSpirit,
    oilSteps: B.oilSteps * (has("everLamp") ? GEAR.everOil : 1),
    rockfall: has("rig") ? GEAR.rigRockfall : 1,
    phantomBelow: has("charm") ? GEAR.charmPhantom : B.warnBelow,
    searchFear: !has("offering"),
    oneCoat: true,
  };
}

export const rulesOf = (s: GameState): Rules => (s.story ? rulesFor(s.story.attrs, s.bag) : BASE);

const LAMPS: readonly ItemId[] = ["lamp", "minerLamp", "everLamp"];
export const hasLamp = (bag: Bag): boolean => LAMPS.some((id) => bag[id] > 0);

/** 背到多重以内不额外费力，单位千克。 */
export const easyWeight = (s: GameState): number => Math.round(rulesOf(s).freeLoadRatio * B.maxWeight * 10) / 10;
