import { bagScore, canPack } from "../core/bag";
import { CELLS } from "../core/grid";
import { STATS, type GameState } from "../core/types";
import { CAVES, type CaveId } from "../data/caves";
import { BEAST_KINDS, HAZARD_KINDS } from "../data/dangers";
import { ALL_ITEM_IDS, emptyBag, ITEM_IDS, ITEMS, STANDARD_PACK, STORY_ITEM_IDS, type Bag } from "../data/items";
import { SITE_KINDS, SITES } from "../data/sites";

const VERSION = 2;
const RUN_KEY = "cave-roguelike/run";
const PROFILE_KEY = "cave-roguelike/profile";
const PREP_KEY = "cave-roguelike/prep";
/** 正在玩这份存档的标签页。 */
export const OWNER_KEY = "cave-roguelike/owner";

export type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export interface Profile {
  runs: number;
  escapes: number;
  relics: number;
  best: number;
  /** 最近结算的一局。结算后若来不及删除存档，靠它识别并丢弃。 */
  lastRunId: string | null;
}

/** 上次备包的选择。 */
export interface Prep {
  cave: CaveId;
  pack: Bag;
}

export interface LoadedRun {
  run: GameState | null;
  /** 有存档，但读不出来。 */
  broken: boolean;
}

const NEW_PROFILE: Profile = { runs: 0, escapes: 0, relics: 0, best: 0, lastRunId: null };

export const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
export const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;
export const isCell = (v: unknown): v is number => isCount(v) && v < CELLS;

export const oneOf = (list: readonly string[], v: unknown): boolean => typeof v === "string" && list.includes(v);
const isList = (v: unknown, ok: (item: Record<string, unknown>) => boolean): boolean =>
  Array.isArray(v) && v.every((item) => isObject(item) && ok(item));
/** 物品按全部种类检查；肉鸽的存档里本来就只会有自己的那些。 */
const isItems = (v: unknown): boolean => isList(v, (l) => oneOf(ALL_ITEM_IDS, l.item) && isCount(l.count));

function isFloor(v: unknown): boolean {
  return (
    isObject(v) &&
    typeof v.tiles === "string" &&
    v.tiles.length === CELLS &&
    Array.isArray(v.temps) &&
    v.temps.length === CELLS &&
    v.temps.every(isNumber) &&
    Array.isArray(v.seen) &&
    v.seen.length === CELLS &&
    isCell(v.up) &&
    (v.down === null || isCell(v.down)) &&
    isList(v.springs, (p) => isCell(p.pos) && isCount(p.left)) &&
    isList(v.piles, (p) => isCell(p.pos)) &&
    isItems(v.piles) &&
    isList(
      v.hazards,
      (h) => oneOf(HAZARD_KINDS, h.kind) && Array.isArray(h.cells) && h.cells.every(isCell) && typeof h.spent === "boolean" && isCount(h.offset),
    ) &&
    isList(
      v.beasts,
      (b) =>
        oneOf(BEAST_KINDS, b.kind) &&
        isCell(b.pos) &&
        isCell(b.home) &&
        oneOf(["calm", "alert", "scared"], b.mood) &&
        isCount(b.timer) &&
        typeof b.spotted === "boolean",
    ) &&
    isList(
      v.sites,
      (o) =>
        oneOf(SITE_KINDS, o.kind) &&
        isCell(o.pos) &&
        isItems(o.loot) &&
        Array.isArray(o.done) &&
        o.done.every((id) => SITES[o.kind as keyof typeof SITES].options.some((option) => option.id === id)),
    ) &&
    Array.isArray(v.fires) &&
    v.fires.every(isCell)
  );
}

export function isRun(v: unknown): v is GameState {
  if (!isObject(v) || !isObject(v.stats) || !isObject(v.bag) || !Array.isArray(v.floors)) return false;
  const { stats, bag, floors } = v;
  return (
    typeof v.id === "string" &&
    typeof v.cave === "string" &&
    Object.hasOwn(CAVES, v.cave) &&
    v.status === "exploring" &&
    Array.isArray(v.causes) &&
    isNumber(v.seed) &&
    isNumber(v.rng) &&
    isCount(v.layer) &&
    v.layer >= 1 &&
    v.layer <= floors.length &&
    floors.every(isFloor) &&
    isCell(v.pos) &&
    STATS.every((k) => isNumber(stats[k]) && (stats[k] as number) > 0) &&
    ITEM_IDS.every((id) => isCount(bag[id])) &&
    Array.isArray(v.phantoms) &&
    v.phantoms.every(isCell) &&
    [v.turns, v.tentUses, v.bedrollUses, v.tinderUses, v.lampFuel, v.steps, v.sinceRest, v.camps].every(isCount) &&
    typeof v.lampOn === "boolean"
  );
}

/** 第 1 版没有危险、野兽和事件点：已走过的层保持原样，没去过的层按新规则生成。 */
function migrateRun(value: unknown): unknown {
  if (!isObject(value) || !Array.isArray(value.floors)) return value;
  return {
    ...value,
    phantoms: [],
    turns: value.steps,
    floors: value.floors.map((f) => (isObject(f) ? { ...f, hazards: [], beasts: [], sites: [] } : f)),
  };
}

