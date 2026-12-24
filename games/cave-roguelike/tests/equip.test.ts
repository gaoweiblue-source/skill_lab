import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bagSlots, bagWeight, capacity, carried, fits, gearWarmth, wornCount } from "../src/core/bag";
import { beastDamage, hazardDamage, iceHolds } from "../src/core/dangers";
import { dress, nextTiers, settleWorn } from "../src/core/equip";
import { lampLit, step } from "../src/core/game";
import { visibleCells } from "../src/core/state";
import { coefficients } from "../src/core/survival";
import { combineAtHub, depart, NEW_STORY, settleTrip, splitAtHub, wearAtHub, type Story } from "../src/core/journey";
import { hasLamp, rulesOf } from "../src/core/rules";
import { BALANCE } from "../src/data/balance";
import { BEAST, BEASTS, HAZARDS } from "../src/data/dangers";
import type { GameState } from "../src/core/types";
import { COOLING_CAP, EFFECTS, fitsSlot, GEAR_SLOTS, HANDS, HOOK_HELMET, SLOTS, WARMTH_CAP, type Worn } from "../src/data/equipment";
import { RECIPES } from "../src/data/recipes";
import { ALL_ITEM_IDS, ITEMS, makeBag, STANDARD_PACK, type Bag } from "../src/data/items";
import { NO_ATTRS } from "../src/data/story-rules";
import { loadStory, saveStory, saveTrip, STORY_KEY, STORY_RUN_KEY, STORY_VERSION } from "../src/save/story";
import { finish } from "../tools/story-bot";
import { at } from "../src/core/grid";
import { memory, room, stateIn } from "./helpers";

const inCave = (bag: Partial<Bag>, worn?: Worn, floor: Parameters<typeof room>[0] = {}): GameState => {
  const base = stateIn(room({ spots: [], ...floor }), bag);
  return { ...base, story: { chapter: "ice", attrs: NO_ATTRS, taken: {}, recipes: [], done: [], maps: [], lost: null, worn: worn ?? dress(base.bag) } };
};
const hub = (patch: Partial<Story>): Story => ({ ...NEW_STORY, ...patch });
const ok = (s: Story | string): Story => {
  if (typeof s === "string") throw new Error(s);
  return s;
};

