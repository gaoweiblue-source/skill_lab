import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cuesOf } from "../src/audio/cues";
import { SOUNDS } from "../src/audio/sounds";
import { bagSlots, gearWarmth } from "../src/core/bag";
import { dress, nextTiers } from "../src/core/equip";
import { at } from "../src/core/grid";
import { caveOf, feltTemp, lampLit, step } from "../src/core/game";
import { blockOf, endingLacks, pagesOf } from "../src/core/spots";
import { contextOf } from "../src/core/state";
import { allot, canTake, combineAtHub, currentChapter, depart, hasSplitter, hear, isOpen, nextScene, NEW_STORY, partsOf, reportOf, settleTrip, splitAtHub, trimPack, type Story } from "../src/core/journey";
import { makeFloor } from "../src/core/floors";
import { effectOf } from "../src/core/sites";
import { rulesOf } from "../src/core/rules";
import type { Beast, GameState, Site, Spot } from "../src/core/types";
import type { Worn } from "../src/data/equipment";
import { ALL_ITEM_IDS, ITEMS, makeBag, STANDARD_PACK, type Bag, type ItemId } from "../src/data/items";
import { kindOf, RECIPES, SUPPLY_IDS } from "../src/data/recipes";
import { linesOf, SCENE_IDS, SCENES } from "../src/data/scenes";
import { SITES } from "../src/data/sites";
import { CHAPTER_IDS, CHAPTERS, ENDING_IDS, ENDINGS, sidesOf, SPOTS, type ChapterId, type EndingId, type SpotId } from "../src/data/story";
import { ATTR_MAX, GEAR, NO_ATTRS } from "../src/data/story-rules";
import { loadStory, saveStory, saveTrip, STORY_KEY, STORY_RUN_KEY, STORY_VERSION } from "../src/save/story";
import { nextTip } from "../src/ui/guide";
import { describe as describeEvent } from "../src/ui/messages";
import { playStory, type StoryBotOptions } from "../tools/story-bot";
import { HEART_PACK, HOT_PACK, ICE_PACK, RIFT_PACK, storyAt, TAKE_PACK } from "../tools/story-packs";
import { memory, room, stateIn } from "./helpers";

const inStory = (bag: Partial<Bag>, patch: { floor?: Parameters<typeof room>[0]; run?: Partial<GameState>; chapter?: ChapterId } = {}): GameState => {
  const base = stateIn(room({ spots: [], ...patch.floor }), bag, patch.run);
  return { ...base, story: { chapter: patch.chapter ?? "ice", attrs: NO_ATTRS, taken: {}, recipes: [], done: [], maps: [], lost: null, worn: dress(base.bag) } };
};
const crawler = (pos: number, mood: Beast["mood"] = "calm"): Beast => ({ kind: "crawler", pos, home: pos, mood, timer: 0, spotted: true });
const HERE = at(5, 5);

