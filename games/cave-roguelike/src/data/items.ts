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

export type RogueItemId = (typeof ITEM_IDS)[number];

/** 只在故事模式里出现的东西。肉鸽模式的备包、掉落、图鉴和解锁都只看 ITEM_IDS。 */
export const STORY_ITEM_IDS = [
  "rope",
  "iron",
  "hide",
  "glowcap",
  "moss",
  "wax",
  "grapple",
  "strap",
  "rig",
  "lens",
  "glowBag",
  "minerLamp",
  "everLamp",
  "waxBrick",
  "salve",
  "soup",
  "stew",
  "notebook",
  "rubbing",
  "sulfur",
  "pick",
  "warmTent",
  "charm",
  "offering",
  "smoke",
  "blast",
  "incense",
  "coldWater",
  "clearTea",
  "pageOne",
  "pageTwo",
  "toolbox",
  "luda",
  "brokenLamp",
  "hat",
  "lampHelm",
  "linen",
  "iceShirt",
  "furCoat",
  "jadeCoat",
  "wraps",
  "greaves",
  "staff",
  "ironStaff",
  "warmer",
  "boots",
  "cramponBoots",
  "frame",
  "cenLamp",
  "shade",
  "undying",
  "pageThree",
  "letter",
  "cen",
  "tag",
] as const;

export const ALL_ITEM_IDS = [...ITEM_IDS, ...STORY_ITEM_IDS] as const;
export type ItemId = (typeof ALL_ITEM_IDS)[number];

export interface ItemDef {
  name: string;
  weight: number;
  /** 每一叠占的格子数；故事的目标物不占格，背包满了也拿得走。 */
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

