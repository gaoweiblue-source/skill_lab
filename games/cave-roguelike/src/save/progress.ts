import { emberGains, type Progress } from "../core/meta";
import type { GameState } from "../core/types";
import { CAVE_IDS } from "../data/caves";
import { CODEX, type CodexId } from "../data/codex";
import { hasRecords, loadProfile, type Store } from "./save";

/** 单独一个键：旧版游戏不认识它，也就不会改坏它。 */
const KEY = "cave-roguelike/progress";
const VERSION = 1;

const NEW: Progress = { embers: 0, granted: [], seen: [], lastRunId: null };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const known = <T extends string>(list: readonly T[], v: unknown): T[] => (Array.isArray(v) ? list.filter((id) => v.includes(id)) : []);
const CODEX_IDS = CODEX.map((e) => e.id);

/** 老玩家的洞窟全部照常开放，旧战绩折成余火。 */
function fromRecords(store: Store): Progress {
  const { runs, escapes, relics, lastRunId } = loadProfile(store);
  return { embers: runs + escapes + relics, granted: ["ice", "hot"], seen: relics ? ["relic"] : [], lastRunId };
}

/** 读取进度。第一次用新版本时，按有没有旧记录决定起点，并立刻写下来。 */
export function loadProgress(store: Store): { progress: Progress; upgraded: boolean } {
  try {
    const text = store.getItem(KEY);
    if (text !== null) {
      try {
        const data: unknown = JSON.parse(text);
        const value = isObject(data) ? data.value : null;
        if (isObject(value) && Number.isInteger(value.embers) && (value.embers as number) >= 0) {
          const { embers, granted, seen, lastRunId } = value;
          return {
            progress: { embers: embers as number, granted: known(CAVE_IDS, granted), seen: known<CodexId>(CODEX_IDS, seen), lastRunId: typeof lastRunId === "string" ? lastRunId : null },
            upgraded: false,
          };
        }
      } catch {
        // 进度读不出来，按老玩家处理：宁可多开放，也不把已有的锁上。
      }
    }
    const upgraded = text !== null || hasRecords(store);
    const progress = upgraded ? fromRecords(store) : NEW;
    saveProgress(store, progress);
    return { progress, upgraded };
  } catch {
    return { progress: NEW, upgraded: false };
  }
}

function saveProgress(store: Store, progress: Progress): void {
  try {
    store.setItem(KEY, JSON.stringify({ version: VERSION, value: progress }));
  } catch {
    // 存储不可用时，进度只在这次打开期间有效。
  }
}

/** 以存储里最新的一份为准再修改，免得多个标签页互相覆盖。 */
function latest(store: Store, fallback: Progress): Progress {
  try {
    return store.getItem(KEY) === null ? fallback : loadProgress(store).progress;
  } catch {
    return fallback;
  }
}

/** 记下新见到的东西；没有新的就原样返回。 */
export function recordSeen(store: Store, current: Progress, ids: readonly CodexId[]): Progress {
  if (ids.every((id) => current.seen.includes(id))) return current;
  const base = latest(store, current);
  const next = { ...base, seen: [...new Set([...base.seen, ...ids])] };
  saveProgress(store, next);
  return next;
}

/** 结算余火；同一局只算一次。 */
export function award(store: Store, current: Progress, run: GameState): Progress {
  const base = latest(store, current);
  if (base.lastRunId === run.id) return base;
  const next = { ...base, embers: base.embers + emberGains(run).reduce((sum, g) => sum + g.count, 0), lastRunId: run.id };
  saveProgress(store, next);
  return next;
}
