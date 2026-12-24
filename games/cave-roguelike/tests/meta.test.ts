import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { bagWeight } from "../src/core/bag";
import { campDelta, floorOf, newGame, step } from "../src/core/game";
import { emberGains, isKnown, isUnlocked, newUnlocks, nextUnlock, observed, type Progress } from "../src/core/meta";
import { formatSeed, MAP_VERSION, MAX_SEED, parseSeed } from "../src/core/seed";
import type { GameState } from "../src/core/types";
import { USE } from "../src/core/use";
import { BALANCE } from "../src/data/balance";
import { CAVE_IDS, CAVES } from "../src/data/caves";
import { CODEX } from "../src/data/codex";
import { ITEM_IDS, ITEMS, makeBag, STANDARD_PACK } from "../src/data/items";
import { UNLOCKS } from "../src/data/unlocks";
import { loadGuide, saveGuide } from "../src/save/guide";
import { award, loadProgress, recordSeen } from "../src/save/progress";
import { finishRun, loadRun, savePrep, saveRun } from "../src/save/save";
import { nextTip, TIP_IDS, tipDone } from "../src/ui/guide";
import { seedNote } from "../src/ui/seed";
import { memory, room, stateIn } from "./helpers";

const FRESH: Progress = { embers: 0, granted: [], seen: [], lastRunId: null };
const ended = (patch: Partial<GameState>, depth: number): GameState => {
  const floor = room();
  return stateIn(floor, {}, { steps: 100, status: "dead", floors: Array.from({ length: depth }, () => floor), ...patch });
};
const gained = (run: GameState) => emberGains(run).reduce((sum, g) => sum + g.count, 0);

describe("种子", () => {
  it("写成文字再读回来，种子和洞窟都不变", () => {
    for (const cave of CAVE_IDS) {
      for (const seed of [0, 1, 7, 31, 32, 123456789, 0x7fffffff, MAX_SEED]) {
        expect(parseSeed(formatSeed(cave, seed))).toEqual({ ok: true, seed, cave });
      }
    }
  });

  it("不计较大小写、空格、全角和容易混淆的字母", () => {
    const text = formatSeed("ice", 1);
    const messy = ` ${text.toLowerCase().replaceAll("-", " ").replaceAll("0", "o")} `;
    expect(parseSeed(messy)).toEqual({ ok: true, seed: 1, cave: "ice" });
    expect(parseSeed("１２３")).toEqual({ ok: true, seed: 123, cave: null });
    expect(parseSeed("  ")).toBeNull();
  });

  it("抄错任何一个字、写反相邻两个字都能发现", () => {
    const text = formatSeed("hot", 987654321);
    const chars = [...text];
    chars.forEach((c, i) => {
      if (c === "-" || i === 0) return;
      for (const other of "0123456789ABCDEFGHJKMNPQRSTVWXYZ") {
        if (other === c) continue;
        const parsed = parseSeed([...chars.slice(0, i), other, ...chars.slice(i + 1)].join(""));
        // 校验位只有 31 种，相差 31 的两个字分不出来；"0" 和 "Z" 是唯一的一对。
        if ([c, other].sort().join("") !== "0Z") expect(parsed, `${text} 第 ${i} 位改成 ${other}`).toMatchObject({ ok: false });
      }
      const next = chars[i + 1];
      if (!next || next === "-" || next === c) return;
      expect(parseSeed([...chars.slice(0, i), next, c, ...chars.slice(i + 2)].join(""))).toMatchObject({ ok: false });
    });
  });

  it.each([
    ["你好", "认不出"],
    ["L1-123", "认不出"],
    ["4294967296", "太大"],
    [formatSeed("limestone", 5).replace("5", "6"), "抄错"],
    [formatSeed("ice", 5), "还没解锁"],
  ])("输入 %s 时说清楚哪里不对", (text, reason) => {
    const note = seedNote(text, FRESH);
    expect(note.bad).toBe(true);
    expect(note.text).toContain(reason);
  });

  it("同一种子、洞窟和版本得到同一张图；这个指纹变了，就要把 MAP_VERSION 加 1", () => {
    const hash = createHash("sha256");
    for (const cave of CAVE_IDS) {
      for (const seed of [1, 42, MAX_SEED]) {
        let s = newGame(seed, cave, STANDARD_PACK);
        for (let layer = 1; layer < 3; layer++) s = step({ ...s, pos: floorOf(s).down! }, { type: "interact" }).state;
        hash.update(JSON.stringify(s.floors.map(({ tiles, temps, springs, hazards, sites, down }) => [tiles, temps, springs, hazards.map((h) => [h.kind, h.cells]), sites, down])));
      }
    }
    expect([MAP_VERSION, hash.digest("hex").slice(0, 16)]).toMatchInlineSnapshot(`
      [
        1,
        "59a339002b7cd47d",
      ]
    `);
  });

  it("带什么东西不影响地图", () => {
    const pack = makeBag({ lamp: 1, tea: 2, jerky: 2, mantle: 1, bedroll: 1 });
    const [a, b] = [STANDARD_PACK, pack].map((bag) => {
      const s = newGame(9, "ice", bag);
      return step({ ...s, pos: floorOf(s).down! }, { type: "interact" }).state.floors.map((f) => [f.tiles, f.temps, f.piles, f.springs]);
    });
    expect(a).toEqual(b);
  });
});