describe("格子、重量和手", () => {
  it("穿着的算一半重，手里拿的算全重，穿戴的都不占背包格", () => {
    const bag = makeBag({ cloak: 1, lamp: 1, strap: 1, ration: 1 });
    const worn = dress(bag);
    expect(worn).toEqual({ cloak: "cloak", left: "lamp", back: "strap" });
    const full = ITEMS.cloak.weight + ITEMS.lamp.weight + ITEMS.strap.weight + ITEMS.ration.weight;
    expect(bagWeight(bag)).toBeCloseTo(full);
    expect(bagWeight(bag, worn)).toBeCloseTo(full - (ITEMS.cloak.weight + ITEMS.strap.weight) / 2);
    expect(bagSlots(bag, worn)).toBe(1);
    expect(carried(bag, worn)).toMatchObject({ cloak: 0, lamp: 0, strap: 0, ration: 1 });
  });

  it("自动穿戴：热处优先隔热披风，最好的灯，有索具不拿钩绳", () => {
    const bag = makeBag({ cloak: 1, mantle: 1, lamp: 1, everLamp: 1, grapple: 1, rig: 1, strap: 1 });
    expect(dress(bag, 40)).toEqual({ cloak: "mantle", left: "everLamp", back: "rig" });
    expect(dress(bag, -8)).toEqual({ cloak: "cloak", left: "everLamp", back: "rig" });
    expect(dress(makeBag({ grapple: 1, pick: 1 }))).toEqual({ right: "pick" });
  });

  it("灯拿在手里才亮；斗篷穿上才保暖", () => {
    const s = inCave({ lamp: 1, oil: 2, cloak: 1 });
    expect(lampLit(s)).toBe(true);
    const dark = step(s, { type: "equip", slot: "left", item: null }).state;
    expect(dark.story!.worn).toEqual({ cloak: "cloak" });
    expect(hasLamp(dark.bag, dark.story!.worn)).toBe(false);
    expect(lampLit(dark)).toBe(false);
    expect(rulesOf(inCave({ strap: 1 })).freeLoadRatio).toBeGreaterThan(rulesOf(inCave({ strap: 1 }, {})).freeLoadRatio);
  });

  it("洞里换一件花 1 回合；不在空地上、换下来装不下都换不了", () => {
    const s = inCave({ lamp: 1, grapple: 1 }, { left: "lamp" });
    const swapped = step(s, { type: "equip", slot: "right", item: "grapple" });
    expect(swapped.state.turns).toBe(s.turns + 1);
    expect(swapped.events[0]).toEqual({ type: "equipped", slot: "right", item: "grapple", old: null });
    const busy = { ...inCave({ lamp: 1 }), pos: at(1, 1) };
    expect(step(busy, { type: "equip", slot: "left", item: null }).events[0]).toEqual({ type: "rejected", reason: "badSpot" });
    const full = inCave({ cloak: 1, ration: 5 * ITEMS.ration.stack, wood: 9 * ITEMS.wood.stack });
    expect(bagSlots(full.bag, full.story!.worn)).toBeGreaterThanOrEqual(14);
    expect(step(full, { type: "equip", slot: "cloak", item: null }).events[0]).toEqual({ type: "rejected", reason: "tooHeavy" });
    expect(step(inCave({}), { type: "equip", slot: "head", item: "lamp" }).events[0]).toMatchObject({ type: "rejected" });
  });

  it("只有一盏灯时，点另一只手就换过去；两只手都有东西就对调", () => {
    const s = inCave({ lamp: 1, pick: 1 });
    const swapped = step(s, { type: "equip", slot: "right", item: "lamp" }).state;
    expect(swapped.story!.worn).toEqual({ right: "lamp", left: "pick" });
    const moved = step(inCave({ lamp: 1 }), { type: "equip", slot: "right", item: "lamp" }).state;
    expect(moved.story!.worn).toEqual({ right: "lamp" });
  });

  it("洞里拼出能穿的直接穿上；身上那件拿去拼，成品还在身上；穿着的不能直接丢", () => {
    const rig = step(inCave({ strap: 1, grapple: 1, lamp: 1 }, { left: "lamp", back: "strap" }), { type: "combine", a: "grapple", b: "strap" }).state;
    expect(rig.story!.worn).toMatchObject({ back: "rig", left: "lamp" });
    expect(settleWorn({}, makeBag({}), makeBag({ grapple: 1 }))).toEqual({ right: "grapple" });
    expect(step(inCave({ cloak: 1 }), { type: "drop", item: "cloak" }).events[0]).toEqual({ type: "rejected", reason: "worn" });
  });
});

