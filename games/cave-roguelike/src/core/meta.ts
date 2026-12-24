import type { CaveId } from "../data/caves";
import { CODEX, isListed, type CodexId } from "../data/codex";
import { ITEMS, type ItemId } from "../data/items";
import { MIN_STEPS, UNLOCKS, type Unlock } from "../data/unlocks";
import type { GameState } from "./types";

/** 局外进度。只决定能带什么、能去哪，不影响任何数值。 */
export interface Progress {
  embers: number;
  /** 不论余火多少都开放的洞窟，给老玩家用。 */
  granted: CaveId[];
  seen: CodexId[];
  /** 最近算过余火的一局，防止重复计算。 */
  lastRunId: string | null;
}

export interface EmberGain {
  label: string;
  count: number;
}

/** 一局结束能带回多少余火；失败的一局也有。 */
export function emberGains(run: GameState): EmberGain[] {
  const depth = run.floors.length;
  const gains: EmberGain[] = [];
  if (depth > 1 || run.steps >= MIN_STEPS) gains.push({ label: `到过第 ${depth} 层`, count: depth });
  if (run.bag.relic > 0) gains.push({ label: "拿到遗物", count: 1 });
  if (run.status === "escaped" && depth > 1) gains.push({ label: "活着走出来", count: 1 });
  return gains;
}

const isOpen = (progress: Progress, u: Unlock): boolean => progress.embers >= u.at || (!!u.cave && progress.granted.includes(u.cave));

export const lockOf = (id: ItemId | CaveId): Unlock | undefined => UNLOCKS.find((u) => u.item === id || u.cave === id);

export function isUnlocked(progress: Progress, id: ItemId | CaveId): boolean {
  const lock = lockOf(id);
  return !lock || isOpen(progress, lock);
}

export const nextUnlock = (progress: Progress): Unlock | undefined => UNLOCKS.find((u) => !isOpen(progress, u));

export const newUnlocks = (before: Progress, after: Progress): Unlock[] => UNLOCKS.filter((u) => !isOpen(before, u) && isOpen(after, u));

/** 到目前为止见过的东西。 */
export function observed(run: GameState): CodexId[] {
  const seen = new Set<CodexId>();
  for (const floor of run.floors) {
    for (const p of floor.piles) if (floor.seen[p.pos] && isListed(p.item)) seen.add(p.item);
    for (const h of floor.hazards) if (h.cells.some((c) => floor.seen[c])) seen.add(h.kind);
    for (const b of floor.beasts) if (b.spotted) seen.add(b.kind);
    for (const s of floor.sites) if (floor.seen[s.pos]) seen.add(s.kind);
  }
  for (const { id } of CODEX) if (id in run.bag && run.bag[id as ItemId] > 0) seen.add(id);
  return [...seen];
}

/** 能带进洞的物品解锁后就认得；其余要亲眼见过。 */
export const isKnown = (progress: Progress, id: CodexId): boolean =>
  progress.seen.includes(id) || (id in ITEMS && ITEMS[id as ItemId].packMax > 0 && isUnlocked(progress, id as ItemId));