  rope: { name: "麻绳", weight: 0.5, slots: 1, stack: 3, packMax: 0, desc: "素材。旧，但还结实" },
  iron: { name: "铁片", weight: 0.6, slots: 1, stack: 3, packMax: 0, desc: "素材。边缘还很锋利" },
  hide: { name: "兽皮", weight: 1, slots: 1, stack: 2, packMax: 0, desc: "素材。穴居兽蜕下来的" },
  glowcap: { name: "荧光菇", weight: 0.2, slots: 1, stack: 4, packMax: 0, desc: "素材。摘下来还会亮很久" },
  moss: { name: "干苔", weight: 0.2, slots: 1, stack: 4, packMax: 0, desc: "素材。一点就着" },
  wax: { name: "地蜡", weight: 0.3, slots: 1, stack: 4, packMax: 0, desc: "素材。岩缝里渗出来的，能封能粘" },
  grapple: { name: "钩绳", weight: 1.1, slots: 1, stack: 1, packMax: 0, desc: "能过断崖" },
  strap: { name: "皮背带", weight: 1, slots: 1, stack: 1, packMax: 0, desc: "开始吃力的负重 +2.5 kg" },
  rig: { name: "攀岩索具", weight: 1.8, slots: 1, stack: 1, packMax: 0, desc: "能过断崖，吃力负重 +2.5 kg，落石伤害减半" },
  lens: { name: "聚光镜", weight: 0.8, slots: 1, stack: 1, packMax: 0, desc: "零件。装到灯上才有用" },
  glowBag: { name: "荧光袋", weight: 0.4, slots: 1, stack: 1, packMax: 0, desc: "没油也看得见 3 格，摸黑没那么慌" },
  minerLamp: { name: "矿灯", weight: 1.6, slots: 1, stack: 1, packMax: 0, desc: "一盏灯，能照 5 格" },
  everLamp: { name: "长明灯", weight: 1.8, slots: 1, stack: 1, packMax: 0, desc: "照 5 格，灯油多用一倍，没油也有微光" },
  waxBrick: { name: "苔蜡块", weight: 0.5, slots: 1, stack: 2, packMax: 0, desc: "当柴烧，力量+5 精神+12" },
  salve: { name: "药膏", weight: 0.6, slots: 1, stack: 2, packMax: 0, desc: "力量 +28" },
  soup: { name: "热菌汤", weight: 0.8, slots: 1, stack: 2, packMax: 0, desc: "食物 +30，精神 +10" },
  stew: { name: "矿工炖锅", weight: 1, slots: 1, stack: 2, packMax: 0, desc: "食物 +35，力量 +15，精神 +10" },
  notebook: { name: "老岑的手记", weight: 0, slots: 0, stack: 1, packMax: 0, desc: "这一趟的目标，带回火塘。不占地方" },
  rubbing: { name: "石碑拓片", weight: 0, slots: 0, stack: 1, packMax: 0, desc: "这一趟的目标，带回火塘。不占地方" },
  sulfur: { name: "硫磺", weight: 0.4, slots: 1, stack: 4, packMax: 0, desc: "素材。黄澄澄的，呛鼻子" },
  pick: { name: "骨镐", weight: 1.8, slots: 1, stack: 1, packMax: 0, desc: "能凿开冰门和封住的侧室，每次力量 -6" },
  warmTent: { name: "双层帐", weight: 4.5, slots: 2, stack: 1, packMax: 0, desc: "力量+30 精神+26，每趟 3 次，不会用坏" },
  charm: { name: "护身符", weight: 0.5, slots: 1, stack: 1, packMax: 0, desc: "精神低于 15 才会看见幻觉，原本是 25" },
  offering: { name: "祭钱串", weight: 0.4, slots: 1, stack: 1, packMax: 0, desc: "翻找遇难者的背包时，精神不再下降" },
  smoke: { name: "熏包", weight: 0.5, slots: 1, stack: 2, packMax: 0, desc: "吓退 5 格内的野兽，不耗灯油" },
  blast: { name: "爆破筒", weight: 1, slots: 1, stack: 2, packMax: 0, desc: "能炸开碎石堆，用一次少一根" },
  incense: { name: "安魂香", weight: 0.8, slots: 1, stack: 2, packMax: 0, desc: "这一层的野兽会睡到你离开" },
  coldWater: { name: "冰镇水袋", weight: 1.2, slots: 1, stack: 2, packMax: 0, desc: "水 +35，精神 +15，喝完留下空袋" },
  clearTea: { name: "清心茶", weight: 0.6, slots: 1, stack: 2, packMax: 0, desc: "精神 +35，不会口渴" },
  pageOne: { name: "《分火》残页一", weight: 0, slots: 0, stack: 1, packMax: 0, desc: "带回火塘得 1 点属性。不占地方" },
  pageTwo: { name: "《分火》残页二", weight: 0, slots: 0, stack: 1, packMax: 0, desc: "带回火塘得 1 点属性。不占地方" },
  toolbox: { name: "鲁大的工具箱", weight: 0, slots: 0, stack: 1, packMax: 0, desc: "带回火塘得 1 点属性。不占地方" },
  luda: { name: "鲁大", weight: 0, slots: 0, stack: 1, packMax: 0, desc: "跟在你后面。带他活着回火塘" },
  brokenLamp: { name: "摔裂的灯", weight: 0, slots: 0, stack: 1, packMax: 0, desc: "这一趟的目标，带回火塘。不占地方" },
  hat: { name: "皮帽", weight: 0.6, slots: 1, stack: 1, packMax: 0, desc: "戴上后落石和蝙蝠伤害减半" },
  lampHelm: { name: "灯盔", weight: 1.2, slots: 1, stack: 1, packMax: 0, desc: "落石和蝙蝠伤害减半；灯能挂在头上，照得近 1 格" },
  linen: { name: "麻衣", weight: 0.8, slots: 1, stack: 1, packMax: 0, desc: "热处体感 -2°C" },
  iceShirt: { name: "冰纱衫", weight: 1, slots: 1, stack: 1, packMax: 0, desc: "热处体感 -4°C" },
  furCoat: { name: "皮袄", weight: 1.2, slots: 1, stack: 1, packMax: 0, desc: "冷处体感 +2°C" },
  jadeCoat: { name: "暖玉袄", weight: 1.5, slots: 1, stack: 1, packMax: 0, desc: "冷处体感 +4°C" },
  wraps: { name: "绑腿", weight: 0.5, slots: 1, stack: 1, packMax: 0, desc: "穴居兽和喷口伤害减半" },
  greaves: { name: "护腿", weight: 1.2, slots: 1, stack: 1, packMax: 0, desc: "穴居兽和喷口伤害减半；穴居兽要靠到 1 格内才惊醒" },
  staff: { name: "手杖", weight: 0.9, slots: 1, stack: 1, packMax: 0, desc: "拿在手里，久不扎营多费的力气少三成" },
  ironStaff: { name: "铁头杖", weight: 1.2, slots: 1, stack: 1, packMax: 0, desc: "拿在手里，久不扎营多费的力气少一半" },
  warmer: { name: "手炉", weight: 0.8, slots: 1, stack: 1, packMax: 0, desc: "拿在手里，冷处体感 +3°C" },
  boots: { name: "皮靴", weight: 0.8, slots: 1, stack: 1, packMax: 0, desc: "穿上后，扎营后多走 40 步才开始累" },
  cramponBoots: { name: "冰爪靴", weight: 1.2, slots: 1, stack: 1, packMax: 0, desc: "扎营后多走 40 步才开始累；薄冰能承 16 kg" },
  frame: { name: "背架", weight: 1.5, slots: 1, stack: 1, packMax: 0, desc: "背上后能带 16 格、22 kg，开始吃力的负重 +2.5 kg" },
  cenLamp: { name: "老岑的灯", weight: 1, slots: 1, stack: 1, packMax: 0, desc: "裂口箍上了，还漏风，点不住。得给它配个罩子" },
  shade: { name: "冰火罩", weight: 1.2, slots: 1, stack: 1, packMax: 0, desc: "零件。一半凉一半烫，套在灯上才有用" },
  undying: { name: "不灭灯", weight: 2, slots: 1, stack: 1, packMax: 0, desc: "风吹不灭。照 5 格，灯油能烧四倍久，没油也有微光" },
  pageThree: { name: "《分火》残页三", weight: 0, slots: 0, stack: 1, packMax: 0, desc: "这一趟的目标，带回火塘。不占地方" },
  cen: { name: "老岑", weight: 0, slots: 0, stack: 1, packMax: 0, desc: "扶着你走：更费力气，吃喝掉得快一倍。带他活着回火塘" },
  tag: { name: "旧灯牌", weight: 0, slots: 0, stack: 1, packMax: 0, desc: "带回火塘得 1 点属性。不占地方" },
  letter: { name: "没写完的信", weight: 0, slots: 0, stack: 1, packMax: 0, desc: "带回火塘得 1 点属性。不占地方" },
};