describe("新装备的作用", () => {
  it("几件衣服只算最合适的一件，肉鸽里照旧叠加", () => {
    const both = makeBag({ cloak: 1, mantle: 1 });
    expect([gearWarmth(both, -10, true), gearWarmth(both, 40, true)]).toEqual([6, -3]);
    expect(gearWarmth(both, -10, false)).toBe(3);
    for (const temp of [-12, 14, 44]) for (const id of ["cloak", "mantle"] as const) expect(gearWarmth(makeBag({ [id]: 1 }), temp, true)).toBe(gearWarmth(makeBag({ [id]: 1 }), temp, false));
  });

  it("骨镐凿冰门：没有镐过不去，力量不够不让凿，凿开花 6 点力量、镐还在", () => {
    const spots: Spot[] = [{ id: "ice-door", pos: HERE }];
    expect(step(inStory({}, { floor: { spots } }), { type: "visit" }).events[0]).toEqual({ type: "rejected", reason: "needTool" });
    const weak = inStory({ pick: 1 }, { floor: { spots }, run: { stats: { food: 90, water: 90, strength: GEAR.pickEffort, spirit: 90 } } });
    expect(step(weak, { type: "visit" }).events[0]).toEqual({ type: "rejected", reason: "tooWeak" });
    const s = inStory({ pick: 1 }, { floor: { spots } });
    const open = step(s, { type: "visit" }).state;
    expect(open.stats.strength).toBeCloseTo(100 - GEAR.pickEffort, 0);
    expect(open.bag.pick).toBe(1);
    expect(open.story!.done).toEqual(["ice-door"]);
  });

  it("爆破筒炸开碎石堆，用掉一个", () => {
    const s = inStory({ blast: 2 }, { floor: { spots: [{ id: "hot-rubble", pos: HERE }] }, chapter: "hot" });
    const open = step(s, { type: "visit" }).state;
    expect(open.bag.blast).toBe(1);
    expect(open.story!.done).toEqual(["hot-rubble"]);
  });

  it("熏包赶走 5 格内的野兽，不耗灯油；附近没有就不浪费", () => {
    const s = inStory({ smoke: 1, lamp: 1, oil: 1 }, { floor: { beasts: [crawler(at(8, 5), "alert")] } });
    const used = step(s, { type: "use", item: "smoke" });
    expect(used.events).toContainEqual({ type: "smoked", count: 1 });
    expect(used.state.floors[0].beasts[0].mood).toBe("scared");
    expect(used.state.bag).toEqual({ ...step(s, { type: "wait" }).state.bag, smoke: 0 });
    const far = inStory({ smoke: 1 }, { floor: { beasts: [crawler(at(18, 9), "alert")] } });
    expect(step(far, { type: "use", item: "smoke" })).toEqual({ state: far, events: [{ type: "rejected", reason: "noBeast" }] });
  });

  it("安魂香让这一层的野兽睡下，踩着走也没事；离开这层就失效", () => {
    let s = inStory({ incense: 1 }, { floor: { beasts: [crawler(at(7, 5), "alert")] } });
    s = step(s, { type: "use", item: "incense" }).state;
    expect(s.floors[0].hushed).toBe(true);
    for (let i = 0; i < 3; i++) {
      const next = step(s, { type: "move", dx: 1, dy: 0 });
      expect(next.events.filter((e) => ["hurt", "roused"].includes(e.type))).toEqual([]);
      s = next.state;
    }
    expect(s.pos).toBe(at(8, 5));
    const trip = depart(storyAt("ice"), "ice", makeBag({ incense: 0 }), "hush", 1);
    const down = trip.floors[0].down!;
    const below = step({ ...trip, pos: down, floors: [{ ...trip.floors[0], hushed: true }] }, { type: "interact" }).state;
    expect(below.layer).toBe(2);
    expect(below.floors[0].hushed).toBeFalsy();
  });

  it("祭钱串：翻背包不掉精神；护身符：精神低于 15 才有幻觉", () => {
    const site: Site = { kind: "pack", pos: HERE, done: [], loot: [{ item: "coin", count: 2 }] };
    const search = (bag: Partial<Bag>) => step(inStory(bag, { floor: { sites: [site] } }), { type: "choose", option: "search" }).state.stats.spirit;
    expect(search({ offering: 1 }) - search({})).toBeCloseTo(8, 5);
    const option = SITES.pack.options.find((o) => o.id === "search")!;
    expect(effectOf(inStory({ offering: 1 }), option)).toEqual({});
    expect([rulesOf(inStory({})).phantomBelow, rulesOf(inStory({ charm: 1 })).phantomBelow]).toEqual([25, 15]);
  });

  it("双层帐恢复更多，用完次数也不会坏；帐篷用完就没了", () => {
    const rest = (bag: Partial<Bag>, uses: number) => {
      const s = inStory(bag, { run: { tentUses: uses, stats: { food: 90, water: 90, strength: 30, spirit: 30 } } });
      return step(s, { type: "camp", tent: true, fire: false }).state;
    };
    const [warm, plain] = [rest({ warmTent: 1 }, 1), rest({ tent: 1 }, 1)];
    expect(warm.stats.strength).toBeGreaterThan(plain.stats.strength);
    expect(warm.stats.spirit).toBeGreaterThan(plain.stats.spirit);
    expect([warm.bag.warmTent, plain.bag.tent]).toEqual([1, 0]);
  });

  it("冰镇水袋喝完留下空袋，和水袋叠在一起放；清心茶只加精神", () => {
    const thirsty = { food: 90, water: 40, strength: 90, spirit: 40 };
    const drunk = step(inStory({ coldWater: 1 }, { run: { stats: thirsty } }), { type: "use", item: "coldWater" }).state;
    expect(drunk.bag).toMatchObject({ coldWater: 0, emptyBag: 1 });
    expect(drunk.stats.water).toBeGreaterThan(70);
    expect(drunk.stats.spirit).toBeGreaterThan(50);
    expect(bagSlots(makeBag({ water: 1, coldWater: 1 }))).toBe(1);
    const tea = step(inStory({ clearTea: 1 }, { run: { stats: thirsty } }), { type: "use", item: "clearTea" }).state;
    expect(tea.stats.spirit).toBeGreaterThan(70);
    expect(tea.stats.water).toBeGreaterThan(38);
  });

  it("剧情物品丢不掉", () => {
    const s = inStory({ luda: 1, toolbox: 1 });
    for (const item of ["luda", "toolbox"] as const) expect(step(s, { type: "drop", item }).events).toEqual([{ type: "rejected", reason: "plotItem" }]);
  });
});