describe("余火与解锁", () => {
  it("失败的一局也有余火，走得越深越多；刚进门就出来不算", () => {
    expect(gained(ended({ steps: 5, status: "escaped" }, 1))).toBe(0);
    expect(gained(ended({}, 1))).toBe(1);
    expect(gained(ended({}, 2))).toBe(2);
    expect(gained(ended({}, 3))).toBe(3);
    expect(gained(ended({ status: "escaped" }, 3))).toBe(4);
    expect(gained(ended({ status: "escaped", bag: makeBag({ relic: 1 }) }, 3))).toBe(5);
  });

  it("一开始就有溶洞和原来的全部物品", () => {
    expect(isUnlocked(FRESH, "limestone")).toBe(true);
    for (const id of ITEM_IDS) if (STANDARD_PACK[id] || id === "cloak") expect(isUnlocked(FRESH, id)).toBe(true);
    expect(isUnlocked(FRESH, "ice")).toBe(false);
    expect(isUnlocked(FRESH, "tea")).toBe(false);
  });

  it("按门槛依次解锁，全部解锁后没有下一样", () => {
    const at = (embers: number): Progress => ({ ...FRESH, embers });
    expect(newUnlocks(at(1), at(4)).map((u) => u.item ?? u.cave)).toEqual(["tea", "ice"]);
    expect(nextUnlock(at(4))?.item).toBe("jerky");
    expect(nextUnlock(at(UNLOCKS.at(-1)!.at))).toBeUndefined();
  });

  it("老玩家的洞窟一个都不锁，旧战绩折成余火", () => {
    const store = memory();
    const s = newGame(1, "hot", STANDARD_PACK, "a");
    finishRun(store, { ...s, status: "escaped", bag: { ...s.bag, relic: 1 } });
    const { progress, upgraded } = loadProgress(store);
    expect(upgraded).toBe(true);
    expect(progress.embers).toBe(3);
    for (const cave of CAVE_IDS) expect(isUnlocked(progress, cave)).toBe(true);
    // 第二次打开就是普通读取。
    expect(loadProgress(store)).toEqual({ progress, upgraded: false });
  });

  it("只有没走完的一局或备包记录，也算老玩家；全新的浏览器不算", () => {
    const run = memory();
    saveRun(run, newGame(1, "ice", STANDARD_PACK));
    const prep = memory();
    savePrep(prep, { cave: "hot", pack: STANDARD_PACK });
    for (const store of [run, prep]) expect(isUnlocked(loadProgress(store).progress, "hot")).toBe(true);
    const store = memory();
    expect(loadProgress(store)).toEqual({ progress: FRESH, upgraded: false });
    // 新玩家之后有了记录，也不会被当成老玩家。
    savePrep(store, { cave: "limestone", pack: STANDARD_PACK });
    expect(loadProgress(store).progress.granted).toEqual([]);
  });

  it("进度损坏时宁可多开放，也不锁上已有的", () => {
    const store = memory();
    store.setItem("cave-roguelike/progress", "{oops");
    expect(isUnlocked(loadProgress(store).progress, "ice")).toBe(true);
  });

  it("同一局只结算一次；另一个标签页写下的进度不会丢", () => {
    const store = memory();
    const mine = loadProgress(store).progress;
    recordSeen(store, mine, ["bats"]);
    const run = ended({ id: "r" }, 2);
    const once = award(store, mine, run);
    expect(once).toMatchObject({ embers: 2, seen: ["bats"] });
    expect(award(store, once, run).embers).toBe(2);
  });

  it("浏览器禁用存储时，本次打开期间照样累计", () => {
    const deny = () => {
      throw new Error("denied");
    };
    const store = { getItem: deny, setItem: deny, removeItem: deny };
    expect(award(store, loadProgress(store).progress, ended({}, 3)).embers).toBe(3);
  });

  it("上一版的存档没有新物品的字段，补齐后接着玩", () => {
    const store = memory();
    const s = newGame(3, "ice", STANDARD_PACK, "old");
    const { bedrollUses, bag, ...rest } = s;
    const { bedroll, jerky, tea, mantle, ...oldBag } = bag;
    expect([bedrollUses, bedroll, jerky, tea, mantle]).toEqual([3, 0, 0, 0, 0]);
    store.setItem("cave-roguelike/run", JSON.stringify({ version: 2, value: { ...rest, bag: oldBag } }));
    expect(loadRun(store)).toEqual({ run: s, broken: false });
  });
});

