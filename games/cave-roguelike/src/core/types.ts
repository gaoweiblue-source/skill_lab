import type { CaveId } from "../data/caves";
import type { BeastKind, HazardKind } from "../data/dangers";
import type { Bag, ItemId } from "../data/items";
import type { SiteKind, SiteOptionId } from "../data/sites";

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

/** 一片连着的危险地形。 */
export interface Hazard {
  kind: HazardKind;
  cells: number[];
  /** 已触发过，不再有危险。喷口不会失效。 */
  spent: boolean;
  /** 喷口各自错开的节拍。 */
  offset: number;
}

export interface Beast {
  kind: BeastKind;
  pos: number;
  home: number;
  /** calm 睡着或乱飞；alert 正在追；scared 逃回窝，不伤人。 */
  mood: "calm" | "alert" | "scared";
  timer: number;
  spotted: boolean;
}

/** 可以停下来做选择的地点。 */
export interface Site {
  kind: SiteKind;
  pos: number;
  done: SiteOptionId[];
  loot: { item: ItemId; count: number }[];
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
  hazards: Hazard[];
  beasts: Beast[];
  sites: Site[];
}

export interface GameState {
  id: string;
  seed: number;
  cave: CaveId;
  status: "exploring" | "dead" | "escaped";
  causes: Stat[];
  /** 野兽和幻觉用的随机数状态。地图只由种子决定，不受行动影响。 */
  rng: number;
  layer: number;
  floors: Floor[];
  pos: number;
  stats: Stats;
  bag: Bag;
  tentUses: number;
  bedrollUses: number;
  tinderUses: number;
  lampOn: boolean;
  lampFuel: number;
  /** 低精神时看见的假晶石，只在本层有效。 */
  phantoms: number[];
  /** 经过的回合，含原地行动。 */
  turns: number;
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
  /** 泼一把灯油让火猛地窜起来，吓退野兽。 */
  | { type: "flare" }
  | { type: "choose"; option: SiteOptionId }
  | { type: "camp"; tent: boolean; fire: boolean; bedroll?: boolean };

export type Reject =
  | "over"
  | "wall"
  | "nothing"
  | "tooHeavy"
  | "noItem"
  | "notUsable"
  | "noLamp"
  | "lampOff"
  | "noOil"
  | "noTent"
  | "noBedroll"
  | "noFire"
  | "badSpot"
  | "statFull"
  | "noBeast"
  | "beastNear"
  | "choose"
  | "tooWeak";

export type GameEvent =
  | { type: "rejected"; reason: Reject }
  | { type: "moved" }
  | { type: "found"; what: ItemId | SiteKind | "spring" | "down" }
  | { type: "picked"; item: ItemId; count: number }
  | { type: "used"; item: ItemId; stat: Stat; gain: number }
  | { type: "dropped"; item: ItemId }
  | { type: "filled"; count: number }
  | { type: "drank"; gain: number }
  | { type: "layer"; layer: number }
  | { type: "lamp"; on: boolean }
  | { type: "oilAdded"; left: number }
  | { type: "oilOut" }
  | { type: "camped"; tent: boolean; fire: boolean; bedroll: boolean }
  | { type: "wornOut"; item: ItemId }
  | { type: "low"; stat: Stat }
  | { type: "hazardSeen"; kind: HazardKind }
  | { type: "spotted"; kind: BeastKind }
  | { type: "roused" }
  | { type: "shaken" }
  | { type: "flared"; count: number }
  | { type: "hurt"; by: HazardKind | BeastKind; damage: Partial<Stats> }
  | { type: "iceHeld" }
  | { type: "chose"; option: SiteOptionId; gained: { item: ItemId; count: number }[] }
  | { type: "phantom"; kind: "steps" | "light" }
  | { type: "phantomGone" }
  | { type: "died"; causes: Stat[] }
  | { type: "escaped" };

export interface StepResult {
  state: GameState;
  events: GameEvent[];
}
