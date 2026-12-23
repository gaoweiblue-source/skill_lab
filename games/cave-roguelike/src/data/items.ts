export const ITEM_IDS = [
  "tent",
  "bedroll",
  "lamp",
  "oil",
  "tinder",
  "wood",
  "ration",
  "jerky",
  "water",
  "emptyBag",
  "herb",
  "tea",
  "cloak",
  "mantle",
  "crystal",
  "coin",
  "fossil",
  "pearl",
  "opal",
  "relic",
] as const;

export type ItemId = (typeof ITEM_IDS)[number];

export interface ItemDef {
  name: string;
  weight: number;
  /** 每一叠占的格子数。 */
  slots: number;
  stack: number;
  /** 出发时最多能带几件；0 表示只能在洞里得到。 */
  packMax: number;
  desc: string;
  /** 带出洞口时的分数。 */
  score?: number;
  durability?: number;
}

export const ITEMS: Record<ItemId, ItemDef> = {
  tent: { name: "帐篷", weight: 4, slots: 2, stack: 1, packMax: 1, durability: 3, desc: "力量+25 精神+20，限 3 次" },
  bedroll: { name: "睡袋", weight: 1.5, slots: 1, stack: 1, packMax: 1, durability: 3, desc: "轻便，力量+12 精神+10，限 3 次" },
  lamp: { name: "油灯", weight: 1, slots: 1, stack: 1, packMax: 1, desc: "照亮 4 格，没光精神掉 3 倍" },
  oil: { name: "灯油", weight: 0.5, slots: 1, stack: 3, packMax: 9, desc: "每瓶照明 150 步，自动添加" },
  tinder: { name: "火绒盒", weight: 0.5, slots: 1, stack: 1, packMax: 1, durability: 5, desc: "生火必需，可用 5 次" },
  wood: { name: "柴捆", weight: 1.5, slots: 1, stack: 1, packMax: 6, desc: "生火：力量+10 精神+20" },
  ration: { name: "口粮", weight: 0.6, slots: 1, stack: 3, packMax: 12, desc: "食物 +30" },
  jerky: { name: "肉干", weight: 0.4, slots: 1, stack: 3, packMax: 6, desc: "轻，食物 +35，太咸，水 -25" },
  water: { name: "水袋", weight: 1, slots: 1, stack: 2, packMax: 10, desc: "水 +35，空袋可在水源灌满" },
  emptyBag: { name: "空水袋", weight: 0.2, slots: 1, stack: 2, packMax: 0, desc: "在水源处灌满" },
  herb: { name: "草药", weight: 0.4, slots: 1, stack: 3, packMax: 6, desc: "力量 +20" },
  tea: { name: "苦茶", weight: 0.3, slots: 1, stack: 2, packMax: 4, desc: "精神 +20，越喝越渴，水 -12" },
  cloak: { name: "斗篷", weight: 2, slots: 1, stack: 1, packMax: 1, desc: "体感 +6°C，热的地方别带" },
  mantle: { name: "隔热披风", weight: 3, slots: 1, stack: 1, packMax: 1, desc: "体感 -3°C，冷的地方别带" },
  crystal: { name: "晶石", weight: 0.5, slots: 1, stack: 3, packMax: 0, score: 10, desc: "带出洞口得 10 分" },
  coin: { name: "古币", weight: 0.1, slots: 1, stack: 10, packMax: 0, score: 5, desc: "带出洞口每枚得 5 分" },
  fossil: { name: "化石", weight: 1.5, slots: 1, stack: 1, packMax: 0, score: 30, desc: "溶洞特产，沉，带出洞口得 30 分" },
  pearl: { name: "冰珠", weight: 0.6, slots: 1, stack: 2, packMax: 0, score: 25, desc: "冰窟特产，带出洞口得 25 分" },
  opal: { name: "火欧泊", weight: 1, slots: 1, stack: 2, packMax: 0, score: 30, desc: "热泉特产，带出洞口得 30 分" },
  relic: { name: "遗物", weight: 3, slots: 1, stack: 1, packMax: 0, score: 60, desc: "此行的目标，带出洞口得 60 分" },
};

/** 能换分的战利品。 */
export const LOOT_IDS = ITEM_IDS.filter((id) => ["crystal", "coin", "fossil", "pearl", "opal", "relic"].includes(id));

export type Bag = Record<ItemId, number>;

export const emptyBag = (): Bag => Object.fromEntries(ITEM_IDS.map((id) => [id, 0])) as Bag;

export const makeBag = (items: Partial<Bag>): Bag => ({ ...emptyBag(), ...items });

export const STANDARD_PACK: Bag = makeBag({
  tent: 1,
  lamp: 1,
  oil: 3,
  tinder: 1,
  wood: 2,
  ration: 4,
  water: 4,
  herb: 1,
});