describe("新装备", () => {
  const wearing = (worn: Worn) => {
    const bag: Partial<Bag> = {};
    for (const id of Object.values(worn)) bag[id] = (bag[id] ?? 0) + 1;
    return inCave(bag, worn);
  };

  it("每件能穿戴的新装备都拼得出来，也都有自己的用处", () => {
    const fresh = ["hat", "lampHelm", "linen", "iceShirt", "furCoat", "jadeCoat", "wraps", "greaves", "staff", "ironStaff", "warmer", "boots", "cramponBoots", "frame"] as const;
    for (const id of fresh) {
      expect(RECIPES.some((r) => r.id === id), id).toBe(true);
      expect(GEAR_SLOTS[id]?.length, id).toBeGreaterThan(0);
    }
    const uses = fresh.map((id) => JSON.stringify([GEAR_SLOTS[id], EFFECTS[id], id === HOOK_HELMET]));
    expect(new Set(uses).size).toBe(fresh.length);
  });

  it("头盔挡落石和蝙蝠，裤子挡穴居兽和喷口，薄冰谁都不挡", () => {
    const bare = inCave({});
    const hat = wearing({ head: "hat" });
    const wraps = wearing({ legs: "wraps" });
    expect(hazardDamage(hat, "rockfall").strength).toBe(HAZARDS.rockfall.damage.strength! / 2);
    expect(beastDamage(hat, "bats")).not.toEqual(beastDamage(bare, "bats"));
    expect(beastDamage(wraps, "crawler")).not.toEqual(BEASTS.crawler.damage);
    expect(hazardDamage(wraps, "vent")).not.toEqual(HAZARDS.vent.damage);
    expect(hazardDamage(wraps, "thinIce")).toEqual(HAZARDS.thinIce.damage);
    expect(hazardDamage(hat, "vent")).toEqual(HAZARDS.vent.damage);
  });

  it("护腿和冰爪靴在缠腿和皮靴之上各多一样；手杖省久不扎营的力气", () => {
    expect(rulesOf(wearing({ legs: "greaves" })).wakeRange).toBe(1);
    expect(rulesOf(wearing({ legs: "wraps" })).wakeRange).toBe(BEAST.wakeRange);
    expect(rulesOf(wearing({ shoes: "boots" })).grace).toBe(40);
    const crampons = wearing({ shoes: "cramponBoots" });
    expect(rulesOf(crampons).grace).toBe(40);
    const heavy = (s: GameState) => ({ ...s, bag: { ...s.bag, fossil: 9 } });
    expect([iceHolds(heavy(inCave({}))), iceHolds(heavy(crampons))]).toEqual([false, true]);
    const tired = (worn: Worn) => coefficients({ temp: 14, load: 0, sinceRest: 10_000, lit: true, layer: 1, gloom: 1, rules: rulesOf(wearing(worn)) }).fatigue;
    expect(tired({ right: "ironStaff" })).toBeLessThan(tired({ right: "staff" }));
    expect(tired({ right: "staff" })).toBeLessThan(tired({}));
    expect(tired({ left: "staff", right: "ironStaff" })).toBe(tired({ right: "ironStaff" }));
  });

  it("上衣和手炉只往舒服的方向补，加上斗篷也有上限", () => {
    const at = (worn: Worn, temp: number) => gearWarmth(wearing(worn).bag, temp, true, worn);
    const cold = -20;
    const hot = 45;
    expect(at({ top: "furCoat" }, cold)).toBe(2);
    expect(at({ top: "jadeCoat" }, cold)).toBe(4);
    expect(at({ left: "warmer" }, cold)).toBe(3);
    expect(at({ left: "warmer", right: "warmer" }, cold)).toBe(3);
    expect(at({ top: "linen" }, hot)).toBe(-2);
    expect(at({ top: "iceShirt" }, hot)).toBe(-4);
    expect([at({ top: "furCoat", left: "warmer" }, hot), at({ top: "linen" }, cold)]).toEqual([0, 0]);
    expect(at({ cloak: "cloak", top: "jadeCoat", left: "warmer" }, cold)).toBe(WARMTH_CAP);
    expect(at({ cloak: "mantle", top: "iceShirt" }, hot)).toBe(-COOLING_CAP);
    expect(at({ top: "jadeCoat" }, BALANCE.coldBelow - 1)).toBe(1);
  });

  it("灯盔挂灯腾出一只手，但照得近 1 格；摘了灯盔，灯回到手里", () => {
    const s = inCave({ lamp: 1, oil: 2, lampHelm: 1 }, { head: "lampHelm", left: "lamp" });
    const hung = step(s, { type: "equip", slot: "hook", item: "lamp" }).state;
    expect(hung.story!.worn).toEqual({ head: "lampHelm", hook: "lamp" });
    expect(lampLit(hung)).toBe(true);
    expect(rulesOf(hung).sightLit).toBe(rulesOf(s).sightLit - 1);
    expect(visibleCells(hung).length).toBeLessThan(visibleCells(s).length);
    const off = step(hung, { type: "equip", slot: "head", item: null }).state;
    expect(off.story!.worn).toEqual({ left: "lamp" });
    expect(step(inCave({ lamp: 1 }, {}), { type: "equip", slot: "hook", item: "lamp" }).events[0]).toMatchObject({ type: "rejected" });
    // 自动穿戴默认把灯拿在手里；冷处手炉和手杖都要拿时才挂上灯钩。
    expect(dress(makeBag({ lamp: 1, lampHelm: 1, hat: 1, staff: 1 }))).toEqual({ head: "lampHelm", left: "lamp", right: "staff" });
    expect(dress(makeBag({ lamp: 1, lampHelm: 1, staff: 1, warmer: 1 }), -10)).toEqual({ head: "lampHelm", hook: "lamp", left: "staff", right: "warmer" });
  });

  it("背架能多背，换下来装不下就换不了", () => {
    expect(capacity({ back: "frame" })).toEqual({ weight: 22, slots: 16 });
    expect(capacity({ back: "strap" })).toEqual({ weight: BALANCE.maxWeight, slots: BALANCE.maxSlots });
    expect(rulesOf(wearing({ back: "frame" })).freeLoadRatio).toBe(rulesOf(wearing({ back: "strap" })).freeLoadRatio);
    const loaded = inCave({ frame: 1, ration: 5 * ITEMS.ration.stack, wax: 6 * ITEMS.wax.stack, moss: 4 * ITEMS.moss.stack }, { back: "frame" });
    expect(bagSlots(loaded.bag, loaded.story!.worn)).toBeGreaterThan(BALANCE.maxSlots);
    expect(fits(loaded.bag, loaded.story!.worn)).toBe(true);
    expect(step(loaded, { type: "equip", slot: "back", item: null }).events[0]).toEqual({ type: "rejected", reason: "tooHeavy" });
  });

  it("下一档只列要升级的那件已经有了的配方", () => {
    const next = (slot: Parameters<typeof nextTiers>[0], ...owned: string[]) => nextTiers(slot, (id) => owned.includes(id)).map((r) => r.id);
    expect(next("shoes")).toEqual(["boots"]);
    expect(next("shoes", "boots")).toEqual(["cramponBoots"]);
    expect(next("shoes", "cramponBoots")).toEqual([]);
    expect(next("top")).toEqual(["linen", "furCoat"]);
    expect(next("top", "furCoat")).toEqual(["linen", "jadeCoat"]);
    expect(next("back", "rig")).not.toContain("strap");
  });
});

