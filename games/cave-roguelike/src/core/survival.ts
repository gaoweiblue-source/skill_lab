import { BALANCE as B } from "../data/balance";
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
}

const clamp = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n));

export function coefficients(ctx: StepContext) {
  return {
    cold: clamp((B.coldBelow - ctx.temp) / 10, 0, B.extremeMax),
    heat: clamp((ctx.temp - B.hotAbove) / 10, 0, B.extremeMax),
    fatigue: 1 + Math.min(ctx.sinceRest / B.fatigueSteps, 1),
    burden: 1 + Math.max(0, ctx.load / B.maxWeight - B.freeLoadRatio) * B.loadSlope,
  };
}

export function stepCost(ctx: StepContext): Stats {
  const { cold, heat, fatigue, burden } = coefficients(ctx);
  const { coldEffect: c, heatEffect: h, perStep } = B;
  return {
    food: perStep.food * (1 + c.food * cold),
    water: perStep.water * (1 + h.water * heat),
    strength: perStep.strength * fatigue * burden * (1 + c.strength * cold + h.strength * heat),
    spirit:
      perStep.spirit *
      ctx.gloom *
      (ctx.lit ? 1 : B.darkSpirit) *
      (1 + c.spirit * cold + h.spirit * heat) *
      (1 + B.spiritPerLayer * (ctx.layer - 1)),
  };
}

export function idleCost(ctx: StepContext): Stats {
  const cost = stepCost(ctx);
  return { food: cost.food * B.idleRatio, water: cost.water * B.idleRatio, strength: 0, spirit: 0 };
}
