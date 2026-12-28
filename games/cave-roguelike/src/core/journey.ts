import { fitsSlot, HANDS, HELD, LAMP_IDS, SLOTS, type Slot, type Worn } from "../data/equipment";
import { ALL_ITEM_IDS, emptyBag, ITEMS, makeBag, STANDARD_PACK, type Bag, type ItemId } from "../data/items";
import { isPlot, kindOf, RECIPES, SUPPLY_IDS, type RecipeId } from "../data/recipes";
import { SCENE_IDS, SCENES, type SceneId } from "../data/scenes";
import { CHAPTER_IDS, CHAPTERS, endsIn, sidesOf, SPOTS, type ChapterId, type EndingId, type SpotId } from "../data/story";
import { ATTR_IDS, ATTR_MAX, NO_ATTRS, type AttrId, type Attrs } from "../data/story-rules";
import { fits, withItem, wornCount } from "./bag";
import { assign, dimmerSlot, dress, settleWorn, trimWorn, unhook } from "./equip";
import { recipeOf } from "./craft";
import { packSeen } from "./floors";
import { begin } from "./game";
import { flood } from "./grid";
import { isClear } from "./state";
import type { GameState, Lost, Reject } from "./types";

/** 故事的长期进度，不含正在走的这一趟。 */
export interface Story {
  /** 一共得到过多少属性点。 */
  points: number;
  attrs: Attrs;
  recipes: RecipeId[];
  /** 火塘仓库里的素材、成品和装备。基础物资不限量，不记在这里。 */
  stash: Partial<Bag>;
  cleared: ChapterId[];
  done: SpotId[];
  /** 每章各层画过的地图。 */
  maps: Partial<Record<ChapterId, string[]>>;
  lost: Lost | null;
  scenes: SceneId[];
  /** 对话里选过的话。 */
  choices: Partial<Record<SceneId, string>>;
  /** 看过的结局，最近的排最后。 */
  endings: EndingId[];
  trips: number;
  falls: number;
  /** 上次备包的选择。 */
  pack: Bag;
  /** pack 里穿在身上、拿在手里的那几件。 */
  worn: Worn;
  /** 最近结算的一趟，防止重复结算。 */
  lastRunId: string | null;
}

export const NEW_STORY: Story = {
  points: 0,
  attrs: NO_ATTRS,
  recipes: [],
  stash: {},
  cleared: [],
  done: [],
  maps: {},
  lost: null,
  scenes: [],
  choices: {},
  endings: [],
  trips: 0,
  falls: 0,
  pack: STANDARD_PACK,
  worn: dress(STANDARD_PACK),
  lastRunId: null,
};

const isFree = (id: ItemId): boolean => kindOf(id) === "supply";
const entries = (bag: Partial<Bag>): [ItemId, number][] => ALL_ITEM_IDS.flatMap((id) => (bag[id] ? [[id, bag[id]] as [ItemId, number]] : []));
const pickItems = (count: (id: ItemId) => number): Partial<Bag> => Object.fromEntries(ALL_ITEM_IDS.map((id) => [id, count(id)] as const).filter(([, n]) => n > 0));
const union = <T,>(a: readonly T[], b: readonly T[]): T[] => [...new Set([...a, ...b])];

export const spent = (attrs: Attrs): number => ATTR_IDS.reduce((sum, id) => sum + attrs[id], 0);
export const pointsLeft = (s: Story): number => s.points - spent(s.attrs);

/** 加一级或退一级，随时可以重来。做不到就原样返回。 */
export function allot(s: Story, id: AttrId, delta: 1 | -1): Story {
  const level = s.attrs[id] + delta;
  if (level < 0 || level > ATTR_MAX || (delta > 0 && pointsLeft(s) <= 0)) return s;
  return { ...s, attrs: { ...s.attrs, [id]: level } };
}

export const isOpen = (s: Story, id: ChapterId): boolean => {
  const before = CHAPTER_IDS[CHAPTER_IDS.indexOf(id) - 1];
  return !before || s.cleared.includes(before);
};

/** 现在该去的一章；都走完了就停在最后一章。 */
export const currentChapter = (s: Story): ChapterId => CHAPTER_IDS.find((id) => !s.cleared.includes(id)) ?? CHAPTER_IDS[CHAPTER_IDS.length - 1];