describe("火塘里换装和拼拆", () => {
  it("从仓库里拿来穿，换下来的放回仓库；卸下的放进背包", () => {
    const s = hub({ stash: { cloak: 1, mantle: 1 } });
    const cold = ok(wearAtHub(s, "cloak", "cloak"));
    expect([cold.pack.cloak, cold.worn.cloak]).toEqual([1, "cloak"]);
    const hot = ok(wearAtHub(cold, "cloak", "mantle"));
    expect([hot.pack.cloak, hot.pack.mantle, hot.worn.cloak]).toEqual([0, 1, "mantle"]);
    const off = ok(wearAtHub(hot, "cloak", null));
    expect([off.pack.mantle, off.worn.cloak]).toEqual([1, undefined]);
    expect(wearAtHub(s, "head", "cloak")).toBe("notUsable");
    expect(wearAtHub(hub({ stash: {} }), "cloak", "cloak")).toBe("noItem");
  });

  it("身上那件拿去拼，成品穿回原处；鲁大拆开身上那件，退回上一档", () => {
    const worn = ok(wearAtHub(hub({ cleared: ["prologue", "echo", "ice"], stash: { strap: 1, grapple: 1 } }), "back", "strap"));
    const made = combineAtHub(worn, "grapple", "strap");
    if (typeof made === "string") throw new Error(made);
    expect(made.story.worn.back).toBe("rig");
    expect([made.story.pack.strap, made.story.pack.rig]).toEqual([0, 1]);
    const back = ok(splitAtHub(made.story, "rig"));
    expect(back.worn.back).toBe("strap");
    expect([back.pack.rig, back.pack.strap]).toEqual([0, 1]);
  });

  it("一趟回来，身上的装备还在；倒下也不掉，穿着的不算进掉的包里", () => {
    const s = ok(wearAtHub(hub({ stash: { cloak: 1 } }), "cloak", "cloak"));
    const run = depart(s, "prologue", s.pack, "t", 1, s.worn);
    const after = settleTrip(s, { ...run, status: "dead" });
    expect(after.worn).toEqual(s.worn);
    expect(after.stash.cloak).toBe(1);
    expect(after.pack).toEqual(s.pack);
    expect(after.lost?.items.cloak ?? 0).toBe(0);
  });

  it("洞里新拼出来的装备，回火塘后继续穿着", () => {
    const s = hub({ stash: { grapple: 1, strap: 1 }, worn: { left: "lamp", back: "strap" }, pack: makeBag({ ...STANDARD_PACK, strap: 1, grapple: 1 }) });
    const run = depart(s, "prologue", s.pack, "t", 1, s.worn);
    const made = step({ ...run, floors: [room({ spots: [] })], pos: at(5, 5) }, { type: "combine", a: "grapple", b: "strap" }).state;
    expect(made.story!.worn.back).toBe("rig");
    const after = settleTrip(s, { ...made, status: "escaped" });
    expect(after.worn.back).toBe("rig");
    expect([after.pack.rig, after.stash.rig]).toEqual([1, 1]);
  });
});

