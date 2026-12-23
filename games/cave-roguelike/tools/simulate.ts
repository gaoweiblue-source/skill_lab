import type { Stat } from "../src/core/types";
import type { CaveId } from "../src/data/caves";
import type { Bag } from "../src/data/items";
import { play, type BotOptions } from "./bot";

export interface Summary {
  survival: number;
  medianSteps: number;
  camps: number;
  causes: Partial<Record<Stat, number>>;
}

export function simulate(cave: CaveId, bag: Bag, games: number, opts: BotOptions = {}): Summary {
  const ends = Array.from({ length: games }, (_, i) => play(i + 1, cave, bag, opts).state);
  const causes: Summary["causes"] = {};
  for (const s of ends) for (const c of s.causes) causes[c] = (causes[c] ?? 0) + 1;
  const steps = ends.map((s) => s.steps).sort((a, b) => a - b);
  return {
    survival: ends.filter((s) => s.status === "escaped").length / games,
    medianSteps: steps[Math.floor(games / 2)],
    camps: ends.reduce((sum, s) => sum + s.camps, 0) / games,
    causes,
  };
}
