import { describe, expect, it } from "vitest";
import { hazardAt, iceHolds, ventPhase, walkCost } from "../src/core/dangers";
import { floorOf, newGame, step } from "../src/core/game";
import { at, distance, pathTo, route } from "../src/core/grid";
import type { Action, Beast, GameState, Hazard } from "../src/core/types";
import { BALANCE } from "../src/data/balance";
import { BEASTS, HAZARDS, VENT_ERUPTS } from "../src/data/dangers";
import { STANDARD_PACK } from "../src/data/items";
import { SITES } from "../src/data/sites";
import { room, stateIn } from "./helpers";

const right: Action = { type: "move", dx: 1, dy: 0 };
const wait: Action = { type: "wait" };
const hazard = (kind: Hazard["kind"], cells: number[], offset = 0): Hazard => ({ kind, cells, spent: false, offset });
const beast = (kind: Beast["kind"], pos: number, patch: Partial<Beast> = {}): Beast => ({
  kind,
  pos,
  home: pos,
  mood: "calm",
  timer: 0,
  spotted: false,
  ...patch,
});
const beastOf = (s: GameState) => floorOf(s).beasts[0];
const run = (s: GameState, actions: Action[]) => actions.reduce((cur, a) => step(cur, a).state, s);

it("任何单次伤害都低于警告线，事件的代价也一样", () => {
  const hits = [...Object.values(HAZARDS), ...Object.values(BEASTS)].map((d) => d.damage);
  const costs = Object.values(SITES).flatMap((s) => s.options.map((o) => o.effect));
  for (const damage of [...hits, ...costs]) for (const v of Object.values(damage)) expect(v).toBeGreaterThan(-BALANCE.warnBelow);
});

describe("环境危险", () => {
  it("看到时先提示，踩上落石区受伤一次后整片失效", () => {
    const s = stateIn(room({ hazards: [hazard("rockfall", [at(7, 5), at(8, 5)])] }), { lamp: 1, oil: 1 });
    const near = step(s, right);
    expect(near.events).toContainEqual({ type: "hazardSeen", kind: "rockfall" });
    const hit = step(near.state, right);
    expect(hit.events).toContainEqual({ type: "hurt", by: "rockfall", damage: { strength: -16 } });
    expect(hit.state.stats.strength).toBeLessThan(85);
    expect(step(hit.state, right).events.some((e) => e.type === "hurt")).toBe(false);
  });

  it("薄冰只在负重超过 12 kg 时破", () => {
    const floor = room({ hazards: [hazard("thinIce", [at(6, 5), at(7, 5)])] });
    const light = step(stateIn(floor), right);
    expect(iceHolds(light.state)).toBe(true);
    expect(light.events).toContainEqual({ type: "iceHeld" });
    expect(light.events.some((e) => e.type === "hurt")).toBe(false);
    expect(step(stateIn(floor, STANDARD_PACK), right).events).toContainEqual(expect.objectContaining({ type: "hurt", by: "thinIce" }));
  });

  it("喷口按固定节拍喷发，等一等就能安全穿过", () => {
    const vent = hazard("vent", [at(6, 5), at(7, 5)]);
    const s = stateIn(room({ hazards: [vent] }), {}, { turns: 2 });
    expect(ventPhase({ ...s, turns: 3 }, vent)).toBe(VENT_ERUPTS);
    expect(step(s, right).events).toContainEqual({ type: "hurt", by: "vent", damage: { water: -18 } });
    const safe = run(s, [wait, right, right, right]);
    expect(safe.pos).toBe(at(8, 5));
    expect(safe.stats.water).toBeGreaterThan(97);
    expect(hazardAt(s, at(6, 5))).toBeDefined();
  });

  it("自动寻路会绕开看得见的危险，没看到的不会泄露", () => {
    const cells = [at(7, 4), at(7, 5), at(7, 6)];
    const seen = new Array(room().seen.length).fill(1);
    const goal = at(10, 5);
    const pathIn = (s: GameState) => pathTo(route(s.pos, walkCost(s)), goal);
    expect(pathIn(stateIn(room({ hazards: [hazard("rockfall", cells)], seen }))).some((p) => cells.includes(p))).toBe(false);
    expect(pathIn(stateIn(room({ hazards: [{ ...hazard("rockfall", cells), spent: true }], seen })))).toHaveLength(5);
  });
});