describe("旧存档升级到装备版", () => {
  const dir = new URL("./fixtures/saves/", import.meta.url);
  const old = readdirSync(dir).filter((n) => /^story-v[1234]-/.test(n));

  const load = (name: string) => {
    const store = memory();
    const data = JSON.parse(readFileSync(new URL(name, dir), "utf8")) as Record<string, string>;
    for (const [k, v] of Object.entries(data)) store.setItem(k, v);
    return { store, data, ...loadStory(store) };
  };

  it.each(old)("%s：自动穿戴，东西一样不少，能接着玩", (name) => {
    const { store, data, story, run, issue } = load(name);
    expect(issue).toBeNull();
    const before = JSON.parse(data[STORY_KEY]) as { value: { stash: object; pack: Partial<Bag> } };
    expect(story.stash).toEqual(before.value.stash);
    expect(story.pack).toMatchObject(before.value.pack);

    for (const [bag, worn] of [[story.pack, story.worn], ...(run ? [[run.bag, run.story!.worn] as const] : [])] as const) {
      for (const slot of SLOTS) if (worn[slot]) expect(fitsSlot(worn[slot], slot)).toBe(true);
      for (const id of ALL_ITEM_IDS) expect(wornCount(worn, id)).toBeLessThanOrEqual(bag[id]);
      if (bag.lamp + bag.minerLamp + bag.everLamp > 0) expect(HANDS.some((hand) => worn[hand]?.toLowerCase().includes("lamp"))).toBe(true);
      if (bag.cloak + bag.mantle > 0) expect(worn.cloak).toBeDefined();
      if (bag.rig + bag.strap > 0) expect(worn.back).toBeDefined();
      expect(bagWeight(bag, worn)).toBeLessThanOrEqual(bagWeight(bag));
      expect(fits(bag, worn)).toBe(true);
    }

    saveStory(store, story);
    if (run) saveTrip(store, run);
    for (const key of [STORY_KEY, ...(run ? [STORY_RUN_KEY] : [])]) expect(JSON.parse(store.data.get(key)!).version).toBe(STORY_VERSION);
    expect(loadStory(store)).toEqual({ story, run, issue: null });

    const trip = run ?? depart(story, "prologue", story.pack, "next", 1, story.worn);
    const { state, actions } = finish(trip);
    expect(actions.length).toBeGreaterThan(0);
    expect(state.status).not.toBe("exploring");
    const after = settleTrip(story, state);
    saveStory(store, after);
    expect(loadStory(store)).toMatchObject({ issue: null });
    expect(fits(after.pack, after.worn)).toBe(true);
  });

  it("样本里有走到一半的", () => {
    expect(old.filter((name) => load(name).run).length).toBeGreaterThanOrEqual(3);
  });
});
