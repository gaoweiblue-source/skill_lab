import { NEW_STORY, settleTrip, spent, type Story } from "../core/journey";
import { CELLS } from "../core/grid";
import type { GameState, Lost } from "../core/types";
import { ALL_ITEM_IDS, emptyBag, type Bag } from "../data/items";
import { RECIPE_IDS } from "../data/recipes";
import { CHAPTER_IDS, CHAPTERS, SPOT_IDS, type ChapterId } from "../data/story";
import { SCENE_IDS } from "../data/scenes";
import { ATTR_IDS, ATTR_MAX } from "../data/story-rules";
import { addNewItems, isCell, isCount, isObject, isRun, oneOf, type Store } from "./save";

/**
 * 故事存档的版本。加了旧版不认识的内容（章节、物品、配方、地点）也要加 1，
 * 并在 migrate 里写清怎么从上一版升上来；tests/fixtures/saves/story-v*.json 是各版的真实样本。
 */
export const STORY_VERSION = 2;
export const STORY_KEY = "cave-roguelike/story";
export const STORY_RUN_KEY = "cave-roguelike/story-run";
export const STORY_OWNER_KEY = "cave-roguelike/story-owner";
/** 读不出来的存档原样留一份在这里，不直接丢掉。 */
export const STORY_BROKEN_KEY = "cave-roguelike/story-broken";

export type StoryIssue =
  /** 存档来自更新的版本，这个版本不能动它。 */
  | "newer"
  | "broken"
  /** 长期进度没事，正在走的那一趟读不出来。 */
  | "brokenRun"
  | null;

export interface LoadedStory {
  story: Story;
  run: GameState | null;
  issue: StoryIssue;
}

const listOf = (list: readonly string[], v: unknown): boolean => Array.isArray(v) && v.every((id) => oneOf(list, id));
const isBag = (v: unknown): v is Partial<Bag> => isObject(v) && Object.entries(v).every(([id, n]) => oneOf(ALL_ITEM_IDS, id) && isCount(n));
const isAttrs = (v: unknown): v is Story["attrs"] => isObject(v) && ATTR_IDS.every((id) => isCount(v[id]) && (v[id] as number) <= ATTR_MAX);
const isMaps = (v: unknown): boolean => Array.isArray(v) && v.every((m) => m === "" || (typeof m === "string" && m.length === CELLS / 4 && /^[0-9a-f]+$/.test(m)));
const isChapter = (v: unknown): v is ChapterId => oneOf(CHAPTER_IDS, v);
const isLost = (v: unknown): v is Lost | null =>
  v === null || (isObject(v) && isChapter(v.chapter) && isCount(v.layer) && v.layer >= 1 && v.layer <= CHAPTERS[v.chapter].layers.length && isCell(v.pos) && isBag(v.items));

function isStory(v: unknown): v is Story {
  return (
    isObject(v) &&
    [v.points, v.trips, v.falls].every(isCount) &&
    isAttrs(v.attrs) &&
    spent(v.attrs) <= (v.points as number) &&
    listOf(RECIPE_IDS, v.recipes) &&
    isBag(v.stash) &&
    listOf(CHAPTER_IDS, v.cleared) &&
    listOf(SPOT_IDS, v.done) &&
    isObject(v.maps) &&
    Object.entries(v.maps).every(([id, maps]) => isChapter(id) && isMaps(maps)) &&
    isLost(v.lost) &&
    listOf(SCENE_IDS, v.scenes) &&
    isObject(v.choices) &&
    Object.entries(v.choices).every(([id, picked]) => oneOf(SCENE_IDS, id) && typeof picked === "string") &&
    isBag(v.pack) &&
    (v.lastRunId === null || typeof v.lastRunId === "string")
  );
}

function isTrip(v: unknown): v is GameState {
  if (!isRun(v) || !isObject(v.story)) return false;
  const { chapter, attrs, taken, recipes, done, maps, lost } = v.story;
  return (
    isChapter(chapter) &&
    v.floors.length <= CHAPTERS[chapter].layers.length &&
    v.floors.every((f) => Array.isArray(f.spots) && f.spots.every((o) => oneOf(SPOT_IDS, o.id) && isCell(o.pos))) &&
    isAttrs(attrs) &&
    isBag(taken) &&
    listOf(RECIPE_IDS, recipes) &&
    listOf(SPOT_IDS, done) &&
    isMaps(maps) &&
    isLost(lost)
  );
}

