import { describe, expect, it } from "vitest";
import { newGame, step } from "../src/core/game";
import type { GameState } from "../src/core/types";
import { makeBag, STANDARD_PACK } from "../src/data/items";
import { claim, finishRun, loadPrep, loadProfile, loadRun, owns, savePrep, saveRun, type Store } from "../src/save/save";
import { play } from "../tools/bot";

function memory(): Store & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

const RUN_KEY = "cave-roguelike/run";

describe("存档", () => {
  it("第 1 版存档能接着玩：旧层保持原样，新层有新内容", () => {
    const s = newGame(7, "limestone", STANDARD_PACK, "old");
    const { floors, bag } = s;
    const without = (value: object, ...keys: string[]) => Object.fromEntries(Object.entries(value).filter(([k]) => !keys.includes(k)));
    const old = {
      ...without({ ...s, steps: 12 }, "phantoms", "turns"),
      bag: without(bag, "coin", "fossil", "pearl", "opal"),
      floors: floors.map((f) => without(f, "hazards", "beasts", "sites")),
    };
    const store = memory();
    store.setItem(RUN_KEY, JSON.stringify({ version: 1, value: old }));
    store.setItem("cave-roguelike/profile", JSON.stringify({ version: 1, value: { runs: 3, escapes: 2, relics: 1, best: 60, lastRunId: "x" } }));

    const { run, broken } = loadRun(store);
    expect(broken).toBe(false);
    expect(run).toMatchObject({ id: "old", turns: 12, phantoms: [], bag });
    expect(run!.floors[0]).toMatchObject({ tiles: floors[0].tiles, hazards: [], beasts: [], sites: [] });
    const below = step({ ...run!, pos: run!.floors[0].down! }, { type: "interact" }).state;
    expect(below.floors[1].hazards.length).toBeGreaterThan(0);
    expect(loadProfile(store)).toMatchObject({ runs: 3, best: 60 });
  });

  it("记住上次的洞窟和背包；内容不合法就退回标准包", () => {
    const store = memory();
    expect(loadPrep(store)).toEqual({ cave: "limestone", pack: STANDARD_PACK });
    const pack = makeBag({ water: 6, lamp: 1 });
    savePrep(store, { cave: "hot", pack });
    expect(loadPrep(store)).toEqual({ cave: "hot", pack });
    savePrep(store, { cave: "hot", pack: { ...pack, water: 99 } });
    expect(loadPrep(store)).toEqual({ cave: "hot", pack: STANDARD_PACK });
    store.setItem("cave-roguelike/prep", "{oops");
    expect(loadPrep(store).cave).toBe("limestone");
  });

  it("同一时间只有一个标签页拥有存档", () => {
    const store = memory();
    expect(owns(store, "a")).toBe(true);
    claim(store, "a");
    claim(store, "b");
    expect([owns(store, "a"), owns(store, "b")]).toEqual([false, true]);
  });

  it("中途每一步都存取一次，结局与不中断完全一致", () => {
    const { state, actions } = play(11, "ice", { ...STANDARD_PACK, cloak: 1, water: 3 });
    const store = memory();
    let s: GameState = newGame(11, "ice", { ...STANDARD_PACK, cloak: 1, water: 3 });
    for (const action of actions) {
      saveRun(store, s);
      s = step(loadRun(store).run!, action).state;
    }
    expect(s).toEqual(state);
  });

  it("结算后不能再读档，重复结算也只记一次", () => {
    const store = memory();
    const s = newGame(1, "limestone", STANDARD_PACK, "run-1");
    saveRun(store, s);
    const dead: GameState = { ...s, status: "dead", causes: ["food"] };
    finishRun(store, dead);
    expect(loadRun(store)).toEqual({ run: null, broken: false });
    // 模拟记完成绩后、删除存档前崩溃。
    saveRun(store, s);
    expect(loadRun(store).run).toBeNull();
    expect(finishRun(store, dead).runs).toBe(1);
  });

  it("记录生还、遗物和最高分", () => {
    const store = memory();
    const s = newGame(1, "limestone", STANDARD_PACK, "a");
    finishRun(store, { ...s, status: "escaped", bag: { ...s.bag, relic: 1, crystal: 2 } });
    finishRun(store, { ...s, id: "b", status: "dead", bag: { ...s.bag, relic: 1, crystal: 9 } });
    expect(loadProfile(store)).toMatchObject({ runs: 2, escapes: 1, relics: 1, best: 80 });
  });

  it.each([
    ["不是 JSON", "{oops"],
    ["版本不符", JSON.stringify({ version: 99, value: {} })],
    ["缺字段", JSON.stringify({ version: 1, value: { id: "x" } })],
    ["空值", "null"],
  ])("存档损坏（%s）时提示并清掉", (_, text) => {
    const store = memory();
    store.data.set(RUN_KEY, text);
    expect(loadRun(store)).toEqual({ run: null, broken: true });
    expect(store.data.has(RUN_KEY)).toBe(false);
  });

  it("浏览器禁用存储时不会崩", () => {
    const deny = () => {
      throw new Error("denied");
    };
    const store: Store = { getItem: deny, setItem: deny, removeItem: deny };
    const s = newGame(1, "limestone", STANDARD_PACK);
    expect(loadRun(store).run).toBeNull();
    expect(saveRun(store, s)).toBe(false);
    expect(finishRun(store, { ...s, status: "dead" }).runs).toBe(1);
  });
});