const SCENE_WHEN: Record<SceneId, (s: Story) => boolean> = {
  opening: () => true,
  "prologue-done": (s) => s.cleared.includes("prologue"),
  "echo-open": (s) => s.cleared.includes("prologue"),
  "echo-done": (s) => s.cleared.includes("echo"),
  "ice-open": (s) => s.cleared.includes("echo"),
  "ice-done": (s) => s.cleared.includes("ice"),
  // 先认识鲁大，再说箱子的事。
  "box-done": (s) => s.cleared.includes("ice") && s.done.includes("ice-box"),
  "hot-open": (s) => s.cleared.includes("ice"),
  "hot-done": (s) => s.cleared.includes("hot"),
  "page-one": (s) => s.done.includes("echo-page"),
  "page-two": (s) => s.done.includes("hot-page"),
  "rift-open": (s) => s.cleared.includes("hot"),
  "rift-done": (s) => s.cleared.includes("rift"),
  "letter-done": (s) => s.done.includes("rift-niche"),
  "heart-open": (s) => s.cleared.includes("rift"),
  "tag-done": (s) => s.done.includes("heart-tag"),
  "end-take": (s) => s.endings.includes("take"),
  "end-split": (s) => s.endings.includes("split"),
  "end-empty": (s) => s.endings.includes("empty"),
};
/** 回到火塘时该放的下一段对话。 */
export const nextScene = (s: Story): SceneId | null => SCENE_IDS.find((id) => !s.scenes.includes(id) && SCENE_WHEN[id](s)) ?? null;

/** 听完一段对话：记下选择，学会里面教的，收下里面给的。放过的不再给。 */
export function hear(s: Story, id: SceneId, picked?: string): Story {
  if (s.scenes.includes(id)) return s;
  const { teaches, gives = {}, choice } = SCENES[id];
  if (choice && !choice.options.some((o) => o.id === picked)) return s;
  return {
    ...s,
    scenes: [...s.scenes, id],
    recipes: teaches ? union(s.recipes, [teaches]) : s.recipes,
    stash: pickItems((item) => (s.stash[item] ?? 0) + (gives[item] ?? 0)),
    choices: picked ? { ...s.choices, [id]: picked } : s.choices,
  };
}

/** 出发时每样最多能带几件。 */
export const supplyOf = (s: Story, id: ItemId): number => ((SUPPLY_IDS as readonly ItemId[]).includes(id) ? ITEMS[id].packMax : (s.stash[id] ?? 0));

export const canTake = (s: Story, bag: Bag, worn: Worn = dress(bag)): boolean => fits(bag, worn) && ALL_ITEM_IDS.every((id) => Number.isInteger(bag[id]) && bag[id] >= 0 && bag[id] <= supplyOf(s, id));

const withinSupply = (s: Story, bag: Bag): Bag => makeBag(pickItems((id) => Math.min(bag[id], supplyOf(s, id))));

/** 仓库变了以后，上次的选择里拿不出来的部分去掉。 */
export function trimPack(s: Story, bag: Bag, worn: Worn = s.worn): Bag {
  const next = withinSupply(s, bag);
  return canTake(s, next, trimWorn(worn, next)) ? next : emptyBag();
}

/** 备包时改带什么：拿走的从身上摘掉，新带上、能穿的补进空格。装不下返回 null。 */
export function repack(s: Story, pack: Bag, next: Bag): { pack: Bag; worn: Worn } | null {
  const worn = settleWorn(s.worn, pack, next);
  return canTake(s, next, worn) ? { pack: next, worn } : null;
}

/**
 * 在火塘换一格（null 是卸下）。没带着的从仓库取；换下来的放回仓库；
 * 卸下的放进背包，背包装不下才放回仓库。
 */