/** 第 1 版 → 第 2 版：进度多了对话里的选择；第一章的侧室能凿开了，里面多一页残页。 */
function toSecond(key: string, value: unknown): unknown {
  if (!isObject(value)) return value;
  if (key === STORY_KEY) return { choices: {}, ...value };
  if (!Array.isArray(value.floors)) return value;
  const floors = value.floors.map((f: unknown) => {
    if (!isObject(f) || !Array.isArray(f.spots)) return f;
    return { ...f, spots: f.spots.flatMap((o: unknown) => (isObject(o) && o.id === "echo-room" ? [o, { ...o, id: "echo-page" }] : [o])) };
  });
  return { ...value, floors };
}

/** 从旧版本一步步升上来，以后每加一版在这里补一步。认不出的版本返回 undefined。 */
const STEPS: Record<number, (key: string, value: unknown) => unknown> = { 1: toSecond };
function migrate(key: string, value: unknown, version: number): unknown {
  let next: unknown = value;
  for (let v = version; v < STORY_VERSION; v++) next = STEPS[v]?.(key, next);
  return next;
}

type Read = { state: "none" | "newer" | "broken" } | { state: "ok"; value: unknown };

function read(store: Store, key: string): Read {
  const text = store.getItem(key);
  if (text === null) return { state: "none" };
  try {
    const data: unknown = JSON.parse(text);
    if (!isObject(data) || !isCount(data.version)) return { state: "broken" };
    return data.version > STORY_VERSION ? { state: "newer" } : { state: "ok", value: migrate(key, data.value, data.version) };
  } catch {
    return { state: "broken" };
  }
}

const write = (store: Store, key: string, value: unknown): void => store.setItem(key, JSON.stringify({ version: STORY_VERSION, value }));

function setAside(store: Store, key: string): void {
  const text = store.getItem(key);
  if (text !== null) store.setItem(STORY_BROKEN_KEY, text);
  store.removeItem(key);
}

export function loadStory(store: Store): LoadedStory {
  try {
    const main = read(store, STORY_KEY);
    const trip = read(store, STORY_RUN_KEY);
    if (main.state === "newer" || trip.state === "newer") return { story: NEW_STORY, run: null, issue: "newer" };
    let story = NEW_STORY;
    let issue: StoryIssue = null;
    if (main.state === "ok" && isStory(main.value)) story = { ...main.value, pack: { ...emptyBag(), ...main.value.pack } };
    else if (main.state !== "none") {
      issue = "broken";
      setAside(store, STORY_KEY);
    }
    const run = trip.state === "ok" ? addNewItems(trip.value) : null;
    if (isTrip(run)) {
      if (run.id !== story.lastRunId) return { story, run, issue };
      store.removeItem(STORY_RUN_KEY);
    } else if (trip.state !== "none") {
      issue ??= "brokenRun";
      setAside(store, STORY_RUN_KEY);
    }
    return { story, run: null, issue };
  } catch {
    // 浏览器禁用存储：照常能玩，只是记不住。
    return { story: NEW_STORY, run: null, issue: null };
  }
}

/** 返回是否写入成功。 */
export function saveStory(store: Store, story: Story): boolean {
  try {
    write(store, STORY_KEY, story);
    return true;
  } catch {
    return false;
  }
}

export function saveTrip(store: Store, run: GameState): boolean {
  try {
    write(store, STORY_RUN_KEY, run);
    return true;
  } catch {
    return false;
  }
}

/** 先记结算、再删这一趟：中途崩溃也不会重复得到东西。 */
export function finishTrip(store: Store, story: Story, run: GameState): Story {
  const next = settleTrip(story, run);
  if (saveStory(store, next)) {
    try {
      store.removeItem(STORY_RUN_KEY);
    } catch {
      // 留着也没关系，下次读到会按 lastRunId 丢弃。
    }
  }
  return next;
}

/** 从头开始。 */
export function eraseStory(store: Store): void {
  try {
    for (const key of [STORY_KEY, STORY_RUN_KEY]) store.removeItem(key);
  } catch {
    // 存储不可用时本来就没有存档。
  }
}
