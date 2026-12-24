import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cuesOf } from "../src/audio/cues";
import { SOUNDS } from "../src/audio/sounds";
import { makeFloor } from "../src/core/floors";
import { newGame, step } from "../src/core/game";
import { CELLS, flood } from "../src/core/grid";
import { allot, canTake, combineAtHub, currentChapter, depart, isOpen, nextScene, NEW_STORY, pointsLeft, reportOf, settleTrip, spent, trimPack, type Story } from "../src/core/journey";
import { dress } from "../src/core/equip";
import { BASE, rulesFor } from "../src/core/rules";
import type { GameState } from "../src/core/types";
import { ALL_ITEM_IDS, emptyBag, ITEMS, makeBag, STANDARD_PACK, type ItemId } from "../src/data/items";
import { kindOf, RECIPES, SUPPLY_IDS, TRAITS } from "../src/data/recipes";
import { CHAPTER_IDS, CHAPTERS, SPOT_IDS, SPOTS, type ChapterId } from "../src/data/story";
import { SCENE_IDS, SCENES } from "../src/data/scenes";
import { ATTR_IDS, ATTR_MAX, NO_ATTRS } from "../src/data/story-rules";
import { eraseStory, finishTrip, loadStory, saveStory, saveTrip, STORY_BROKEN_KEY, STORY_KEY, STORY_RUN_KEY, STORY_VERSION } from "../src/save/story";
import { loadProfile, loadRun, saveRun } from "../src/save/save";
import { nextTip } from "../src/ui/guide";
import { describe as describeEvent } from "../src/ui/messages";
import { playStory } from "../tools/story-bot";
import { PACKS } from "../tools/packs";
import { memory, room, stateIn } from "./helpers";

const NIGHT = { ...PACKS.守夜包, grapple: 1 };
const AFTER: Story = { ...NEW_STORY, cleared: ["prologue"], points: 1, stash: { grapple: 1 }, scenes: ["opening"] };
const floorsOf = (chapter: ChapterId) => {
  const run = depart({ ...AFTER, cleared: [...CHAPTER_IDS] }, chapter, emptyBag(), "map", 1);
  return CHAPTERS[chapter].layers.map((_, i) => makeFloor(run, i + 1));
};
const inStory = (bag: Partial<Record<ItemId, number>>, patch: Partial<GameState> = {}, spots: { id: (typeof SPOT_IDS)[number]; pos: number }[] = []) => {
  const base = stateIn(room({ spots }), bag, patch);
  return { ...base, story: { chapter: "prologue" as const, attrs: NO_ATTRS, taken: {}, recipes: [], done: [], maps: [], lost: null, worn: dress(base.bag) } };
};

/** 拼出它要用的全部素材，和要会的每一种拼法。 */
const rawsOf = (item: ItemId): ItemId[] => {
  const r = RECIPES.find((o) => o.id === item);
  return r ? [...rawsOf(r.a), ...rawsOf(r.b)] : [item];
};
const stepsOf = (item: ItemId): ItemId[] => {
  const r = RECIPES.find((o) => o.id === item);
  return r ? [item, ...stepsOf(r.a), ...stepsOf(r.b)] : [];
};