describe("野兽", () => {
  it("6 格内有视线就先看到眼睛；穴居兽 3 格内才惊醒，惊醒那回合不动", () => {
    const s = stateIn(room({ beasts: [beast("crawler", at(11, 5))] }));
    const first = step(s, wait);
    expect(first.events).toContainEqual({ type: "spotted", kind: "crawler" });
    const closer = run(first.state, [right, right]);
    expect(beastOf(closer).mood).toBe("calm");
    const woke = step(closer, right);
    expect(woke.events).toContainEqual({ type: "roused" });
    expect(beastOf(woke.state)).toMatchObject({ mood: "alert", pos: at(11, 5) });
  });

  it("追上会造成一次伤害然后逃开，不会连着咬", () => {
    let s = stateIn(room({ beasts: [beast("crawler", at(8, 5))] }));
    let hits = 0;
    for (let i = 0; i < 15; i++) {
      const r = step(s, wait);
      hits += r.events.filter((e) => e.type === "hurt").length;
      s = r.state;
    }
    expect(hits).toBe(1);
    expect(beastOf(s).mood).toBe("scared");
  });

  it("它每三回合歇一回合，一直跑就能甩掉", () => {
    let s = stateIn(room({ beasts: [beast("crawler", at(2, 5), { mood: "alert" })] }));
    const events = [];
    for (let i = 0; i < 14; i++) {
      const r = step(s, right);
      events.push(...r.events);
      s = r.state;
    }
    expect(events.some((e) => e.type === "hurt")).toBe(false);
    expect(events).toContainEqual({ type: "shaken" });
  });

  it("硬闯会受伤并换位，不会被堵死", () => {
    const { state, events } = step(stateIn(room({ beasts: [beast("crawler", at(6, 5))] })), right);
    expect(events).toContainEqual({ type: "hurt", by: "crawler", damage: { strength: -22 } });
    expect(state.pos).toBe(at(6, 5));
    expect(beastOf(state).mood).toBe("scared");
  });

  it("举火耗 40 步灯油吓退野兽；没灯、没兽时不能用", () => {
    const floor = room({ beasts: [beast("crawler", at(8, 5), { mood: "alert", spotted: true })] });
    const { state, events } = step(stateIn(floor, { lamp: 1, oil: 1 }), { type: "flare" });
    expect(events).toContainEqual({ type: "flared", count: 1 });
    expect(state.lampFuel).toBe(150 - 41);
    expect(beastOf(state).mood).toBe("scared");
    const refused = (s: GameState) => step(s, { type: "flare" }).events[0];
    expect(refused(stateIn(floor))).toEqual({ type: "rejected", reason: "noLamp" });
    expect(refused(stateIn(floor, { lamp: 1, oil: 1 }, { lampOn: false }))).toEqual({ type: "rejected", reason: "lampOff" });
    expect(refused(stateIn(floor, { lamp: 1 }, { lampFuel: 39 }))).toEqual({ type: "rejected", reason: "noOil" });
    expect(refused(stateIn(room(), { lamp: 1, oil: 1 }))).toEqual({ type: "rejected", reason: "noBeast" });
  });

  it("野兽不进篝火范围，被追时不能扎营", () => {
    const floor = room({ fires: [at(5, 4)], beasts: [beast("crawler", at(12, 5), { mood: "alert", spotted: true })] });
    let s = stateIn(floor);
    expect(step({ ...s, floors: [{ ...floor, fires: [] }] }, { type: "camp", tent: false, fire: false }).events[0]).toEqual({
      type: "rejected",
      reason: "beastNear",
    });
    for (let i = 0; i < 20; i++) {
      s = step(s, wait).state;
      expect(distance(beastOf(s).pos, at(5, 4))).toBeGreaterThan(BALANCE.fireRadius);
    }
    expect(s.stats.strength).toBe(100);
  });

  it("蝙蝠只在窝附近活动", () => {
    let s = stateIn(room({ beasts: [beast("bats", at(15, 5))] }), {}, { pos: at(2, 9) });
    for (let i = 0; i < 100; i++) {
      s = step({ ...s, stats: { food: 100, water: 100, strength: 100, spirit: 100 } }, wait).state;
      expect(distance(beastOf(s).pos, at(15, 5))).toBeLessThanOrEqual(3);
    }
  });
});

