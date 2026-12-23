import type { CaveId } from "../data/caves";
import type { Bag, ItemId } from "../data/items";

export const STATS = ["food", "water", "strength", "spirit"] as const;
export type Stat = (typeof STATS)[number];
export type Stats = Record<Stat, number>;

/** # 岩壁，. 地面，~ 水源，< 上行口（第 1 层即洞口），> 下行口 */
export type Tile = "#" | "." | "~" | "<" | ">";

export interface Pile {
  pos: number;
  item: ItemId;
  count: number;
}

export interface Floor {
  /** 按行展开的 Tile 字符串。 */
  tiles: string;
  temps: number[];
  /** 0 未探索，1 已探索。 */
  seen: number[];
  up: number;
  /** 最底层没有下行口，为 null。 */
  down: number | null;
  springs: { pos: number; left: number }[];
  piles: Pile[];
  fires: number[];
}

export interface GameState {
  id: string;
  seed: number;
  cave: CaveId;
  status: "exploring" | "dead" | "escaped";
  causes: Stat[];
  /** 生成下一层用的随机数状态。 */
  rng: number;
  layer: number;
  floors: Floor[];
  pos: number;
  stats: Stats;
  bag: Bag;
  tentUses: number;
  tinderUses: number;
  lampOn: boolean;
  lampFuel: number;
  steps: number;
  sinceRest: number;
  camps: number;
}

export type Action =
  | { type: "move"; dx: number; dy: number }
  | { type: "wait" }
  | { type: "interact" }
  | { type: "use"; item: ItemId }
  | { type: "drop"; item: ItemId }
  | { type: "toggleLamp" }
  | { type: "camp"; tent: boolean; fire: boolean };

export type Reject =
  | "over"
  | "wall"
  | "nothing"
  | "tooHeavy"
  | "noItem"
  | "notUsable"
  | "noLamp"
  | "noOil"
  | "noTent"
  | "noFire"
  | "badSpot"
  | "statFull";

export type GameEvent =
  | { type: "rejected"; reason: Reject }
  | { type: "moved" }
  | { type: "found"; what: ItemId | "spring" | "down" | "up" }
  | { type: "picked"; item: ItemId; count: number }
  | { type: "used"; item: ItemId; stat: Stat; gain: number }
  | { type: "dropped"; item: ItemId }
  | { type: "filled"; count: number }
  | { type: "drank"; gain: number }
  | { type: "layer"; layer: number }
  | { type: "lamp"; on: boolean }
  | { type: "oilAdded"; left: number }
  | { type: "oilOut" }
  | { type: "camped"; tent: boolean; fire: boolean }
  | { type: "wornOut"; item: ItemId }
  | { type: "low"; stat: Stat }
  | { type: "died"; causes: Stat[] }
  | { type: "escaped" };

export interface StepResult {
  state: GameState;
  events: GameEvent[];
}