describe("拼合", () => {
  it("39 个配方都能从基础物资、洞里捡得到的和鲁大给的东西拼出来", () => {
    expect(RECIPES).toHaveLength(39);
    const have = new Set<ItemId>([...SUPPLY_IDS, "emptyBag"]);
    for (const c of CHAPTER_IDS) for (const f of floorsOf(c)) for (const p of f.piles) have.add(p.item);
    for (const id of SCENE_IDS) for (const item of Object.keys(SCENES[id].gives ?? {}) as ItemId[]) have.add(item);
    for (let i = 0; i < RECIPES.length; i++) for (const r of RECIPES) if (have.has(r.a) && have.has(r.b)) have.add(r.id);
    expect(RECIPES.filter((r) => !have.has(r.id)).map((r) => r.id)).toEqual([]);
  });

  it("成品不比原料重，不会越拼越多，也绕不回自己", () => {
    const depth = (id: ItemId, path: ItemId[] = []): number => {
      expect(path).not.toContain(id);
      const r = RECIPES.find((o) => o.id === id);
      return r ? 1 + Math.max(depth(r.a, [...path, id]), depth(r.b, [...path, id])) : 0;
    };
    for (const r of RECIPES) {
      expect(ITEMS[r.id].weight, r.id).toBeLessThanOrEqual(ITEMS[r.a].weight + ITEMS[r.b].weight + 1e-9);
      expect(depth(r.id)).toBeLessThanOrEqual(4);
      expect(TRAITS[r.a] && TRAITS[r.b], `${r.id} 的线索`).toBeTruthy();
    }
    const pairs = RECIPES.map((r) => [r.a, r.b].sort().join());
    expect(new Set(pairs).size).toBe(pairs.length);
  });

  it("在洞里拼花 1 回合；拼不成什么都不少，也不花回合", () => {
    const s = inStory({ rope: 1, iron: 1, wood: 1 });
    const failed = step(s, { type: "combine", a: "rope", b: "wood" });
    expect(failed.state).toBe(s);
    expect(failed.events).toEqual([{ type: "rejected", reason: "noBlend" }]);
    const made = step(s, { type: "combine", a: "iron", b: "rope" }).state;
    expect(made.bag).toMatchObject({ rope: 0, iron: 0, grapple: 1, wood: 1 });
    expect(made.turns).toBe(s.turns + 1);
    expect(made.story!.recipes).toEqual(["grapple"]);
  });

  it("要用火的配方在洞里得有篝火；火塘里总有火，基础物资不限量", () => {
    const s = inStory({ ration: 1, glowcap: 1 });
    expect(step(s, { type: "combine", a: "ration", b: "glowcap" }).events).toEqual([{ type: "rejected", reason: "needFire" }]);
    const made = combineAtHub({ ...NEW_STORY, stash: { glowcap: 1 } }, "ration", "glowcap");
    expect(made).toMatchObject({ item: "soup", first: true, story: { stash: { soup: 1 }, recipes: ["soup"] } });
    expect(combineAtHub(NEW_STORY, "ration", "glowcap")).toBe("noItem");
    expect(combineAtHub({ ...NEW_STORY, stash: { rope: 1, iron: 1 } }, "rope", "rope")).toBe("noItem");
  });
});

describe("固定地图", () => {
  it("没有变过：玩家画过的地图和掉的包都靠它对上", () => {
    const print = (chapter: ChapterId) =>
      floorsOf(chapter).map((f) => {
        const text = JSON.stringify([f.tiles, f.up, f.down, f.piles, f.spots!.filter((o) => o.id !== "echo-page"), f.springs, f.sites, f.hazards.map((h) => h.cells)]);
        let hash = 0x811c9dc5;
        for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
        return (hash >>> 0).toString(16);
      });
    expect(Object.fromEntries(CHAPTER_IDS.map((c) => [c, print(c)]))).toMatchInlineSnapshot(`
      {
        "echo": [
          "703fc2a3",
          "d0ce2c89",
          "cc399ca8",
        ],
        "heart": [
          "6b5e47e2",
          "da55cf19",
        ],
        "hot": [
          "5a6694b8",
          "831234e9",
          "c53622e2",
        ],
        "ice": [
          "fe49ae4f",
          "d334ee69",
          "86962906",
        ],
        "prologue": [
          "164453e1",
        ],
        "rift": [
          "8e14886d",
          "4b0b1ed6",
          "49d39d6e",
        ],
      }
    `);
  });

  it("每个地点都走得到；过关卡的工具，材料和拼法在关卡之前都拿得到", () => {
    const known = new Set<string>();
    for (const c of CHAPTER_IDS) {
      for (const id of SCENE_IDS) if (id.startsWith(c) && SCENES[id].teaches) known.add(SCENES[id].teaches);
      const got: ItemId[] = [];
      for (const id of SCENE_IDS) if (id.startsWith(`${c}-`)) got.push(...(Object.entries(SCENES[id].gives ?? {}) as [ItemId, number][]).flatMap(([item, n]) => Array<ItemId>(n).fill(item)));
      let gates = 0;
      for (const f of floorsOf(c)) {
        const gate = f.spots!.find((o) => CHAPTERS[c].layers.some((l) => l.spots.some((s) => s.id === o.id && s.at === "goal")) && SPOTS[o.id].needs);
        const before = flood(f.up, (p) => f.tiles[p] !== "#" && p !== gate?.pos);
        const all = flood(f.up, (p) => f.tiles[p] !== "#");
        got.push(...f.piles.filter((p) => before.order.includes(p.pos)).map((p) => p.item));
        for (const o of [...f.spots!, ...f.piles]) expect(all.order).toContain(o.pos);
        for (const o of f.spots!) if (before.order.includes(o.pos) && SPOTS[o.id].teaches) known.add(SPOTS[o.id].teaches!);
        if (!gate) continue;
        gates++;
        expect(gate.pos).toBe(f.down ?? f.spots!.find((o) => o.id === CHAPTERS[c].goal)!.pos);
        const tool = SPOTS[gate.id].needs![0];
        const parts = rawsOf(tool);
        for (const raw of new Set(parts.filter((i) => kindOf(i) !== "supply"))) expect(got.filter((i) => i === raw).length, `${gate.id} 之前的${ITEMS[raw].name}`).toBeGreaterThanOrEqual(parts.filter((p) => p === raw).length);
        for (const r of stepsOf(tool)) expect([...known], `${gate.id} 之前要会拼${ITEMS[r].name}`).toContain(r);
      }
      expect(gates).toBe(1);
    }
  });

  it("画过的地图下次还在", () => {
    const first = depart(NEW_STORY, "prologue", emptyBag(), "a", 1);
    const back = settleTrip(NEW_STORY, { ...first, status: "escaped" });
    const again = depart(back, "prologue", emptyBag(), "b", 2);
    const seen = (s: GameState) => s.floors[0].seen.reduce((n, v) => n + v, 0);
    expect(seen(first)).toBeGreaterThan(0);
    expect(seen(again)).toBeGreaterThanOrEqual(seen(first));
  });
});