describe("鲁大拆装备", () => {
  const home: Story = { ...storyAt("hot"), stash: { rig: 1, warmTent: 1, smoke: 1, iron: 1 } };

  it("第二章走完他才在；装备拆回原来两件，消耗品、素材和没有的拆不了", () => {
    expect([hasSplitter(storyAt("ice")), hasSplitter(home)]).toEqual([false, true]);
    expect(splitAtHub({ ...storyAt("ice"), stash: { rig: 1 } }, "rig")).toBe("noBlend");
    expect(splitAtHub(home, "rig")).toMatchObject({ stash: { grapple: 1, strap: 1, warmTent: 1, smoke: 1, iron: 1 } });
    // 帐篷本来就不限量，只还兽皮。
    expect((splitAtHub(home, "warmTent") as Story).stash).toEqual({ rig: 1, hide: 1, smoke: 1, iron: 1 });
    expect(splitAtHub(home, "smoke")).toBe("noBlend");
    expect(splitAtHub(home, "iron")).toBe("noBlend");
    expect(splitAtHub(home, "pick")).toBe("noItem");
    for (const r of RECIPES) expect(!!partsOf(r.id), r.id).toBe(kindOf(r.id) === "gear");
  });

  it("拼合和拆解来回倒腾，折算成素材的总量一件都不会多", () => {
    // 每样东西折成最原始的素材；不限量的基础物资不算。
    const worth = (item: ItemId): Partial<Record<ItemId, number>> => {
      const r = RECIPES.find((o) => o.id === item);
      if ((SUPPLY_IDS as readonly ItemId[]).includes(item) || item === "emptyBag") return {};
      if (!r) return { [item]: 1 };
      const [a, b] = [worth(r.a), worth(r.b)];
      return Object.fromEntries([...Object.keys(a), ...Object.keys(b)].map((k) => [k, (a[k as ItemId] ?? 0) + (b[k as ItemId] ?? 0)]));
    };
    const total = (s: Story) => {
      const sum: Partial<Record<ItemId, number>> = {};
      for (const id of ALL_ITEM_IDS) for (const [raw, n] of Object.entries(worth(id))) sum[raw as ItemId] = (sum[raw as ItemId] ?? 0) + n * (s.stash[id] ?? 0);
      return Object.fromEntries(Object.entries(sum).filter(([, n]) => n));
    };
    const raws = ALL_ITEM_IDS.filter((id) => kindOf(id) === "raw");
    const start: Story = { ...storyAt("hot"), stash: Object.fromEntries(raws.map((id) => [id, 6])) };
    const before = total(start);
    let seed = 1;
    const dice = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let round = 0; round < 20; round++) {
      let s = start;
      let [made, split] = [0, 0];
      for (let i = 0; i < 300; i++) {
        const r = RECIPES[dice(RECIPES.length)];
        if (dice(2)) {
          const result = combineAtHub(s, r.a, r.b);
          if (typeof result !== "string") [s, made] = [result.story, made + 1];
        } else {
          const result = splitAtHub(s, r.id);
          if (typeof result !== "string") [s, split] = [result, split + 1];
        }
        expect(total(s)).toEqual(before);
      }
      expect(made).toBeGreaterThan(10);
      expect(split).toBeGreaterThan(3);
    }
  });
});

describe("支线", () => {
  const story: Story = { ...storyAt("hot"), stash: { pick: 1, grapple: 1 } };
  const walkTo = (run: GameState, layer: number, id: SpotId): GameState => {
    let s = run;
    while (s.layer < layer) {
      s = { ...s, pos: s.floors[s.layer - 1].down! };
      s = { ...s, story: { ...s.story!, done: [...s.story!.done, ...s.floors[s.layer - 1].spots!.filter((o) => o.pos === s.pos).map((o) => o.id)] } };
      s = step(s, { type: "interact" }).state;
    }
    return { ...s, pos: s.floors[layer - 1].spots!.find((o) => o.id === id)!.pos };
  };
  const openRoom = (from: Story, id: string) => {
    const s = walkTo(depart(from, "echo", makeBag({ pick: 1 }), id, 1), 2, "echo-room");
    const open = step(s, { type: "visit" });
    return { open, got: step(open.state, { type: "visit" }) };
  };

  it("带着骨镐重返第一章：凿开侧室、拿到残页，活着带回得 1 点，只给一次", () => {
    expect(isOpen(story, "echo") && story.cleared.includes("echo")).toBe(true);
    const { open, got } = openRoom(story, "side-1");
    expect(open.state.story!.done).toContain("echo-room");
    expect(got.state.bag.pageOne).toBe(1);
    const home: GameState = { ...got.state, status: "escaped" };
    expect(reportOf(story, home)).toMatchObject({ cleared: false, sides: ["echo-page"], points: 1 });
    const after = settleTrip(story, home);
    expect(after.points).toBe(story.points + 1);
    expect(after.done).toEqual(expect.arrayContaining(["echo-room", "echo-page"]));
    // 再去一次：侧室开着，但什么也没有了，也不再给点数。
    const again = walkTo(depart(after, "echo", makeBag({ pick: 1 }), "side-2", 1), 2, "echo-room");
    expect(step(again, { type: "visit" }).events[0]).toMatchObject({ type: "rejected" });
    expect(settleTrip(after, { ...again, status: "escaped", bag: { ...again.bag, pageOne: 1 } }).points).toBe(after.points);
  });

  it("拿到残页后倒下：侧室开着，残页掉在包里，捡回来或重新拿都只算一次", () => {
    const { got } = openRoom(story, "fall-1");
    const fell = settleTrip(story, { ...got.state, status: "dead", causes: ["food"] });
    expect(fell.points).toBe(story.points);
    expect(fell.lost!.items.pageOne).toBe(1);
    const retake = walkTo(depart(fell, "echo", makeBag({}), "fall-2", 1), 2, "echo-page");
    const home = settleTrip(fell, { ...step(retake, { type: "visit" }).state, status: "escaped" });
    expect(home.points).toBe(story.points + 1);
    expect(home.lost).toBeNull();
  });

  it("每章的支线：侧室里的残页和工具箱；鲁大倒下时自己退回去，不掉在包里", () => {
    expect(CHAPTER_IDS.map(sidesOf)).toEqual([[], ["echo-page"], ["ice-box"], ["hot-page"], ["rift-niche"], ["heart-tag"]]);
    const run = depart(storyAt("ice"), "ice", makeBag({}), "carry", 1);
    const fell = settleTrip(storyAt("ice"), { ...run, status: "dead", bag: makeBag({ luda: 1, toolbox: 1, iron: 1 }) });
    expect(fell.lost!.items).toEqual({ toolbox: 1, iron: 1 });
    expect(fell.cleared).not.toContain("ice");
    const both = settleTrip(storyAt("ice"), { ...run, status: "escaped", bag: makeBag({ luda: 1, toolbox: 1 }) });
    expect(both.points).toBe(storyAt("ice").points + 2);
    expect(both.stash.luda ?? both.stash.toolbox).toBeUndefined();
  });
});