export function wearAtHub(s: Story, slot: Slot, item: ItemId | null): Story | Reject {
  const worn = trimWorn(s.worn, s.pack);
  let pack = s.pack;
  if (item) {
    const inPack = pack[item] > wornCount(worn, item) || (HELD.includes(slot) && HELD.some((other) => other !== slot && worn[other] === item));
    if (!inPack) {
      if (pack[item] >= supplyOf(s, item)) return "noItem";
      pack = withItem(pack, item, 1);
    }
  }
  const next = assign(pack, worn, slot, item);
  if (next === "nothing" || next === "notUsable" || next === "noItem") return next;
  const old = worn[slot];
  const dropped = old && wornCount(next, old) < wornCount(worn, old) ? old : null;
  if (dropped && (item || !fits(pack, next))) pack = withItem(pack, dropped, -1);
  return fits(pack, next) ? { ...s, pack, worn: next } : "tooHeavy";
}

const holdsLamp = (worn: Worn): boolean => HELD.some((slot) => LAMP_IDS.includes(worn[slot]!));

/**
 * 仓库里拼过、拆过以后，身上跟着换：用掉的那件换成由它变来的那件。
 * 还有多余的可用时身上不动，灯除外——拼出来的灯总是更好。
 */
function refit(s: Story, stash: Partial<Bag>, used: readonly ItemId[], made: readonly ItemId[], upgrade: boolean): Story {
  const next = { ...s, stash };
  let pack = s.pack;
  let worn = trimWorn(s.worn, s.pack);
  let changed = false;
  for (const slot of SLOTS) {
    const old = worn[slot];
    if (!old || !used.includes(old)) continue;
    const spare = supplyOf(next, old) >= wornCount(worn, old) && !(upgrade && LAMP_IDS.includes(old));
    const into = made.find((id) => fitsSlot(id, slot));
    if (spare || (!into && supplyOf(next, old) >= wornCount(worn, old))) continue;
    const loadout: Partial<Record<Slot, ItemId>> = { ...worn };
    pack = withItem(pack, old, -1);
    delete loadout[slot];
    if (into) {
      pack = withItem(pack, into, 1);
      loadout[slot] = into;
    }
    worn = loadout;
    changed = true;
  }
  worn = unhook(worn);
  // 备包里装着的原料换成拼出来的那件；拼出更好的灯，直接换到手上。
  if (upgrade) {
    for (const id of made) {
      const slot = dimmerSlot(worn, id);
      const consumed = used.some((u) => s.pack[u] > supplyOf(next, u));
      if (kindOf(id) !== "gear" || supplyOf(next, id) <= pack[id] || (!slot && !consumed)) continue;
      const grown = withItem(pack, id, 1);
      const dimmed = slot && worn[slot];
      worn = settleWorn(worn, pack, grown);
      pack = dimmed === "lamp" && grown.lamp > 0 ? withItem(grown, "lamp", -1) : grown;
      changed = true;
    }
  }
  // 手里那盏灯拆掉了，换上还有的最好的一盏。
  const lampless = SLOTS.find((slot) => LAMP_IDS.includes(s.worn[slot]!) && !worn[slot]) ?? HANDS.find((hand) => !worn[hand]);
  if (holdsLamp(trimWorn(s.worn, s.pack)) && !holdsLamp(worn) && lampless) {
    const lamp = [...LAMP_IDS].reverse().find((id) => supplyOf(next, id) > 0)!;
    if (!pack[lamp]) pack = withItem(pack, lamp, 1);
    worn = { ...worn, [lampless]: lamp };
  }
  // 拼出来的东西没地方穿、但原料是身上摘下来的，补进空格。
  if (upgrade && changed) {
    for (const id of made) {
      const slot = SLOTS.find((sl) => !worn[sl] && fitsSlot(id, sl));
      if (slot && !wornCount(worn, id) && supplyOf(next, id) > pack[id]) {
        pack = withItem(pack, id, 1);
        worn = { ...worn, [slot]: id };
      }
    }
  }
  pack = withinSupply(next, pack);
  if (!fits(pack, trimWorn(worn, pack))) [pack, worn] = [withinSupply(next, s.pack), s.worn];
  return { ...next, pack, worn: trimWorn(worn, pack) };
}