describe("事件", () => {
  const at55 = at(5, 5);
  const site = (kind: "pack" | "voice" | "lake", loot: { item: "ration" | "fossil" | "coin"; count: number }[] = []) =>
    room({ sites: [{ kind, pos: at55, done: [], loot }] });

  it("背包只能翻找或默哀，选一次就结束；装不下的放在脚边", () => {
    const s = stateIn(site("pack", [{ item: "ration", count: 2 }]), { water: 9, wood: 1 });
    const { state } = step(s, { type: "choose", option: "search" });
    expect(state.bag.ration).toBe(2);
    expect(state.stats.spirit).toBeCloseTo(92, 0);
    expect(step(state, { type: "choose", option: "mourn" }).events[0]).toMatchObject({ type: "rejected" });
    const full = stateIn(site("pack", [{ item: "ration", count: 2 }]), { water: 10, wood: 6 });
    const left = step(full, { type: "choose", option: "search" }).state;
    expect(left.bag.ration + (floorOf(left).piles[0]?.count ?? 0)).toBe(2);
    expect(floorOf(left).piles).toHaveLength(1);
  });

  it("循声辨路会照出通往目标的路", () => {
    const s = newGame(3, "limestone", STANDARD_PACK);
    const pos = floorOf(s).tiles.indexOf(".");
    const floor = { ...floorOf(s), sites: [{ kind: "voice" as const, pos, done: [], loot: [] }] };
    const { state } = step({ ...s, pos, floors: [floor] }, { type: "choose", option: "follow" });
    expect(floorOf(state).seen[floor.down!]).toBe(1);
  });

  it("地下湖可以先取水再下潜；力气不够时不让潜", () => {
    const stats = { food: 90, water: 30, strength: 50, spirit: 90 };
    const s = stateIn(site("lake", [{ item: "fossil", count: 1 }]), { emptyBag: 2 }, { stats });
    const { state } = step(run(s, [{ type: "choose", option: "fill" }]), { type: "choose", option: "dive" });
    expect(state.bag).toMatchObject({ water: 2, emptyBag: 0, fossil: 1 });
    expect(state.stats.water).toBeGreaterThan(98);
    const weak = { ...s, stats: { ...stats, strength: 13 } };
    expect(step(weak, { type: "choose", option: "dive" }).events[0]).toEqual({ type: "rejected", reason: "tooWeak" });
  });
});

it("精神低于 25 时出现幻觉，恢复后立刻消失", () => {
  const seen = new Array(room().seen.length).fill(1);
  let s = stateIn(room({ seen }));
  const kinds = new Set<string>();
  for (let i = 0; i < 200; i++) {
    const r = step({ ...s, stats: { food: 90, water: 90, strength: 90, spirit: 20 } }, wait);
    for (const e of r.events) if (e.type === "phantom") kinds.add(e.kind);
    s = r.state;
  }
  expect([...kinds].sort()).toEqual(["light", "steps"]);
  expect(s.phantoms.length).toBeGreaterThan(0);
  expect(step({ ...s, stats: { food: 90, water: 90, strength: 90, spirit: 60 } }, wait).state.phantoms).toEqual([]);
});

it("同一个种子走不同的路，下一层地图仍然相同", () => {
  const s = newGame(9, "ice", STANDARD_PACK);
  const down = floorOf(s).down!;
  const direct = step({ ...s, pos: down }, { type: "interact" }).state;
  const later = step({ ...run(s, [wait, wait, wait]), pos: down }, { type: "interact" }).state;
  expect(later.floors[1].tiles).toBe(direct.floors[1].tiles);
  expect(later.floors[1].hazards).toEqual(direct.floors[1].hazards);
});