describe("文字", () => {
  it("字条每页不超过 60 字、最多 4 页，对话不超过 60 字", () => {
    for (const id of SPOT_IDS) {
      expect(SPOTS[id].pages.length).toBeLessThanOrEqual(4);
      for (const p of [...SPOTS[id].pages, ...(SPOTS[id].also ? [SPOTS[id].also.page] : [])]) expect(p.length, p).toBeLessThanOrEqual(60);
    }
    for (const id of SCENE_IDS) {
      const { lines, choice, recall, after = [] } = SCENES[id];
      expect(lines.length).toBeLessThanOrEqual(4);
      for (const [, text] of [...lines, ...after, ...Object.values(recall?.lines ?? {}).flat(), ...(choice?.coda ?? []), ...(choice?.options.flatMap((o) => o.lines) ?? [])]) expect(text.length, text).toBeLessThanOrEqual(60);
    }
  });

  it("按进度一段段放，放过的不再放", () => {
    expect(nextScene(NEW_STORY)).toBe("opening");
    expect(nextScene({ ...NEW_STORY, scenes: ["opening"] })).toBeNull();
    const after = { ...NEW_STORY, scenes: ["opening" as const], cleared: ["prologue" as const] };
    expect(nextScene(after)).toBe("prologue-done");
    expect(nextScene({ ...after, scenes: ["opening", "prologue-done"] })).toBe("echo-open");
  });
});

describe("属性", () => {
  it("没点数加不上，能退，到顶为止；全是 0 时除了衣服不叠加，数值与肉鸽一样", () => {
    expect(allot(NEW_STORY, "leg", 1)).toBe(NEW_STORY);
    const one = allot({ ...NEW_STORY, points: 1 }, "leg", 1);
    expect([one.attrs.leg, pointsLeft(one)]).toEqual([1, 0]);
    expect(allot(one, "body", 1)).toBe(one);
    expect(allot(allot(one, "leg", -1), "body", 1).attrs).toEqual({ ...NO_ATTRS, body: 1 });
    const full = { ...NEW_STORY, points: 99, attrs: { ...NO_ATTRS, leg: ATTR_MAX } };
    expect(allot(full, "leg", 1)).toBe(full);
    expect(rulesFor(NO_ATTRS, STANDARD_PACK)).toEqual({ ...BASE, oneCoat: true });
    for (const id of ATTR_IDS) expect(rulesFor({ ...NO_ATTRS, [id]: 1 }, STANDARD_PACK)).not.toEqual(BASE);
  });
});

