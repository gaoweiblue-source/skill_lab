import type { ItemId } from "./items";

/** 名字会写进存档，发布后不能改。 */
export const RECIPE_IDS = ["grapple", "strap", "lens", "glowBag", "waxBrick", "salve", "tea", "soup", "rig", "minerLamp", "stew", "everLamp", "cloak", "pick", "warmTent", "charm", "offering", "smoke", "coldWater", "mantle", "blast", "incense", "clearTea", "hat", "lampHelm", "linen", "iceShirt", "furCoat", "jadeCoat", "wraps", "greaves", "staff", "ironStaff", "warmer", "boots", "cramponBoots", "frame", "shade", "undying"] as const;
export type RecipeId = (typeof RECIPE_IDS)[number];

export interface Recipe {
  /** 配方名就是成品的物品名。 */
  id: RecipeId;
  a: ItemId;
  b: ItemId;
  /** 要在篝火旁，或回火塘拼。 */
  hot?: boolean;
  /** 拼之前要说清楚的事。 */
  note?: string;
}

/** 成品不会比两件原料加起来更重。 */
export const RECIPES: readonly Recipe[] = [
  { id: "grapple", a: "rope", b: "iron" },
  { id: "strap", a: "hide", b: "rope" },
  { id: "lens", a: "crystal", b: "iron" },
  { id: "glowBag", a: "glowcap", b: "emptyBag" },
  { id: "waxBrick", a: "moss", b: "wax" },
  { id: "salve", a: "herb", b: "wax" },
  { id: "tea", a: "herb", b: "glowcap" },
  { id: "soup", a: "ration", b: "glowcap", hot: true },
  { id: "rig", a: "grapple", b: "strap" },
  { id: "minerLamp", a: "lamp", b: "lens" },
  { id: "stew", a: "soup", b: "herb", hot: true },
  { id: "everLamp", a: "minerLamp", b: "glowBag" },
  { id: "cloak", a: "hide", b: "hide" },
  { id: "pick", a: "fossil", b: "iron" },
  { id: "warmTent", a: "tent", b: "hide" },
  { id: "charm", a: "coin", b: "crystal" },
  { id: "offering", a: "coin", b: "rope" },
  { id: "smoke", a: "sulfur", b: "moss" },
  { id: "coldWater", a: "water", b: "pearl" },
  { id: "mantle", a: "cloak", b: "fossil", note: "改成披风以后，就不能再当斗篷御寒了。" },
  { id: "blast", a: "smoke", b: "iron" },
  { id: "incense", a: "smoke", b: "offering" },
  { id: "clearTea", a: "tea", b: "pearl" },
  { id: "hat", a: "hide", b: "wax" },
  { id: "lampHelm", a: "hat", b: "iron" },
  { id: "linen", a: "rope", b: "rope" },
  { id: "iceShirt", a: "linen", b: "pearl" },
  { id: "furCoat", a: "hide", b: "moss" },
  { id: "jadeCoat", a: "furCoat", b: "opal" },
  { id: "wraps", a: "rope", b: "moss" },
  { id: "greaves", a: "wraps", b: "hide" },
  { id: "staff", a: "fossil", b: "rope" },
  { id: "ironStaff", a: "staff", b: "iron" },
  { id: "warmer", a: "iron", b: "wax" },
  { id: "boots", a: "hide", b: "iron" },
  { id: "cramponBoots", a: "boots", b: "iron" },
  { id: "frame", a: "strap", b: "iron" },
  { id: "shade", a: "pearl", b: "opal" },
  { id: "undying", a: "cenLamp", b: "shade" },
];

/** 线索里怎么形容另一半原料，不直接说名字。 */
export const TRAITS: Partial<Record<ItemId, string>> = {
  rope: "细长结实",
  iron: "又硬又利",
  hide: "又软又韧",
  crystal: "透亮",
  glowcap: "自己会发光",
  emptyBag: "空着能装",
  moss: "一点就着",
  wax: "能封能粘",
  herb: "带药味",
  ration: "能填肚子",
  grapple: "能钩住岩石",
  strap: "能背在身上",
  lamp: "会烧油",
  lens: "能聚光",
  soup: "热腾腾",
  minerLamp: "照得很远",
  glowBag: "不用油也亮",
  fossil: "比铁还硬",
  coin: "前人留下来",
  sulfur: "呛鼻子",
  pearl: "凉得扎手",
  opal: "握着发烫",
  tent: "能遮风",
  water: "能解渴",
  cloak: "能披在身上",
  smoke: "一点就冒烟",
  offering: "能告慰亡者",
  tea: "又苦又提神",
  hat: "戴在头上",
  linen: "轻薄的衣裳",
  furCoat: "厚实的衣裳",
  wraps: "缠在腿上",
  staff: "能拄着走",
  boots: "穿在脚上",
  cenLamp: "裂过口",
  shade: "半凉半烫",
};

/** 故事里各样东西的归类，决定失败时丢什么。 */
/** friend 是跟着你走的人：倒下时自己退回去等，不会掉在包里。 */
export type Kind = "supply" | "raw" | "made" | "gear" | "key" | "friend";

/** 火塘不限量供应的基础物资。 */
export const SUPPLY_IDS = ["tent", "lamp", "oil", "tinder", "wood", "ration", "water", "herb"] as const satisfies readonly ItemId[];

const KINDS: Partial<Record<ItemId, Kind>> = {
  ...Object.fromEntries([...SUPPLY_IDS, "emptyBag"].map((id) => [id, "supply"])),
  ...Object.fromEntries(["tea", "jerky", "waxBrick", "salve", "soup", "stew", "smoke", "blast", "incense", "coldWater", "clearTea"].map((id) => [id, "made"])),
  ...Object.fromEntries(["grapple", "strap", "rig", "lens", "glowBag", "minerLamp", "everLamp", "cloak", "mantle", "bedroll", "pick", "warmTent", "charm", "offering", "hat", "lampHelm", "linen", "iceShirt", "furCoat", "jadeCoat", "wraps", "greaves", "staff", "ironStaff", "warmer", "boots", "cramponBoots", "frame", "cenLamp", "shade", "undying"].map((id) => [id, "gear"])),
  ...Object.fromEntries(["notebook", "rubbing", "pageOne", "pageTwo", "toolbox", "brokenLamp", "pageThree", "letter", "tag"].map((id) => [id, "key"])),
  luda: "friend",
  cen: "friend",
};
export const kindOf = (id: ItemId): Kind => KINDS[id] ?? "raw";
/** 剧情要用的，不进仓库，也不能丢。 */
export const isPlot = (id: ItemId): boolean => kindOf(id) === "key" || kindOf(id) === "friend";
/** 丢了就再也走不下去的：剧情物品，和只有一盏、第四章非用不可的老岑的灯。 */
export const isKept = (id: ItemId): boolean => isPlot(id) || id === "cenLamp" || id === "undying";