describe("新物品有得有失", () => {
  it("肉干、苦茶都要耗水，快渴死时不让用", () => {
    expect(USE.jerky!.water).toBeLessThan(0);
    expect(USE.tea!.water).toBeLessThan(0);
    const s = stateIn(room(), { tea: 1 }, { stats: { food: 50, water: 5, strength: 50, spirit: 50 } });
    const result = step(s, { type: "use", item: "tea" });
    expect(result.state).toBe(s);
    expect(result.events).toEqual([{ type: "rejected", reason: "tooWeak" }]);
  });

  it("睡袋恢复得比帐篷少，也不能和帐篷叠着用", () => {
    const s = stateIn(room(), { tent: 1, bedroll: 1 });
    const [tent, roll] = [campDelta(s, { tent: true, fire: false }), campDelta(s, { tent: false, bedroll: true, fire: false })];
    expect(roll.strength).toBeLessThan(tent.strength);
    expect(roll.spirit).toBeLessThan(tent.spirit);
    expect(ITEMS.bedroll.weight).toBeLessThan(ITEMS.tent.weight);
    expect(step(s, { type: "camp", tent: true, bedroll: true, fire: false }).events[0]).toEqual({ type: "rejected", reason: "noBedroll" });
    let used = s;
    for (let i = 0; i < 3; i++) used = step(used, { type: "camp", tent: false, bedroll: true, fire: false }).state;
    expect([used.bag.bedroll, used.bag.tent, used.camps]).toEqual([0, 1, 3]);
  });

  it("披风在冷处有害，说明文字和实际数值一致", () => {
    expect(BALANCE.mantleWarmth).toBeLessThan(0);
    expect(ITEMS.mantle.desc).toContain(`${BALANCE.mantleWarmth}°C`);
    expect(ITEMS.jerky.desc).toContain(`食物 +${USE.jerky!.food}`);
    expect(ITEMS.jerky.desc).toContain(`水 ${USE.jerky!.water}`);
    expect(ITEMS.tea.desc).toContain(`精神 +${USE.tea!.spirit}`);
    expect(ITEMS.tea.desc).toContain(`水 ${USE.tea!.water}`);
    expect(ITEMS.bedroll.desc).toContain(`力量+${BALANCE.camp.bedroll.strength} 精神+${BALANCE.camp.bedroll.spirit}`);
    expect(bagWeight(makeBag({ mantle: 1 }))).toBeGreaterThan(bagWeight(makeBag({ cloak: 1 })));
  });
});

describe("图鉴", () => {
  it("每样东西都有一条，没有多余的", () => {
    expect(new Set(CODEX.map((e) => e.id)).size).toBe(CODEX.length);
    for (const id of ITEM_IDS) if (id !== "emptyBag") expect(CODEX.some((e) => e.id === id)).toBe(true);
    for (const e of CODEX) expect(e.text && e.clue).toBeTruthy();
  });

  it("只记亲眼见过的；没看到的不提前泄露", () => {
    const seen = room({ hazards: [{ kind: "rockfall", cells: [50], spent: false, offset: 0 }], piles: [{ pos: 51, item: "crystal", count: 1 }] });
    expect(observed(stateIn(seen))).toEqual([]);
    seen.seen[50] = seen.seen[51] = 1;
    expect(observed(stateIn(seen)).sort()).toEqual(["crystal", "rockfall"]);
  });

  it("没解锁的物品是剪影，解锁后就认得", () => {
    expect(isKnown(FRESH, "tent")).toBe(true);
    expect(isKnown(FRESH, "mantle")).toBe(false);
    expect(isKnown({ ...FRESH, embers: 13 }, "mantle")).toBe(true);
    expect(isKnown({ ...FRESH, embers: 99 }, "opal")).toBe(false);
  });
});

describe("新手引导", () => {
  const start = stateIn(room(), { ...STANDARD_PACK });

  it("开局教移动，照做之后收起，不再重复", () => {
    const tip = nextTip(start, [])!;
    expect(tip.id).toBe("move");
    expect(tipDone(tip, start)).toBe(false);
    expect(tipDone(tip, { ...start, steps: 3 })).toBe(true);
    expect(nextTip(start, ["move"])).toBeNull();
  });

  it("缺水、饿了、累了时先教怎么补", () => {
    const low = (patch: Partial<GameState["stats"]>) => nextTip({ ...start, steps: 50, stats: { ...start.stats, ...patch } }, [])?.id;
    expect(low({ water: 50 })).toBe("drink");
    expect(low({ food: 50 })).toBe("eat");
    expect(low({ strength: 40 })).toBe("camp");
    expect(low({ water: 50, food: 50 })).toBe("drink");
  });

  it("没有东西可用时不出这条提示", () => {
    expect(nextTip({ ...stateIn(room()), steps: 50, stats: { food: 50, water: 50, strength: 90, spirit: 90 } }, ["stats", "oil", "move"])).toBeNull();
  });

  it("提示的编号不重复；开关和进度会记住", () => {
    expect(new Set(TIP_IDS).size).toBe(TIP_IDS.length);
    const store = memory();
    expect(loadGuide(store)).toEqual({ off: false, done: [] });
    saveGuide(store, { off: true, done: ["move"] });
    expect(loadGuide(store)).toEqual({ off: true, done: ["move"] });
  });
});

it("解锁顺序里的洞窟都存在", () => {
  for (const u of UNLOCKS) expect(u.item ? ITEMS[u.item] : CAVES[u.cave!]).toBeDefined();
});