describe("一趟的结算", () => {
  const start = depart({ ...NEW_STORY, stash: { grapple: 1, moss: 2 } }, "prologue", makeBag({ water: 2, grapple: 1, moss: 1 }), "t1", 1);
  const story: Story = { ...NEW_STORY, stash: { grapple: 1, moss: 2 } };
  const carrying = { ...start, bag: makeBag({ water: 1, grapple: 1, moss: 1, iron: 2, lens: 1, notebook: 1 }) };

  it("活着带回目标：东西入库、得 1 点、开下一章；重复结算不变", () => {
    const done = settleTrip(story, { ...carrying, status: "escaped" });
    expect(done).toMatchObject({ stash: { grapple: 1, moss: 2, iron: 2, lens: 1 }, points: 1, cleared: ["prologue"], lost: null, trips: 1, falls: 0 });
    expect(settleTrip(done, { ...carrying, status: "escaped" })).toBe(done);
    expect(isOpen(done, "echo") && !isOpen(story, "echo")).toBe(true);
    expect(currentChapter(done)).toBe("echo");
  });

  it("倒下：出发时带的和装备都留着，只掉这一趟捡的，不得点数", () => {
    const fell: GameState = { ...carrying, status: "dead", causes: ["spirit"] };
    const after = settleTrip(story, fell);
    expect(after.stash).toEqual({ grapple: 1, moss: 2, lens: 1 });
    expect(after).toMatchObject({ points: 0, cleared: [], falls: 1, lost: { chapter: "prologue", layer: 1, items: { iron: 2, notebook: 1 } } });
    expect(reportOf(story, fell)).toMatchObject({ gained: { lens: 1 }, dropped: { iron: 2, notebook: 1 }, buried: false });

    // 回去捡：走到原地能拿回全部。
    const back = depart(after, "prologue", makeBag({ water: 1 }), "t2", 2);
    const spot = back.floors[0].spots!.find((o) => o.id === "lost")!;
    const got = step({ ...back, pos: spot.pos }, { type: "visit" });
    expect(got.events[0]).toEqual({ type: "recovered", items: after.lost!.items });
    expect(got.state.bag).toMatchObject({ iron: 2, notebook: 1 });
    expect(settleTrip(after, { ...got.state, status: "escaped" })).toMatchObject({ lost: null, points: 1, stash: { iron: 2 } });
  });

  it("两手空空再倒下，旧包还在；又捡了东西才会换成新包", () => {
    const fell = settleTrip(story, { ...carrying, status: "dead" });
    const next = depart(fell, "prologue", emptyBag(), "t3", 3);
    expect(settleTrip(fell, { ...next, status: "dead" }).lost).toEqual(fell.lost);
    const richer: GameState = { ...next, status: "dead", bag: makeBag({ rope: 1 }) };
    expect(settleTrip(fell, richer).lost!.items).toEqual({ rope: 1 });
    expect(reportOf(fell, richer).buried).toBe(true);
  });

  it("基础物资每趟随便带，仓库里没有的带不了", () => {
    expect(canTake(NEW_STORY, STANDARD_PACK)).toBe(true);
    expect(canTake(NEW_STORY, makeBag({ grapple: 1 }))).toBe(false);
    expect(trimPack(NEW_STORY, makeBag({ water: 2, grapple: 1 }))).toEqual(makeBag({ water: 2 }));
    expect(ALL_ITEM_IDS.filter((id) => kindOf(id) === "key")).toEqual(["notebook", "rubbing", "pageOne", "pageTwo", "toolbox", "brokenLamp", "pageThree", "letter", "tag"]);
  });
});

