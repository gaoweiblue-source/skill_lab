import type { CaveId } from "./caves";
import type { ItemId } from "./items";

export type Unlock = { at: number; item: ItemId; cave?: undefined } | { at: number; cave: CaveId; item?: undefined };

/** 累计余火达到 at 就解锁。这里没列出的物品和洞窟一开始就能用。 */
export const UNLOCKS: readonly Unlock[] = [
  { at: 2, item: "tea" },
  { at: 4, cave: "ice" },
  { at: 7, item: "jerky" },
  { at: 10, cave: "hot" },
  { at: 13, item: "mantle" },
  { at: 16, item: "bedroll" },
];

/** 只到第 1 层时至少走这么多步才算数，免得进出洞口就能刷。 */
export const MIN_STEPS = 30;
