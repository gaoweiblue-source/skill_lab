import { BALANCE as B } from "../data/balance";
import { CAVES, LAYERS, rogueLayer, type CaveId, type LayerSpec } from "../data/caves";
import { ALL_ITEM_IDS as ITEM_IDS, type Bag } from "../data/items";
import type { Worn } from "../data/equipment";
import { bagWeight, gearWarmth } from "./bag";
import { BASE, hasLamp, type Rules } from "./rules";
import { stepCost } from "./survival";
import { USE } from "./use";
import { STATS, type Stat, type Stats } from "./types";

const LIMIT = 2000;

/** 把背包里能吃能用的全用掉，各要素一共增减多少。 */
function supplyOf(bag: Bag): Stats {
  const total: Stats = { food: 0, water: 0, strength: 0, spirit: 0 };
  for (const id of ITEM_IDS) for (const k of STATS) total[k] += bag[id] * (USE[id]?.[k] ?? 0);
  return total;
}

/** 按各层平均温度估算四要素各能撑多少步：算上随身补给，不算扎营，负重按出发时计。 */
export const estimateRange = (cave: CaveId, bag: Bag): Stats => estimateFor(Array.from({ length: LAYERS }, (_, i) => rogueLayer(cave, i + 1)), bag);

/** 斗篷和披风都带着时，这个气温下该穿哪件。 */
const suited = (bag: Bag, worn: Worn, temp: number): Worn => (bag.cloak && bag.mantle ? { ...worn, cloak: temp > B.hotAbove ? "mantle" : temp < B.coldBelow ? "cloak" : worn.cloak } : worn);

export function estimateFor(layers: readonly LayerSpec[], bag: Bag, rules: Rules = BASE, worn?: Worn): Stats {
  const load = bagWeight(bag, worn);
  const oilSteps = hasLamp(bag, worn) ? bag.oil * rules.oilSteps : 0;
  // 一头冷一头热的层算两半；斗篷和披风都带着时，按到了地方会换上合适的那件算。
  const stretches = layers.flatMap(({ cave, temp, tempTo }, i) => (tempTo === undefined ? [temp, temp] : [temp, tempTo]).map((t) => ({ cave, temp: t, layer: i + 1, worn: worn && suited(bag, worn, t) })));
  const costAt = (stat: Stat, walked: number) =>
    stretches.reduce(
      (sum, { cave, temp, layer, worn: on }) =>
        sum + stepCost({ temp: temp + gearWarmth(bag, temp, rules.oneCoat, on), load, sinceRest: walked, lit: walked < oilSteps, layer, gloom: CAVES[cave].gloom, rules })[stat],
      0,
    ) / stretches.length;
  const supply = supplyOf(bag);
  const reach = (stat: Stat) => {
    let left = B.statMax + supply[stat];
    let steps = 0;
    while (left > 0 && steps < LIMIT) left -= costAt(stat, steps++);
    return steps;
  };
  return { food: reach("food"), water: reach("water"), strength: reach("strength"), spirit: reach("spirit") };
}