describe("对话", () => {
  it("听完才学会和收下，只给一次；有选择的，没选不算听完", () => {
    const s: Story = { ...storyAt("ice"), scenes: SCENE_IDS.slice(0, 4), stash: {}, recipes: [] };
    expect(nextScene(s)).toBe("ice-open");
    const heard = hear(s, "ice-open");
    expect(heard).toMatchObject({ stash: { hide: 2 }, recipes: ["cloak"] });
    expect(hear(heard, "ice-open")).toBe(heard);
    expect(combineAtHub(heard, "hide", "hide")).toMatchObject({ item: "cloak", story: { stash: { cloak: 1 } } });
    const end: Story = { ...storyAt("hot"), cleared: ["prologue", "echo", "ice", "hot"], scenes: SCENE_IDS.filter((id) => id !== "hot-done") };
    expect(nextScene(end)).toBe("hot-done");
    expect(hear(end, "hot-done")).toBe(end);
    expect(hear(end, "hot-done", "sing")).toBe(end);
    for (const o of SCENES["hot-done"].choice!.options) expect(hear(end, "hot-done", o.id).choices).toEqual({ "hot-done": o.id });
  });

  it("改披风之前会说清楚不能再当斗篷", () => {
    expect(RECIPES.find((r) => r.id === "mantle")!.note).toContain("斗篷");
    expect(SCENES["hot-open"].lines.some(([, text]) => text.includes("不能再当斗篷"))).toBe(true);
  });
});

describe("从第一版升级", () => {
  const load = (name: string) => {
    const store = memory();
    for (const [k, v] of Object.entries(JSON.parse(readFileSync(new URL(`./fixtures/saves/${name}`, import.meta.url), "utf8")) as Record<string, string>)) store.setItem(k, v);
    return { store, ...loadStory(store) };
  };

  it("停在第一章结束的存档：先放第二章的开场，再能走完第二章", () => {
    const { story, issue } = load("story-v1-echo-done.json");
    expect(issue).toBeNull();
    expect(nextScene(story)).toBe("ice-open");
    let next = hear(story, "ice-open");
    expect(currentChapter(next)).toBe("ice");
    next = (combineAtHub(next, "hide", "hide") as { story: Story }).story;
    next = { ...next, attrs: NO_ATTRS };
    next = allot(allot(next, "nerve", 1), "body", 1);
    const bag = trimPack(next, ICE_PACK);
    expect(bag.cloak).toBe(1);
    const wins = Array.from({ length: 12 }, (_, i) => playStory(next, "ice", bag, i + 1).state).filter((s) => s.status === "escaped" && s.bag.luda);
    expect(wins.length).toBeGreaterThan(6);
    const after = settleTrip(next, wins[0]);
    expect(after.cleared).toContain("ice");
    expect(isOpen(after, "hot") && hasSplitter(after)).toBe(true);
  });

  it("停在第一章半路的存档：侧室里补上了残页，画过的地图还在", () => {
    const { run, story } = load("story-v1-mid-echo.json");
    const second = run!.floors[1] ?? run!.floors[0];
    if (run!.floors[1]) {
      const [door, page] = (["echo-room", "echo-page"] as const).map((id) => second.spots!.find((o) => o.id === id)!);
      expect(page.pos).toBe(door.pos);
      expect(second.spots!.indexOf(page)).toBeGreaterThan(second.spots!.indexOf(door));
    }
    expect(story.choices).toEqual({});
  });

  it("第一版的存档写回去就是现在这一版，再读一遍不变", () => {
    for (const name of readdirSync(new URL("./fixtures/saves/", import.meta.url)).filter((n) => n.startsWith("story-v1"))) {
      const { store, story, run } = load(name);
      saveStory(store, story);
      if (run) saveTrip(store, run);
      for (const key of [STORY_KEY, ...(run ? [STORY_RUN_KEY] : [])]) expect(JSON.parse(store.data.get(key)!).version).toBe(STORY_VERSION);
      expect(loadStory(store)).toEqual({ story, run, issue: null });
    }
  });
});

