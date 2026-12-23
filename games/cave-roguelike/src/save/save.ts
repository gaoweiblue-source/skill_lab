import { bagScore } from "../core/bag";
import { CELLS } from "../core/grid";
import { STATS, type GameState } from "../core/types";
import { CAVES } from "../data/caves";
import { ITEM_IDS } from "../data/items";

const VERSION = 1;
const RUN_KEY = "cave-roguelike/run";
const PROFILE_KEY = "cave-roguelike/profile";

export type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export interface Profile {
  runs: number;
  escapes: number;
  relics: number;
  best: number;
  /** 最近结算的一局。结算后若来不及删除存档，靠它识别并丢弃。 */
  lastRunId: string | null;
}

export interface LoadedRun {
  run: GameState | null;
  /** 有存档，但读不出来。 */
  broken: boolean;
}

const NEW_PROFILE: Profile = { runs: 0, escapes: 0, relics: 0, best: 0, lastRunId: null };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;
const isCell = (v: unknown): v is number => isCount(v) && v < CELLS;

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
    Array.isArray(v.springs) &&
    v.springs.every((p) => isObject(p) && isCell(p.pos) && isCount(p.left)) &&
    Array.isArray(v.piles) &&
    v.piles.every((p) => isObject(p) && isCell(p.pos) && isCount(p.count) && ITEM_IDS.some((id) => id === p.item)) &&
    Array.isArray(v.fires) &&
    v.fires.every(isCell)
  );
}

function isRun(v: unknown): v is GameState {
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
    [v.tentUses, v.tinderUses, v.lampFuel, v.steps, v.sinceRest, v.camps].every(isCount) &&
    typeof v.lampOn === "boolean"
  );
}

function read(store: Store, key: string): unknown {
  const text = store.getItem(key);
  if (text === null) return undefined;
  const data: unknown = JSON.parse(text);
  if (!isObject(data) || data.version !== VERSION) throw new Error("存档版本不符");
  return data.value;
}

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
    const value = read(store, RUN_KEY);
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
    write(store, RUN_KEY, run);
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
