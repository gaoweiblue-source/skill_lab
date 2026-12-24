import type { Store } from "./save";

/** 新手引导的进度。 */
export interface Guide {
  off: boolean;
  done: string[];
}

const KEY = "cave-roguelike/guide";

export function loadGuide(store: Store): Guide {
  try {
    const { off, done } = JSON.parse(store.getItem(KEY) ?? "{}") as Partial<Guide>;
    return { off: off === true, done: Array.isArray(done) ? done.filter((id) => typeof id === "string") : [] };
  } catch {
    return { off: false, done: [] };
  }
}

export function saveGuide(store: Store, guide: Guide): void {
  try {
    store.setItem(KEY, JSON.stringify(guide));
  } catch {
    // 记不住就下次再提示一遍。
  }
}