describe("第二、三章走得完", () => {
  const rate = (chapter: "ice" | "hot", story: Story, bag: Bag, games = 150) =>
    Array.from({ length: games }, (_, i) => playStory(story, chapter, bag, (i + 1) * 7919, { loot: i % 2 === 1 }, 0.06).state).filter((s) => s.status === "escaped" && s.bag[CHAPTERS[chapter].item] > 0).length / games;

  it.each([
    ["ice", ICE_PACK, "cloak"],
    ["hot", HOT_PACK, "mantle"],
  ] as const)("%s：预期属性过得去，不加点也有机会，少了衣服明显更难", (chapter, bag, wear) => {
    const story = storyAt(chapter);
    expect(canTake(story, bag)).toBe(true);
    const expected = rate(chapter, story, bag);
    expect(expected).toBeGreaterThanOrEqual(0.7);
    // 穿戴不占背包格，第三章多出两格带水，比装备版之前宽松；上限按装备计划放到 98%。
    expect(expected).toBeLessThanOrEqual(chapter === "hot" ? 0.98 : 0.95);
    expect(rate(chapter, { ...story, attrs: NO_ATTRS }, bag)).toBeGreaterThan(0.4);
    expect(rate(chapter, story, { ...bag, [wear]: 0 })).toBeLessThan(expected - 0.05);
    expect(rate(chapter, { ...story, points: 16, attrs: { leg: ATTR_MAX, body: ATTR_MAX, nerve: ATTR_MAX, craft: ATTR_MAX } }, bag)).toBeGreaterThan(expected);
  }, 400_000);

  it("机器人能把两章的支线一起带回来；路上每件事都有话说、有声音", () => {
    const heard = new Set<string>();
    for (const [chapter, bag, sides] of [["ice", { ...ICE_PACK, ration: ICE_PACK.ration + 1 }, "toolbox"], ["hot", { ...HOT_PACK, pick: 1, water: HOT_PACK.water - 1 }, "pageTwo"]] as const) {
      const story: Story = { ...storyAt(chapter), stash: { ...storyAt(chapter).stash, pick: 1 } };
      const luck = Array.from({ length: 40 }, (_, i) => i + 1).find((n) => {
        const { state } = playStory(story, chapter, bag, n, { sides: true });
        return state.status === "escaped" && state.bag[sides] > 0 && state.bag[CHAPTERS[chapter].item] > 0;
      })!;
      expect(luck, chapter).toBeDefined();
      let state = depart(story, chapter, bag, `bot-${story.trips}-${luck}`, luck);
      for (const action of playStory(story, chapter, bag, luck, { sides: true }).actions) {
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
    for (const id of ["craft", "chip", "blast", "page"]) expect(heard).toContain(id);
  }, 120_000);

  it("名字、关卡文字和说明都写全了", () => {
    for (const id of Object.keys(SPOTS) as SpotId[]) if (SPOTS[id].needs) expect(SPOTS[id].needs!.length && SPOTS[id].lack && SPOTS[id].passed && SPOTS[id].act, id).toBeTruthy();
    for (const id of ALL_ITEM_IDS) expect(ITEMS[id].name && ITEMS[id].desc, id).toBeTruthy();
    expect(canTake(NEW_STORY, STANDARD_PACK)).toBe(true);
  });
});

describe("第四章", () => {
  const story = storyAt("rift");

  it("开场给老岑的灯和两张兽皮；说的话跟着上一章的选择变", () => {
    const at = (picked: string): Story => ({ ...story, stash: { mantle: 1 }, scenes: SCENE_IDS.slice(0, SCENE_IDS.indexOf("rift-open")), choices: { "hot-done": picked } });
    for (const picked of ["tell", "hide"]) {
      expect(nextScene(at(picked))).toBe("rift-open");
      expect(hear(at(picked), "rift-open").stash).toEqual({ mantle: 1, cenLamp: 1, hide: 2 });
    }
    for (const id of ["rift-open", "letter-done"] as const) {
      const [told, hid] = ["tell", "hide"].map((picked) => linesOf(id, { "hot-done": picked }));
      expect(told).not.toEqual(hid);
      expect(told.length).toBeGreaterThan(SCENES[id].lines.length);
      expect(linesOf(id, {})).toEqual(SCENES[id].lines);
    }
  });

  it("第三层从入口的冷一路变到目标处的热，别的层不受影响", () => {
    const run = depart(story, "rift", makeBag({}), "slope", 1);
    const floor = makeFloor(run, 3);
    const goal = floor.spots!.find((o) => o.id === "rift-cen")!.pos;
    expect(floor.temps[floor.up]).toBeLessThan(0);
    expect(floor.temps[goal]).toBeGreaterThan(34);
    expect(JSON.parse(JSON.stringify(floor.temps))).toEqual(floor.temps);
    expect(Math.max(...makeFloor(run, 1).temps)).toBeLessThan(0);
  });

  it("老岑的灯和不灭灯丢不掉；鲁大拆开还是那盏灯", () => {
    for (const item of ["cenLamp", "undying"] as const) expect(step(inStory({ [item]: 1 }), { type: "drop", item }).events).toEqual([{ type: "rejected", reason: "plotItem" }]);
    expect((splitAtHub({ ...story, stash: { undying: 1 } }, "undying") as Story).stash).toEqual({ cenLamp: 1, shade: 1 });
    const run = depart(story, "rift", makeBag({ cenLamp: 1 }), "fall", 1);
    expect(settleTrip(story, { ...run, status: "dead", causes: ["water"] }).stash.cenLamp).toBe(1);
    expect(settleTrip(story, { ...run, status: "dead", causes: ["water"], bag: makeBag({ undying: 1 }) }).stash).toMatchObject({ undying: 1 });
  });

  it("老岑的灯到手之前，装备页不提不灭灯", () => {
    const made = (...have: ItemId[]) => nextTiers("left", (id) => have.includes(id)).map((r) => r.id);
    expect(made("lamp", "pearl", "opal")).not.toContain("undying");
    expect(made("lamp", "cenLamp")).toContain("undying");
  });

  it("只有不灭灯过得了风口；拿在手里照 5 格，一瓶油烧四倍久", () => {
    const standing = (bag: Partial<Bag>) => inStory(bag, { floor: { spots: [{ id: "rift-wind", pos: at(5, 5) }] }, run: { pos: at(5, 5) }, chapter: "rift" });
    expect(step(standing({ everLamp: 1, cenLamp: 1 }), { type: "visit" }).events).toEqual([{ type: "rejected", reason: "needTool" }]);
    const passed = step(standing({ undying: 1, oil: 1 }), { type: "visit" }).state;
    expect(passed.story!.done).toContain("rift-wind");
    expect(passed.bag.undying).toBe(1);
    expect(rulesOf(passed)).toMatchObject({ sightLit: GEAR.minerSight, sightDark: GEAR.glowSight, oilSteps: 600 });
  });

  it("过风口的不灭灯要拿在手里或挂在灯盔上，点着、有油；差什么说什么", () => {
    const standing = (bag: Partial<Bag>, run: Partial<GameState> = {}) => inStory(bag, { floor: { spots: [{ id: "rift-wind", pos: at(5, 5) }] }, run: { pos: at(5, 5), ...run }, chapter: "rift" });
    const wearing = (s: GameState, worn: Worn): GameState => ({ ...s, story: { ...s.story!, worn } });
    const block = (s: GameState) => blockOf(s, SPOTS["rift-wind"]);
    const ready = standing({ undying: 1, oil: 1, lamp: 1, lampHelm: 1 });
    expect(block(standing({ cenLamp: 1 }))).toBe("tool");
    expect(block(wearing(ready, { left: "lamp", head: "lampHelm" }))).toBe("hold");
    expect(block(wearing(ready, { head: "lampHelm", hook: "undying" }))).toBeNull();
    expect(block({ ...ready, lampOn: false })).toBe("light");
    const dry = standing({ undying: 1 }, { lampFuel: 0 });
    expect(block(dry)).toBe("oil");
    for (const s of [wearing(ready, {}), { ...ready, lampOn: false }, dry]) expect(step(s, { type: "visit" }).events).toEqual([{ type: "rejected", reason: "needTool" }]);
    expect(step(step({ ...ready, lampOn: false }, { type: "toggleLamp" }).state, { type: "visit" }).state.story!.done).toContain("rift-wind");
  });

  it("洞里、火塘里拼出不灭灯都直接换到手上；备包跟着换，鲁大拆开后手上还有灯", () => {
    const parts = { cenLamp: 1, shade: 1 };
    const cave = inStory({ ...parts, lamp: 1 }, { chapter: "rift" });
    const made = step({ ...cave, story: { ...cave.story!, worn: { left: "lamp" } } }, { type: "combine", a: "cenLamp", b: "shade" }).state;
    expect([made.story!.worn.left, made.bag.lamp, made.bag.undying]).toEqual(["undying", 1, 1]);

    for (const [worn, pack] of [
      [{ left: "lamp" }, { lamp: 1, cenLamp: 1 }],
      [{}, { cenLamp: 1 }],
    ] as const) {
      const hub = (combineAtHub({ ...story, stash: parts, pack: makeBag(pack), worn }, "cenLamp", "shade") as { story: Story }).story;
      expect([hub.pack.undying, hub.pack.cenLamp, hub.pack.lamp]).toEqual([1, 0, 0]);
      expect(Object.values(hub.worn)).toContain("undying");
      const split = splitAtHub(hub, "undying") as Story;
      expect([split.pack.undying, split.pack.lamp, Object.values(split.worn)]).toEqual([0, 1, ["lamp"]]);
    }
  });

  it("第四版停在第三章结束的存档：直接放第四章开场，缝好斗篷就能带齐", () => {
    const store = memory();
    for (const [k, v] of Object.entries(JSON.parse(readFileSync(new URL("./fixtures/saves/story-v4-hot-done.json", import.meta.url), "utf8")) as Record<string, string>)) store.setItem(k, v);
    const { story: old, issue } = loadStory(store);
    expect(issue).toBeNull();
    expect([nextScene(old), currentChapter(old)]).toEqual(["rift-open", "rift"]);
    const sewn = (combineAtHub(hear(old, "rift-open"), "hide", "hide") as { story: Story }).story;
    expect(trimPack(sewn, RIFT_PACK)).toEqual(RIFT_PACK);
  });

  it("预期属性过得去，不加点也有机会，少带一件外衣明显更难", () => {
    const rate = (from: Story, bag: Bag, games = 150) =>
      Array.from({ length: games }, (_, i) => playStory(from, "rift", bag, (i + 1) * 7919, { loot: i % 2 === 1, swap: true, craft: ["waxBrick", "salve"] }, 0.06).state).filter((s) => s.status === "escaped" && s.bag.pageThree > 0).length / games;
    expect(canTake(story, RIFT_PACK)).toBe(true);
    const expected = rate(story, RIFT_PACK);
    expect(expected).toBeGreaterThanOrEqual(0.75);
    expect(expected).toBeLessThanOrEqual(0.95);
    expect(rate({ ...story, attrs: NO_ATTRS }, RIFT_PACK)).toBeGreaterThan(0.4);
    for (const coat of ["cloak", "mantle"] as const) expect(rate(story, { ...RIFT_PACK, [coat]: 0 }), coat).toBeLessThan(expected - 0.08);
  }, 400_000);

  it("机器人能把信也带回来；路上每件事都有话说、有声音", () => {
    const opts: StoryBotOptions = { sides: true, swap: true };
    const luck = Array.from({ length: 60 }, (_, i) => i + 1).find((n) => {
      const { state } = playStory(story, "rift", RIFT_PACK, n, opts);
      return state.status === "escaped" && state.bag.letter > 0 && state.bag.pageThree > 0;
    })!;
    expect(luck).toBeDefined();
    let state = depart(story, "rift", RIFT_PACK, "talk", luck);
    const heard = new Set<string>();
    for (const action of playStory(story, "rift", RIFT_PACK, luck, opts).actions) {
      const next = step(state, action);
      for (const e of next.events) if (!["moved", "died", "escaped", "phantom", "phantomGone"].includes(e.type)) expect(describeEvent(e)?.text ?? "", e.type).not.toMatch(/undefined|遗物/);
      for (const c of cuesOf(state, next.state, next.events)) heard.add(c.id);
      expect(nextTip(next.state, [])?.text ?? "").not.toMatch(/遗物|算分/);
      state = next.state;
    }
    for (const id of heard) expect(id in SOUNDS, id).toBe(true);
    for (const id of ["craft", "lampOn", "relic"]) expect(heard).toContain(id);
    expect(settleTrip(story, state).points).toBe(story.points + 2);
  }, 120_000);
});

describe("第五章", () => {
  const story = storyAt("heart");
  /** 站在火心前，第一层也已经走过。 */
  const atHeart = (from: Story = story, bag: Partial<Bag> = HEART_PACK): GameState => {
    const run = depart(from, "heart", makeBag(bag), "heart", 1);
    const floor = makeFloor(run, 2);
    return { ...run, layer: 2, floors: [run.floors[0], floor], pos: floor.spots!.find((o) => o.id === "heart-fire")!.pos };
  };
  const pick = (s: GameState, id?: EndingId) => step(s, { type: "visit", ...(id && { pick: id }) });

  it("石门要冰镇水袋才泼得开；水用掉，袋子还在", () => {
    const standing = (bag: Partial<Bag>) => inStory(bag, { floor: { spots: [{ id: "heart-gate", pos: HERE }] }, chapter: "heart" });
    expect(step(standing({ water: 1, blast: 1, pick: 1 }), { type: "visit" }).events).toEqual([{ type: "rejected", reason: "needTool" }]);
    const open = step(standing({ coldWater: 1 }), { type: "visit" }).state;
    expect(open.story!.done).toContain("heart-gate");
    expect([open.bag.coldWater, open.bag.emptyBag]).toEqual([0, 1]);
  });

  it("上头最热，底下越靠近火心越冷", () => {
    const run = atHeart();
    const [first, second] = run.floors;
    expect(Math.min(...first.temps)).toBeGreaterThan(44);
    expect(second.temps[second.up]).toBeGreaterThan(28);
    expect(second.temps[run.pos]).toBeLessThan(-15);
  });

  it("不说选哪样就不动；缺残页时只有分火选不了，说得出缺哪页", () => {
    const s = atHeart();
    expect(pick(s)).toEqual({ state: s, events: [{ type: "rejected", reason: "choose" }] });
    const poor = atHeart({ ...story, done: ["hot-page", "rift-cen"] });
    expect(endingLacks(poor, "split")).toEqual(["echo-page"]);
    expect(pick(poor, "split").state).toBe(poor);
    for (const id of ["take", "empty"] as const) expect(pick(poor, id).state.story!.ending).toBe(id);
    expect(ENDING_IDS.filter((id) => endingLacks(s, id).length)).toEqual([]);
  });

  it("取尽：两层都结冰，喷口冻住；分火：山不变，灯不耗油还暖身子；空手：什么都不变", () => {
    const s = atHeart();
    const [take, split, empty] = ENDING_IDS.map((id) => pick(s, id).state);
    expect(take.floors.map((f) => Math.max(...f.temps))).toEqual(ENDINGS.take.chill);
    expect(take.floors.flatMap((f) => f.hazards).some((h) => h.kind === "vent")).toBe(false);
    expect([1, 2].map((layer) => caveOf({ ...take, layer }))).toEqual(["ice", "ice"]);
    for (const same of [split, empty]) expect(same.floors.map((f) => f.temps)).toEqual(s.floors.map((f) => f.temps));
    expect(caveOf({ ...split, layer: 1 })).toBe("hot");
    expect(feltTemp(split) - feltTemp(empty)).toBe(GEAR.emberWarmth);
    const dry = (run: GameState) => ({ ...run, lampFuel: 0, bag: { ...run.bag, oil: 0 } });
    expect([take, split, empty].map((run) => lampLit(dry(run)))).toEqual([true, true, false]);
    const walked = step(split, { type: "wait" }).state;
    expect([walked.bag.oil, walked.lampFuel]).toEqual([split.bag.oil, split.lampFuel]);
  });

  it("先选火，再扶老岑；扶着他更费力，吃喝要两个人的份", () => {
    const chosen = pick(atHeart(), "split").state;
    expect(pick(chosen, "take").state.story!.ending).toBe("split");
    const both = step(chosen, { type: "visit" }).state;
    expect(both.bag.cen).toBe(1);
    expect(contextOf(both)).toMatchObject({ share: GEAR.cenShare, load: contextOf(chosen).load + GEAR.cenLoad });
    expect(step(both, { type: "drop", item: "cen" }).events[0]).toMatchObject({ reason: "plotItem" });
  });

  it("带着不灭灯，老岑认得出来", () => {
    expect(pagesOf(atHeart(), SPOTS["heart-fire"])).toHaveLength(4);
    expect(pagesOf(atHeart(story, { lamp: 1 }), SPOTS["heart-fire"])).toEqual(SPOTS["heart-fire"].pages);
    const packed = atHeart();
    expect(pagesOf({ ...packed, story: { ...packed.story!, worn: {} } }, SPOTS["heart-fire"])).toEqual(SPOTS["heart-fire"].pages);
  });

  it("结局活着带老岑回来才算；重返能换一种，属性点只给一次", () => {
    const back = (from: Story, id: EndingId, patch: Partial<GameState> = {}) => {
      const run = step(pick(atHeart(from), id).state, { type: "visit" }).state;
      return settleTrip(from, { ...run, id: `${id}-${from.trips}`, status: "escaped", ...patch });
    };
    const fell = back(story, "take", { status: "dead", causes: ["food"] });
    expect([fell.endings, fell.cleared.includes("heart"), fell.lost]).toEqual([[], false, null]);
    const once = back(story, "split");
    expect([once.endings, once.points, once.cleared.at(-1)]).toEqual([["split"], story.points + 1, "heart"]);
    const twice = back(once, "empty");
    expect([twice.endings, twice.points]).toEqual([["split", "empty"], once.points]);
    expect(back(twice, "split").endings).toEqual(["empty", "split"]);
    expect(nextScene({ ...twice, scenes: SCENE_IDS.filter((id) => !id.startsWith("end-")) })).toBe("end-split");
  });

  it("三个结局的话各不相同，都接得上第三章的选择", () => {
    for (const id of ["heart-open", "end-take", "end-split", "end-empty"] as const) {
      const [told, hid] = ["tell", "hide"].map((picked) => linesOf(id, { "hot-done": picked }));
      expect(told).not.toEqual(hid);
      expect(told.at(-1)).toEqual(SCENES[id].after?.at(-1) ?? told.at(-1));
    }
    expect(new Set(["end-take", "end-split", "end-empty"].map((id) => SCENES[id as "end-take"].after!.map(([, t]) => t).join())).size).toBe(3);
  });

  it("没拿的残页、没见过的信，对话里不当成拿到过", () => {
    const text = (id: (typeof SCENE_IDS)[number], done: SpotId[]) => linesOf(id, { "hot-done": "hide" }, done).map(([, t]) => t).join("");
    expect(text("rift-done", ["echo-page", "hot-page"])).toContain("三张残页对上了");
    for (const done of [[], ["echo-page"], ["hot-page"]] as SpotId[][]) expect(text("rift-done", done)).toContain("残页还没凑齐");
    expect(text("end-take", ["rift-niche"])).toContain("阿禾都跟我说了");
    expect(text("end-take", [])).not.toContain("阿禾都跟我说了");
    expect(SCENE_IDS.indexOf("tag-done")).toBeGreaterThan(SCENE_IDS.indexOf("end-empty"));
  });

  it("第五版停在第四章结束的存档：直接放第五章开场，结局从零记起", () => {
    const store = memory();
    for (const [k, v] of Object.entries(JSON.parse(readFileSync(new URL("./fixtures/saves/story-v5-rift-done.json", import.meta.url), "utf8")) as Record<string, string>)) store.setItem(k, v);
    const { story: old, issue } = loadStory(store);
    expect(issue).toBeNull();
    expect([nextScene(old), currentChapter(old), old.endings]).toEqual(["heart-open", "heart", []]);
  });

  it("选过结局的半路存档，存了再读还是一样", () => {
    const store = memory();
    const run = pick(atHeart(), "take").state;
    saveStory(store, story);
    saveTrip(store, run);
    expect(loadStory(store).run).toEqual(run);
  });

  it("分火走得完，取尽更难、多带口粮就好；不加点也有机会，少带一件外衣明显更难", () => {
    const rate = (ending: EndingId, bag: Bag = HEART_PACK, from: Story = story, games = 150) =>
      Array.from({ length: games }, (_, i) => playStory(from, "heart", bag, (i + 1) * 7919, { loot: i % 2 === 1, swap: true, craft: ["waxBrick", "salve"], ending }, 0.06).state).filter((s) => s.status === "escaped" && s.bag.cen > 0).length / games;
    expect(canTake(story, HEART_PACK)).toBe(true);
    const split = rate("split");
    expect(split).toBeGreaterThanOrEqual(0.75);
    expect(split).toBeLessThanOrEqual(0.97);
    expect(rate("empty")).toBeGreaterThanOrEqual(0.75);
    const take = rate("take");
    expect(take).toBeLessThan(split - 0.08);
    expect(take).toBeGreaterThan(0.55);
    expect(rate("take", TAKE_PACK)).toBeGreaterThan(take + 0.05);
    expect(rate("split", HEART_PACK, { ...story, attrs: NO_ATTRS })).toBeGreaterThan(0.4);
    for (const coat of ["cloak", "mantle"] as const) expect(rate("split", { ...HEART_PACK, [coat]: 0 }), coat).toBeLessThan(split - 0.08);
  }, 400_000);

  it("机器人能把灯牌也带回来；路上每件事都有话说、有声音", () => {
    for (const ending of ENDING_IDS) {
      const opts: StoryBotOptions = { sides: true, swap: true, ending };
      const luck = Array.from({ length: 60 }, (_, i) => i + 1).find((n) => {
        const { state } = playStory(story, "heart", HEART_PACK, n, opts);
        return state.status === "escaped" && state.bag.tag > 0 && state.bag.cen > 0;
      })!;
      expect(luck, ending).toBeDefined();
      let state = depart(story, "heart", HEART_PACK, "talk", luck);
      for (const action of playStory(story, "heart", HEART_PACK, luck, opts).actions) {
        const next = step(state, action);
        for (const e of next.events) if (!["moved", "died", "escaped", "phantom", "phantomGone"].includes(e.type)) expect(describeEvent(e)?.text ?? "undefined", e.type).not.toMatch(/undefined|遗物/);
        for (const c of cuesOf(state, next.state, next.events)) expect(c.id in SOUNDS, c.id).toBe(true);
        state = next.state;
      }
      const settled = settleTrip(story, state);
      expect([settled.points, settled.endings]).toEqual([story.points + 2, [ending]]);
    }
  }, 120_000);
});
