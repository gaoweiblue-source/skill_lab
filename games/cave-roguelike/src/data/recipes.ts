import type { ItemId } from "./items";

/** 名字会写进存档，发布后不能改。 */
export const RECIPE_IDS = ["grapple", "strap", "lens", "glowBag", "waxBrick", "salve", "tea", "soup", "rig", "minerLamp", "stew", "everLamp"] as const;
export type RecipeId = (typeof RECIPE_IDS)[number];

export interface Recipe {
  /** 配方名就是成品的物品名。 */
  id: RecipeId;
  a: ItemId;
  b: ItemId;
  /** 要在篝火旁，或回火塘拼。 */
  hot?: boolean;
}

/** 第一阶段的 12 个配方。成品不会比两件原料加起来更重。 */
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
};

/** 故事里各样东西的归类，决定失败时丢什么。 */
export type Kind = "supply" | "raw" | "made" | "gear" | "key";

/** 火塘不限量供应的基础物资。 */
export const SUPPLY_IDS = ["tent", "lamp", "oil", "tinder", "wood", "ration", "water", "herb"] as const satisfies readonly ItemId[];

const KINDS: Partial<Record<ItemId, Kind>> = {
  ...Object.fromEntries([...SUPPLY_IDS, "emptyBag"].map((id) => [id, "supply"])),
  ...Object.fromEntries(["tea", "jerky", "waxBrick", "salve", "soup", "stew"].map((id) => [id, "made"])),
  ...Object.fromEntries(["grapple", "strap", "rig", "lens", "glowBag", "minerLamp", "everLamp", "cloak", "mantle", "bedroll"].map((id) => [id, "gear"])),
  notebook: "key",
  rubbing: "key",
};
export const kindOf = (id: ItemId): Kind => KINDS[id] ?? "raw";