/** 故事里说法不一样的：换分的战利品是素材；灯和衣物要拿在手上、穿在身上才起作用。 */
export const STORY_DESC: Partial<Record<ItemId, string>> = {
  lamp: "拿在手里照亮 4 格，没光精神掉 3 倍",
  cloak: "穿上体感 +6°C，热的地方别穿",
  mantle: "穿上体感 -3°C，冷的地方别穿",
  grapple: "能过断崖，放背包里也能用",
  pick: "能凿开冰门和侧室，每次力量 -6；放背包里也能用",
  strap: "背上以后，开始吃力的负重 +2.5 kg",
  rig: "能过断崖；背上以后吃力负重 +2.5 kg，落石伤害减半",
  minerLamp: "拿在手里能照 5 格",
  everLamp: "拿在手里照 5 格，灯油多用一倍，没油也有微光",
  undying: "风吹不灭，拿在手里照 5 格，灯油能烧四倍久",
  crystal: "素材。透亮，磨平了能聚光",
  coin: "素材。前人留下的，磨得发亮",
  fossil: "素材。很沉，比铁还硬",
  pearl: "素材。凉得扎手，化得很慢",
  opal: "素材。握着发烫，揣在怀里很暖",
};

/** 能换分的战利品。 */
export const LOOT_IDS: readonly ItemId[] = ITEM_IDS.filter((id) => ["crystal", "coin", "fossil", "pearl", "opal", "relic"].includes(id));

export type Bag = Record<ItemId, number>;

export const emptyBag = (): Bag => Object.fromEntries(ALL_ITEM_IDS.map((id) => [id, 0])) as Bag;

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
