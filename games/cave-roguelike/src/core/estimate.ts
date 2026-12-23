import { BALANCE as B } from "../data/balance";
import { CAVES, LAYERS, layerTemp, type CaveId } from "../data/caves";
import type { Bag } from "../data/items";
import { bagWeight } from "./bag";
import { stepCost } from "./survival";
import type { Stat, Stats } from "./types";

const LIMIT = 2000;

/** 按各层平均温度估算四要素各能撑多少步：算上随身补给，不算扎营，负重按出发时计。 */
export function estimateRange(cave: CaveId, bag: Bag): Stats {
  const layers = Array.from({ length: LAYERS }, (_, i) => i + 1);
  const load = bagWeight(bag);
  const warmth = bag.cloak > 0 ? B.cloakWarmth : 0;
  const oilSteps = bag.lamp > 0 ? bag.oil * B.oilSteps : 0;
  const costAt = (stat: Stat, walked: number) =>
    layers.reduce(
      (sum, layer) =>
        sum + stepCost({ temp: layerTemp(cave, layer) + warmth, load, sinceRest: walked, lit: walked < oilSteps, layer, gloom: CAVES[cave].gloom })[stat],
      0,
    ) / LAYERS;
  const reach = (stat: Stat, supply: number) => {
    let left = B.statMax + supply;
    let steps = 0;
    while (left > 0 && steps < LIMIT) left -= costAt(stat, steps++);
    return steps;
  };
  return {
    food: reach("food", bag.ration * B.use.ration),
    water: reach("water", bag.water * B.use.water),
    strength: reach("strength", bag.herb * B.use.herb),
    spirit: reach("spirit", 0),
  };
}
