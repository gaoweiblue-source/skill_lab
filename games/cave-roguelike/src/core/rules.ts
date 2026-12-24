import { BALANCE as B } from "../data/balance";
import { BEAST, ICE_HOLDS } from "../data/dangers";
import { EFFECTS, HANDS, LAMP_IDS, SLOTS, type GearEffect, type Harm, type Worn } from "../data/equipment";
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
  /** 各种伤害的倍率，没写的是 1。 */
  guard: Partial<Record<Harm, number>>;
  /** 久不扎营多费的力气乘几。 */
  fatigue: number;
  /** 扎营后多走几步才开始累。 */
  grace: number;
  iceHolds: number;
  /** 穴居兽靠到几格内惊醒。 */
  wakeRange: number;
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
  guard: {},
  fatigue: 1,
  grace: 0,
  iceHolds: ICE_HOLDS,
  wakeRange: BEAST.wakeRange,
  phantomBelow: B.warnBelow,
  searchFear: true,
  oneCoat: false,
};

const holds = (worn: Worn, ...ids: ItemId[]) => ids.some((id) => worn.left === id || worn.right === id || worn.hook === id);

/** 身上和手里各件的好处；同一种只取最好的一件，不叠加。 */
function effectsOf(worn: Worn) {
  const effects = SLOTS.flatMap((slot) => (worn[slot] ? [EFFECTS[worn[slot]]] : [])).filter((e): e is GearEffect => !!e);
  const guard: Partial<Record<Harm, number>> = {};
  for (const e of effects) for (const [harm, factor] of Object.entries(e.guard ?? {}) as [Harm, number][]) guard[harm] = Math.min(guard[harm] ?? 1, factor);
  return {
    guard,
    fatigue: Math.min(1, ...effects.map((e) => e.fatigue ?? 1)),
    grace: Math.max(0, ...effects.map((e) => e.grace ?? 0)),
    iceHolds: Math.max(ICE_HOLDS, ...effects.map((e) => e.iceHolds ?? 0)),
    wakeRange: Math.min(BEAST.wakeRange, ...effects.map((e) => e.wake ?? BEAST.wakeRange)),
  };
}

const lampSight = (lamp: ItemId) => (lamp === "lamp" ? B.sightLit : GEAR.minerSight);

/** 拿在手里的灯照得最远；只有挂在灯盔上的那盏时，近 1 格。 */
function sightOf(worn: Worn): number {
  const held = HANDS.flatMap((hand) => (LAMP_IDS.includes(worn[hand]!) ? [lampSight(worn[hand]!)] : []));
  if (held.length) return Math.max(...held);
  return worn.hook ? lampSight(worn.hook) - GEAR.hookSightLoss : B.sightLit;
}

/** 故事模式：属性先生效，再看身上穿了什么、手里拿了什么、包里带了什么。没说穿什么就按能穿的都穿上。 */
export function rulesFor(attrs: Attrs, bag: Bag, worn: Worn = dress(bag)): Rules {
  const has = (...ids: ItemId[]) => ids.some((id) => bag[id] > 0);
  const pack = worn.back === "strap" || worn.back === "rig" || worn.back === "frame" ? GEAR.strapLoad : 0;
  const glow = has("glowBag") || holds(worn, "everLamp", "undying");
  return {
    freeLoadRatio: B.freeLoadRatio + (attrs.leg * GEAR.legLoad + pack) / B.maxWeight,
    fatigueSteps: B.fatigueSteps + attrs.leg * GEAR.legFatigue,
    weather: 1 - attrs.body * GEAR.bodyWeather,
    calm: 1 - attrs.nerve * GEAR.nerveCalm,
    rest: 1 + attrs.craft * GEAR.craftRest,
    sightLit: sightOf(worn),
    sightDark: glow ? GEAR.glowSight : B.sightDark,
    darkSpirit: glow ? GEAR.glowDark : B.darkSpirit,
    oilSteps: B.oilSteps * (holds(worn, "undying") ? GEAR.undyingOil : holds(worn, "everLamp") ? GEAR.everOil : 1),
    ...effectsOf(worn),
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
