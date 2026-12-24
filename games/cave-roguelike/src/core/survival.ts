import { BALANCE as B } from "../data/balance";
import { BASE, type Rules } from "./rules";
import type { Stats } from "./types";

export interface StepContext {
  /** 体感温度，已含装备和篝火修正。 */
  temp: number;
  load: number;
  /** 上次扎营后走过的步数。 */
  sinceRest: number;
  lit: boolean;
  layer: number;
  /** 洞窟的精神消耗倍率。 */
  gloom: number;
  /** 吃喝要供几个人，不写就是一个。 */
  share?: number;
  /** 不写就是肉鸽模式的常数。 */
  rules?: Rules;
}

const clamp = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n));

export function coefficients(ctx: StepContext) {
  const { rules = BASE } = ctx;
  return {
    cold: clamp((B.coldBelow - ctx.temp) / 10, 0, B.extremeMax) * rules.weather,
    heat: clamp((ctx.temp - B.hotAbove) / 10, 0, B.extremeMax) * rules.weather,
    fatigue: 1 + Math.min(Math.max(0, ctx.sinceRest - rules.grace) / rules.fatigueSteps, 1) * rules.fatigue,
    burden: 1 + Math.max(0, ctx.load / B.maxWeight - rules.freeLoadRatio) * B.loadSlope,
  };
}

export function stepCost(ctx: StepContext): Stats {
  const { cold, heat, fatigue, burden } = coefficients(ctx);
  const { coldEffect: c, heatEffect: h, perStep } = B;
  const { rules = BASE, share = 1 } = ctx;
  return {
    food: perStep.food * share * (1 + c.food * cold),
    water: perStep.water * share * (1 + h.water * heat),
    strength: perStep.strength * fatigue * burden * (1 + c.strength * cold + h.strength * heat),
    spirit:
      perStep.spirit *
      ctx.gloom *
      (ctx.lit ? 1 : rules.darkSpirit) *
      (1 + c.spirit * cold + h.spirit * heat) *
      (1 + B.spiritPerLayer * (ctx.layer - 1)) *
      rules.calm,
  };
}

export function idleCost(ctx: StepContext): Stats {
  const cost = stepCost(ctx);
  return { food: cost.food * B.idleRatio, water: cost.water * B.idleRatio, strength: 0, spirit: 0 };
}
