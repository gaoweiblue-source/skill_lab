import { ITEMS, type ItemId } from "../data/items";
import { RECIPES, TRAITS, type Recipe, type RecipeId } from "../data/recipes";

/** 两件东西能拼成什么；不分先后。 */
export const recipeOf = (a: ItemId, b: ItemId): Recipe | undefined => RECIPES.find((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a));

export const partnerOf = (r: Recipe, item: ItemId): ItemId => (r.a === item ? r.b : r.a);

/** 一件东西还没发现的拼法，每种给一句线索。 */
export const cluesFor = (item: ItemId, known: readonly RecipeId[]): string[] =>
  RECIPES.filter((r) => (r.a === item || r.b === item) && !known.includes(r.id)).map((r) => `还差一样${TRAITS[partnerOf(r, item)]}的东西${r.hot ? "，要用火" : ""}`);

export const recipeText = (r: Recipe): string => `${ITEMS[r.a].name} + ${ITEMS[r.b].name}`;