/** 火塘的拼合台：总有火，基础物资和空水袋不限量，拼好的放进仓库。 */
export function combineAtHub(s: Story, a: ItemId, b: ItemId): { story: Story; item: RecipeId; first: boolean } | Reject {
  const have = (id: ItemId) => (isFree(id) ? Infinity : (s.stash[id] ?? 0));
  if (have(a) <= 0 || have(b) <= (a === b ? 1 : 0)) return "noItem";
  const recipe = recipeOf(a, b);
  if (!recipe) return "noBlend";
  const used = (id: ItemId) => (isFree(id) ? 0 : Number(id === a) + Number(id === b));
  const stash = pickItems((id) => (s.stash[id] ?? 0) - used(id) + Number(id === recipe.id));
  const first = !s.recipes.includes(recipe.id);
  const story = refit(s, stash, [a, b], [recipe.id], true);
  return { story: { ...story, recipes: first ? [...s.recipes, recipe.id] : s.recipes }, item: recipe.id, first };
}

/** 鲁大在不在火塘边。 */
export const hasSplitter = (s: Story): boolean => s.cleared.includes("ice");
/** 鲁大能把它拆成哪两件；拆不了返回 undefined。 */
export const partsOf = (item: ItemId) => (kindOf(item) === "gear" ? RECIPES.find((r) => r.id === item) : undefined);

/** 请鲁大把一件装备拆回原来的两件，不损耗。基础物资本来就不限量，拆出来的不入库。 */
export function splitAtHub(s: Story, item: ItemId): Story | Reject {
  const parts = partsOf(item);
  if (!hasSplitter(s) || !parts) return "noBlend";
  if (!s.stash[item]) return "noItem";
  const back = (id: ItemId) => (isFree(id) ? 0 : Number(id === parts.a) + Number(id === parts.b));
  return refit(s, pickItems((id) => (s.stash[id] ?? 0) - Number(id === item) + back(id)), [item], [parts.a, parts.b], false);
}

/** 走完了还能重返、重新选结局的章节：老岑和火心每趟都在原处。 */
const doneFor = (s: Story, chapter: ChapterId): SpotId[] => (endsIn(chapter) ? s.done.filter((id) => !SPOTS[id].endings && id !== CHAPTERS[chapter].goal) : s.done);

/** 出发。仓库先不动，等这一趟结束再结算。entropy 只影响野兽和意外，不影响地图。没说穿什么就按能穿的都穿上。 */
export function depart(s: Story, chapter: ChapterId, bag: Bag, id: string, entropy: number, loadout: Worn = dress(bag, CHAPTERS[chapter].layers[0].temp)): GameState {
  if (!isOpen(s, chapter)) throw new Error("这一章还没开放");
  const worn = trimWorn(loadout, bag);
  if (!canTake(s, bag, worn)) throw new Error("背包超出限制");
  return begin({
    id,
    seed: CHAPTERS[chapter].seed,
    cave: CHAPTERS[chapter].layers[0].cave,
    rng: entropy | 0,
    bag,
    story: {
      chapter,
      attrs: s.attrs,
      taken: pickItems((item) => (isFree(item) ? 0 : bag[item])),
      recipes: s.recipes,
      done: doneFor(s, chapter),
      maps: s.maps[chapter] ?? [],
      lost: s.lost?.chapter === chapter ? s.lost : null,
      worn,
    },
  });
}

export interface Report {
  /** 这一趟完成了章节目标。 */
  cleared: boolean;
  /** 这一趟走到了哪个结局。 */
  ending: EndingId | null;
  /** 这一趟带回来的支线。 */
  sides: SpotId[];
  /** 得到几点属性。 */
  points: number;
  /** 进了仓库的新东西。 */
  gained: Partial<Bag>;
  /** 倒下时掉在洞里的。 */
  dropped: Partial<Bag>;
  /** 倒下的位置在第几层。 */
  layer: number;
  /** 之前的遗落包因为又倒下一次而没了。 */
  buried: boolean;
}

