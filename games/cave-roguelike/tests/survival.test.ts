import { describe, expect, it } from "vitest";
import { estimateRange } from "../src/core/estimate";
import { coefficients, idleCost, stepCost, type StepContext } from "../src/core/survival";
import { STATS, type Stats } from "../src/core/types";
import { STANDARD_PACK } from "../src/data/items";

const base: StepContext = { temp: 14, load: 0, sinceRest: 0, lit: true, layer: 1, gloom: 1 };

describe("四要素消耗", () => {
  it("与计划书的算例一致：0°C、有灯、第 1 层、16.8 kg 走 60 步", () => {
    const total: Stats = { food: 0, water: 0, strength: 0, spirit: 0 };
    for (let walked = 0; walked < 60; walked++) {
      const cost = stepCost({ temp: 0, load: 16.8, sinceRest: walked, lit: true, layer: 1, gloom: 1 });
      for (const k of STATS) total[k] += cost[k];
    }
    expect(total.food).toBeCloseTo(30.2, 1);
    expect(total.water).toBeCloseTo(18, 1);
    expect(total.strength).toBeCloseTo(33, 1);
    expect(total.spirit).toBeCloseTo(12.6, 1);
  });

  it("10°C 到 28°C 之间没有温度惩罚，极端温度封顶", () => {
    for (const temp of [10, 20, 28]) expect(coefficients({ ...base, temp })).toMatchObject({ cold: 0, heat: 0 });
    expect(coefficients({ ...base, temp: 9 }).cold).toBeCloseTo(0.1);
    expect(coefficients({ ...base, temp: 29 }).heat).toBeCloseTo(0.1);
    expect(coefficients({ ...base, temp: -80 }).cold).toBe(3);
    expect(coefficients({ ...base, temp: 120 }).heat).toBe(3);
  });

  it("疲劳和负重都有上限和免罚区间", () => {
    expect(coefficients({ ...base, load: 12 }).burden).toBe(1);
    expect(coefficients({ ...base, load: 20 }).burden).toBeCloseTo(1.5);
    expect(coefficients({ ...base, sinceRest: 120 }).fatigue).toBe(2);
    expect(coefficients({ ...base, sinceRest: 999 }).fatigue).toBe(2);
  });

  it("没有光时精神消耗变 3 倍，越深越耗精神", () => {
    expect(stepCost({ ...base, lit: false }).spirit).toBeCloseTo(stepCost(base).spirit * 3);
    expect(stepCost({ ...base, layer: 3 }).spirit).toBeCloseTo(stepCost(base).spirit * 1.3);
  });

  it("原地行动只扣一半的食物和水", () => {
    const step = stepCost(base);
    expect(idleCost(base)).toEqual({ food: step.food / 2, water: step.water / 2, strength: 0, spirit: 0 });
  });
});

it("备包估算会反映温度、补给和照明", () => {
  const mild = estimateRange("limestone", STANDARD_PACK);
  const cold = estimateRange("ice", STANDARD_PACK);
  expect(cold.food).toBeLessThan(mild.food);
  expect(estimateRange("ice", { ...STANDARD_PACK, cloak: 1 }).food).toBeGreaterThan(cold.food);
  expect(estimateRange("limestone", { ...STANDARD_PACK, ration: 5 }).food).toBeGreaterThan(mild.food);
  expect(estimateRange("limestone", { ...STANDARD_PACK, lamp: 0 }).spirit).toBeLessThan(mild.spirit / 2);
});