/** 旧存档没有后来新增的物品，补成 0 件。 */
export const addNewItems = (value: unknown): unknown =>
  isObject(value) ? { bedrollUses: ITEMS.bedroll.durability, ...value, bag: { ...emptyBag(), ...(isObject(value.bag) ? value.bag : {}) } } : value;

/** 存储里有没有任何旧记录。 */
export const hasRecords = (store: Store): boolean => [RUN_KEY, PROFILE_KEY, PREP_KEY].some((key) => store.getItem(key) !== null);

function read(store: Store, key: string, migrate = (value: unknown): unknown => value): unknown {
  const text = store.getItem(key);
  if (text === null) return undefined;
  const data: unknown = JSON.parse(text);
  if (!isObject(data) || (data.version !== VERSION && data.version !== 1)) throw new Error("存档版本不符");
  return data.version === 1 ? migrate(data.value) : data.value;
}

/** 肉鸽的存档里不写故事专用的物品，格式和以前完全一样，旧版也读得懂。 */
const plainBag = (bag: Bag): Bag => {
  const plain: Partial<Bag> = { ...bag };
  for (const id of STORY_ITEM_IDS) delete plain[id];
  return plain as Bag;
};

const write = (store: Store, key: string, value: unknown): void =>
  store.setItem(key, JSON.stringify({ version: VERSION, value }));

export function loadProfile(store: Store): Profile {
  try {
    const value = read(store, PROFILE_KEY);
    if (!isObject(value)) return NEW_PROFILE;
    const { runs, escapes, relics, best, lastRunId } = value;
    if (![runs, escapes, relics, best].every(isCount)) return NEW_PROFILE;
    return { runs, escapes, relics, best, lastRunId: typeof lastRunId === "string" ? lastRunId : null } as Profile;
  } catch {
    return NEW_PROFILE;
  }
}

export function loadRun(store: Store): LoadedRun {
  try {
    const value = addNewItems(read(store, RUN_KEY, migrateRun));
    if (value === undefined) return { run: null, broken: false };
    if (!isRun(value)) throw new Error("存档内容不完整");
    if (value.id !== loadProfile(store).lastRunId) return { run: value, broken: false };
    store.removeItem(RUN_KEY);
    return { run: null, broken: false };
  } catch {
    try {
      store.removeItem(RUN_KEY);
    } catch {
      // 浏览器禁用存储时读写都会抛错，游戏照常进行，只是不能续玩。
    }
    return { run: null, broken: true };
  }
}

/** 返回是否写入成功。 */
export function saveRun(store: Store, run: GameState): boolean {
  try {
    write(store, RUN_KEY, { ...run, bag: plainBag(run.bag) });
    return true;
  } catch {
    return false;
  }
}

/** 先记结算、再删存档：中途崩溃也不会让死掉的角色复活。 */
export function finishRun(store: Store, run: GameState): Profile {
  const old = loadProfile(store);
  if (old.lastRunId === run.id) return old;
  const escaped = run.status === "escaped";
  const profile: Profile = {
    runs: old.runs + 1,
    escapes: old.escapes + (escaped ? 1 : 0),
    relics: old.relics + (escaped ? run.bag.relic : 0),
    best: Math.max(old.best, escaped ? bagScore(run.bag) : 0),
    lastRunId: run.id,
  };
  try {
    write(store, PROFILE_KEY, profile);
    store.removeItem(RUN_KEY);
  } catch {
    // 同上：存储不可用时只影响记录。
  }
  return profile;
}

export function loadPrep(store: Store): Prep {
  const fallback: Prep = { cave: "limestone", pack: STANDARD_PACK };
  try {
    const value = read(store, PREP_KEY);
    if (!isObject(value) || !isObject(value.pack) || !oneOf(Object.keys(CAVES), value.cave)) return fallback;
    const pack = { ...emptyBag(), ...value.pack } as Bag;
    const valid = Object.keys(value.pack).every((id) => oneOf(ITEM_IDS, id)) && Object.values(pack).every(isCount) && canPack(pack);
    return { cave: value.cave as CaveId, pack: valid ? pack : STANDARD_PACK };
  } catch {
    return fallback;
  }
}

export function savePrep(store: Store, prep: Prep): void {
  try {
    write(store, PREP_KEY, { ...prep, pack: plainBag(prep.pack) });
  } catch {
    // 记不住就下次重新选。
  }
}

/** 声明这份存档由哪个标签页在玩，其他标签页随即停手。 */
export function claim(store: Store, tab: string, key = OWNER_KEY): void {
  try {
    store.setItem(key, tab);
  } catch {
    // 存储不可用时各标签页本来就互不影响。
  }
}

export function owns(store: Store, tab: string, key = OWNER_KEY): boolean {
  try {
    const owner = store.getItem(key);
    return owner === null || owner === tab;
  } catch {
    return true;
  }
}