/** 这一趟结束后，哪些进仓库、哪些掉在洞里。 */
export function reportOf(s: Story, run: GameState): Report {
  const { taken, chapter } = run.story!;
  const home = run.status === "escaped";
  const goal = CHAPTERS[chapter].item;
  const fresh = (id: ItemId) => (isFree(id) ? 0 : Math.max(0, run.bag[id] - (taken[id] ?? 0)));
  const falls = (id: ItemId) => (home || kindOf(id) === "gear" || kindOf(id) === "friend" ? 0 : fresh(id));
  const dropped = pickItems(falls);
  const cleared = home && run.bag[goal] > 0 && !s.cleared.includes(chapter);
  const sides = home ? sidesOf(chapter).filter((id) => run.bag[SPOTS[id].gives!] > 0 && !s.done.includes(id)) : [];
  return {
    cleared,
    ending: (home && run.bag[goal] > 0 && run.story!.ending) || null,
    sides,
    points: Number(cleared) + sides.length,
    gained: pickItems((id) => (isPlot(id) ? 0 : fresh(id) - falls(id))),
    dropped,
    layer: run.layer,
    buried: s.lost !== null && lostAfter(s, run) !== null && entries(dropped).length > 0,
  };
}

const lostAfter = (s: Story, run: GameState): Lost | null => (s.lost?.chapter === run.story!.chapter ? run.story!.lost : s.lost);

/** 遗落包放在最近的空地上，不会掉进落石堆或挡在楼梯口。 */
function dropSpot(run: GameState): number {
  const floor = run.floors[run.layer - 1];
  const search = flood(run.pos, (p) => floor.tiles[p] !== "#");
  return search.order.find((p) => isClear(floor, p)) ?? run.pos;
}

/** 回到火塘时身上还是这一趟结束时的样子；洞里拼出来的新装备继续穿着。 */
function rewear(s: Story, worn: Worn): Story {
  let pack = withinSupply(s, s.pack);
  for (const slot of SLOTS) {
    const id = worn[slot];
    if (id && pack[id] < wornCount(worn, id) && supplyOf(s, id) > pack[id]) pack = withItem(pack, id, 1);
  }
  // 灯换成了更好的，原来那盏油灯不用再背着。
  if (HELD.some((h) => s.worn[h] === "lamp") && !HELD.some((h) => worn[h] === "lamp") && HELD.some((h) => LAMP_IDS.includes(worn[h]!)) && pack.lamp > 0) pack = withItem(pack, "lamp", -1);
  const kept = trimWorn(worn, pack);
  if (fits(pack, kept)) return { ...s, pack, worn: kept };
  const before = trimPack(s, s.pack);
  return { ...s, pack: before, worn: trimWorn(s.worn, before) };
}

/** 把结束的一趟并进长期进度。同一趟结算两次，结果不变。 */
export function settleTrip(s: Story, run: GameState): Story {
  if (s.lastRunId === run.id) return s;
  const { chapter, taken, recipes, done, maps } = run.story!;
  const { cleared, ending, sides, points, dropped, gained } = reportOf(s, run);
  const goal = CHAPTERS[chapter];
  const seen = goal.layers.map((_, i) => (run.floors[i] ? packSeen(run.floors[i].seen) : (maps[i] ?? "")));
  const returned = (id: ItemId) => (isFree(id) || isPlot(id) ? 0 : Math.min(run.bag[id], taken[id] ?? 0) + (gained[id] ?? 0));
  const stash = pickItems((id) => (s.stash[id] ?? 0) - (taken[id] ?? 0) + returned(id));
  const settled = union(union(s.done, done), [...(cleared ? [goal.goal] : []), ...sides]);
  const left = entries(dropped).length ? { chapter, layer: run.layer, pos: dropSpot(run), items: dropped } : lostAfter(s, run);
  // 已经带回火塘的剧情物品，遗落包里的那一份就不用再捡了。
  const delivered = new Set(settled.map((id) => SPOTS[id].gives));
  const items = left && Object.fromEntries(entries(left.items).filter(([id]) => !delivered.has(id)));
  const lost = left && items && Object.keys(items).length ? { ...left, items } : null;
  return rewear({
    ...s,
    points: s.points + points,
    cleared: cleared ? [...s.cleared, chapter] : s.cleared,
    done: settled,
    endings: ending ? [...s.endings.filter((id) => id !== ending), ending] : s.endings,
    recipes: union(s.recipes, recipes),
    stash,
    maps: { ...s.maps, [chapter]: seen },
    lost,
    trips: s.trips + 1,
    falls: s.falls + (run.status === "dead" ? 1 : 0),
    lastRunId: run.id,
  }, run.story!.worn);
}