describe("故事存档", () => {
  const trip = depart(AFTER, "echo", NIGHT, "trip", 5);

  it("进度和走到一半的一趟都原样读回，写着版本号；和肉鸽互不影响", () => {
    const store = memory();
    const rogue = newGame(3, "limestone", STANDARD_PACK, "rogue");
    saveRun(store, rogue);
    saveStory(store, AFTER);
    saveTrip(store, trip);
    expect(loadStory(store)).toEqual({ story: { ...AFTER, pack: { ...emptyBag(), ...AFTER.pack } }, run: trip, issue: null });
    for (const key of [STORY_KEY, STORY_RUN_KEY]) expect(JSON.parse(store.data.get(key)!).version).toBe(STORY_VERSION);
    expect(loadRun(store)).toEqual({ run: rogue, broken: false });
    finishTrip(store, AFTER, { ...trip, status: "dead" });
    expect(store.data.has(STORY_RUN_KEY)).toBe(false);
    expect(loadProfile(store).runs).toBe(0);
    eraseStory(store);
    expect(loadStory(store).story).toBe(NEW_STORY);
    expect(loadRun(store).run).toEqual(rogue);
  });

  it("结算后没来得及删的一趟，不会再结算一次", () => {
    const store = memory();
    const after = settleTrip(AFTER, { ...trip, status: "dead" });
    saveStory(store, after);
    saveTrip(store, trip);
    expect(loadStory(store)).toMatchObject({ run: null, issue: null, story: { trips: 1 } });
  });

  it("来自更新版本的存档：不读也不改", () => {
    const store = memory();
    const text = JSON.stringify({ version: STORY_VERSION + 1, value: { anything: 1 } });
    store.setItem(STORY_KEY, text);
    expect(loadStory(store).issue).toBe("newer");
    expect(store.data.get(STORY_KEY)).toBe(text);
  });

  it("读不出来的存档留一份原件；只坏了那一趟时，火塘里的东西不少", () => {
    const store = memory();
    store.setItem(STORY_KEY, "{oops");
    expect(loadStory(store)).toMatchObject({ issue: "broken", run: null });
    expect(store.data.get(STORY_BROKEN_KEY)).toBe("{oops");
    saveStory(store, AFTER);
    store.setItem(STORY_RUN_KEY, JSON.stringify({ version: 1, value: { ...trip, pos: CELLS + 9 } }));
    expect(loadStory(store)).toMatchObject({ issue: "brokenRun", story: { points: 1, stash: { grapple: 1 } } });
    for (const bad of [{ points: 0, attrs: { ...NO_ATTRS, leg: 1 } }, { stash: { sword: 1 } }, { maps: { echo: ["zz"] } }, { cleared: ["finale"] }]) {
      saveStory(store, { ...AFTER, ...bad } as Story);
      expect(loadStory(store).issue).toBe("broken");
    }
  });

  it("各版本在浏览器里玩出来的真实存档都读得出来，能接着玩", () => {
    const dir = new URL("./fixtures/saves/", import.meta.url);
    const names = readdirSync(dir).filter((n) => n.startsWith("story-v"));
    expect(names.length).toBeGreaterThanOrEqual(3);
    for (const v of [1, 2, 3, 4, 5, 6]) expect(names.some((n) => n.startsWith(`story-v${v}-`)), `第 ${v} 版的样本`).toBe(true);
    for (const name of names) {
      const store = memory();
      for (const [k, v] of Object.entries(JSON.parse(readFileSync(new URL(name, dir), "utf8")) as Record<string, string>)) store.setItem(k, v);
      const { story, run, issue } = loadStory(store);
      expect(issue, name).toBeNull();
      expect(story.trips, name).toBeGreaterThan(0);
      expect(spent(story.attrs)).toBeLessThanOrEqual(story.points);
      if (run) expect(step(run, { type: "wait" }).state.turns).toBe(run.turns + 1);
      else expect(depart(story, currentChapter(story), trimPack(story, story.pack), "next", 1).status).toBe("exploring");
    }
  });
});

describe("走完整章", () => {
  it("肉鸽里没有拼合和地点", () => {
    const s = newGame(1, "limestone", STANDARD_PACK);
    expect(step(s, { type: "combine", a: "rope", b: "iron" }).events[0]).toMatchObject({ type: "rejected" });
    expect(step(s, { type: "visit" }).events[0]).toMatchObject({ type: "rejected" });
  });

  it("序章总能走完；第一章的生还率落在计划范围，不加点也过得去", () => {
    const rate = (story: Story, chapter: ChapterId, bag = NIGHT) => {
      const games = Array.from({ length: 200 }, (_, i) => playStory(story, chapter, bag, (i + 1) * 7919, { loot: i % 2 === 1 }, 0.06).state);
      return games.filter((s) => s.status === "escaped" && s.bag[CHAPTERS[chapter].item] > 0).length / games.length;
    };
    expect(rate(NEW_STORY, "prologue", STANDARD_PACK)).toBeGreaterThanOrEqual(0.98);
    const expected = rate({ ...AFTER, attrs: { ...NO_ATTRS, nerve: 1 } }, "echo");
    expect(expected).toBeGreaterThanOrEqual(0.75);
    expect(expected).toBeLessThanOrEqual(0.93);
    expect(rate(AFTER, "echo")).toBeGreaterThan(0.45);
  }, 240_000);

  it("一路上每件事都有话说，拼合、读字条和过断崖都有声音，引导不提遗物", () => {
    const heard = new Set<string>();
    for (const [story, chapter, bag] of [
      [NEW_STORY, "prologue", STANDARD_PACK],
      [AFTER, "echo", { ...NIGHT, grapple: 0 }],
    ] as const) {
      const { actions } = playStory(story, chapter, bag, 11);
      let state = depart(story, chapter, bag, "bot-11", 11);
      for (const action of actions) {
        const next = step(state, action);
        for (const e of next.events) if (!["moved", "died", "escaped", "phantom", "phantomGone"].includes(e.type)) expect(describeEvent(e)?.text ?? "", e.type).not.toMatch(/undefined|遗物/);
        for (const c of cuesOf(state, next.state, next.events)) {
          expect(c.id in SOUNDS, c.id).toBe(true);
          heard.add(c.id);
        }
        expect(nextTip(next.state, [])?.text ?? "").not.toMatch(/遗物|算分/);
        state = next.state;
      }
    }
    for (const id of ["craft", "page", "hook"]) expect(heard).toContain(id);
  });
});
