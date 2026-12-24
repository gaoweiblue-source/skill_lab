import type { CaveId } from "../data/caves";
import type { BeastKind, HazardKind } from "../data/dangers";
import type { Slot, Worn } from "../data/equipment";
import type { Bag, ItemId } from "../data/items";
import type { RecipeId } from "../data/recipes";
import type { SiteKind, SiteOptionId } from "../data/sites";
import type { ChapterId, SpotId, EndingId } from "../data/story";
import type { Attrs } from "../data/story-rules";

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

/** 故事里的地点：字条、关卡、目标、遗落包。内容在 data/story.ts。 */
export interface Spot {
  id: SpotId;
  pos: number;
}

/** 上次倒下时掉的东西。 */
export interface Lost {
  chapter: ChapterId;
  layer: number;
  pos: number;
  items: Partial<Bag>;
}

/** 故事模式这一趟的情况；肉鸽模式没有这一项。 */
export interface Trip {
  chapter: ChapterId;
  attrs: Attrs;
  /** 从火塘仓库带出来的东西。结算时才从仓库扣，这一趟的存档坏了也不会少东西。 */
  taken: Partial<Bag>;
  recipes: RecipeId[];
  /** 读过的字条和已经通过的关卡。 */
  done: SpotId[];
  /** 出发前各层已画的地图。 */
  maps: string[];
  lost: Lost | null;
  /** 身上穿的、手里拿的。都还算在 bag 里。 */
  worn: Worn;
  /** 这一趟在火心前选了什么；还没选就没有这一项。 */
  ending?: EndingId;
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
  /** 只有故事模式有。 */
  spots?: Spot[];
  /** 点过安魂香，野兽都睡着了。只有故事模式有。 */
  hushed?: boolean;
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
  story?: Trip;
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
  | { type: "camp"; tent: boolean; fire: boolean; bedroll?: boolean; /** 有柴也先烧苔蜡块。 */ brick?: boolean }
  /** 以下只在故事模式里有效。 */
  | { type: "combine"; a: ItemId; b: ItemId }
  /** pick：在火心前三选一。 */
  | { type: "visit"; pick?: EndingId }
  /** item 为 null 是卸下。 */
  | { type: "equip"; slot: Slot; item: ItemId | null };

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
  | "tooWeak"
  | "noBlend"
  | "needFire"
  | "needTool"
  | "plotItem"
  | "worn";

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
  | { type: "escaped" }
  | { type: "combined"; a: ItemId; b: ItemId; item: ItemId; first: boolean }
  | { type: "spotSeen"; id: SpotId }
  | { type: "visited"; id: SpotId; learned: RecipeId | null }
  | { type: "ended"; id: EndingId }
  | { type: "recovered"; items: Partial<Bag> }
  | { type: "smoked"; count: number }
  | { type: "hushed" }
  | { type: "equipped"; slot: Slot; item: ItemId | null; old: ItemId | null };

export interface StepResult {
  state: GameState;
  events: GameEvent[];
}
