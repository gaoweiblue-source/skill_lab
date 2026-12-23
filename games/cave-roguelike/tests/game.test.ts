import { describe, expect, it } from "vitest";
import { bagCells, bagSlots, bagWeight, canPack } from "../src/core/bag";
import { campDelta, feltTemp, floorOf, interactionAt, isLit, newGame, step, visibleCells } from "../src/core/game";
import { at } from "../src/core/grid";
import { STATS, type Action, type GameState } from "../src/core/types";
import { makeBag, STANDARD_PACK } from "../src/data/items";
import { room, stateIn } from "./helpers";

const right: Action = { type: "move", dx: 1, dy: 0 };
const reasonOf = (s: GameState, a: Action) => {
  const { state, events } = step(s, a);
  expect(state).toBe(s);
  return events[0].type === "rejected" ? events[0].reason : null;
};

describe("移动与死亡", () => {
  it("撞墙不消耗回合，也不能斜着走", () => {
    expect(reasonOf(stateIn(room(), {}, { pos: at(20, 5) }), right)).toBe("wall");
    expect(reasonOf(stateIn(room()), { type: "move", dx: 1, dy: 1 })).toBe("wall");
  });

  it("不改动传入的状态", () => {
    const s = stateIn(room(), { lamp: 1, oil: 2, ration: 1 });
    const before = structuredClone(s);
    step(s, right);
    step(s, { type: "drop", item: "ration" });
    expect(s).toEqual(before);
  });

  it.each(STATS)("%s 归零就死，并记下死因", (stat) => {
    const stats = { food: 50, water: 50, strength: 50, spirit: 50, [stat]: 0.01 };
    const { state, events } = step(stateIn(room(), {}, { stats }), right);
    expect(state.status).toBe("dead");
    expect(state.causes).toEqual([stat]);
    expect(state.stats[stat]).toBe(0);
    expect(events).toContainEqual({ type: "died", causes: [stat] });
    expect(reasonOf(state, right)).toBe("over");
  });

  it("跌破 25 时只警告一次", () => {
    const first = step(stateIn(room(), {}, { stats: { food: 25.1, water: 90, strength: 90, spirit: 90 } }), right);
    expect(first.events).toContainEqual({ type: "low", stat: "food" });
    expect(step(first.state, right).events).not.toContainEqual({ type: "low", stat: "food" });
  });
});

describe("照明", () => {
  it("自动添油，用完后变黑、视野变小", () => {
    let s = step(stateIn(room(), { lamp: 1, oil: 1 }), right).state;
    expect(s.bag.oil).toBe(0);
    expect(s.lampFuel).toBe(149);
    const litCells = visibleCells(s).length;
    s = { ...s, lampFuel: 1 };
    const out = step(s, right);
    expect(out.events).toContainEqual({ type: "oilOut" });
    expect(isLit(out.state)).toBe(false);
    expect(visibleCells(out.state).length).toBeLessThan(litCells);
  });

  it("关灯不耗油", () => {
    const off = step(stateIn(room(), { lamp: 1, oil: 1 }), { type: "toggleLamp" }).state;
    expect(step(off, right).state.bag.oil).toBe(1);
    expect(reasonOf(stateIn(room()), { type: "toggleLamp" })).toBe("noLamp");
  });

  it("墙会挡住视线", () => {
    const s = stateIn(room({}, { [at(7, 5)]: "#" }), { lamp: 1, oil: 1 });
    expect(visibleCells(s)).toContain(at(7, 5));
    expect(visibleCells(s)).not.toContain(at(8, 5));
  });
});

describe("背包", () => {
  it("标准包重 16.8 kg、占 12 格，还装得下遗物", () => {
    expect(bagWeight(STANDARD_PACK)).toBe(16.8);
    expect(bagSlots(STANDARD_PACK)).toBe(12);
    expect(bagWeight({ ...STANDARD_PACK, relic: 1 })).toBeLessThanOrEqual(20);
  });

  it("超重、超格或带了不该带的东西都不能出发", () => {
    expect(canPack(makeBag({ water: 10, wood: 6, ration: 3 }))).toBe(false);
    expect(canPack(makeBag({ tent: 2 }))).toBe(false);
    expect(canPack(makeBag({ relic: 1 }))).toBe(false);
    expect(() => newGame(1, "ice", makeBag({ crystal: 1 }))).toThrow();
  });

  it("格子明细与占格数一致，喝水不会多占格", () => {
    for (const bag of [STANDARD_PACK, makeBag({ water: 3, emptyBag: 2, crystal: 4 })]) {
      expect(bagCells(bag).reduce((n, c) => n + c.slots, 0)).toBe(bagSlots(bag));
    }
    expect(bagSlots(makeBag({ water: 1, emptyBag: 1 }))).toBe(bagSlots(makeBag({ water: 2 })));
  });

  it("吃喝用药恢复对应要素，满了就不浪费", () => {
    const stats = { food: 50, water: 50, strength: 50, spirit: 50 };
    const s = stateIn(room(), { ration: 1, water: 1, herb: 1 }, { stats });
    expect(step(s, { type: "use", item: "ration" }).state.stats.food).toBeCloseTo(80, 0);
    const drunk = step(s, { type: "use", item: "water" }).state;
    expect(drunk.stats.water).toBeCloseTo(85, 0);
    expect(drunk.bag).toMatchObject({ water: 0, emptyBag: 1 });
    expect(step(s, { type: "use", item: "herb" }).state.stats.strength).toBeCloseTo(70, 0);
    expect(reasonOf(stateIn(room(), { ration: 1 }), { type: "use", item: "ration" })).toBe("statFull");
    expect(reasonOf(s, { type: "use", item: "tent" })).toBe("notUsable");
  });

  it("超重捡不起来，丢掉东西后可以", () => {
    const floor = room({ piles: [{ pos: at(5, 5), item: "relic", count: 1 }] });
    const s = stateIn(floor, { tent: 1, water: 10, wood: 3 });
    expect(interactionAt(s)).toEqual({ type: "pick", item: "relic", fits: false });
    expect(reasonOf(s, { type: "interact" })).toBe("tooHeavy");
    const lighter = step(s, { type: "drop", item: "tent" }).state;
    const picked = step(lighter, { type: "interact" }).state;
    expect(picked.bag.relic).toBe(1);
    expect(floorOf(picked).piles).toEqual([{ pos: at(5, 5), item: "tent", count: 1 }]);
  });

  it("空袋优先灌满，没有空袋就直接喝，水源会枯竭", () => {
    const floor = room({ springs: [{ pos: at(5, 5), left: 3 }] }, { [at(5, 5)]: "~" });
    const stats = { food: 100, water: 40, strength: 100, spirit: 100 };
    let s = step(stateIn(floor, { emptyBag: 2 }, { stats }), { type: "interact" }).state;
    expect(s.bag).toMatchObject({ water: 2, emptyBag: 0 });
    s = step(s, { type: "interact" }).state;
    expect(s.stats.water).toBeGreaterThan(70);
    expect(interactionAt(s)).toBeNull();
  });
});

describe("扎营", () => {
  const stats = { food: 50, water: 50, strength: 30, spirit: 30 };
  const s = stateIn(room(), { tent: 1, wood: 1, tinder: 1 }, { stats, sinceRest: 90 });

  it.each([
    [false, false, 15, -5],
    [true, false, 40, 15],
    [false, true, 25, 15],
    [true, true, 50, 35],
  ])("帐篷 %s、篝火 %s：力量 %i、精神 %i", (tent, fire, strength, spirit) => {
    expect(campDelta(s, { tent, fire })).toEqual({ food: -8, water: -8, strength, spirit });
    const after = step(s, { type: "camp", tent, fire }).state;
    expect(after.stats).toEqual({ food: 42, water: 42, strength: 30 + strength, spirit: 30 + spirit });
    expect(after.sinceRest).toBe(0);
  });

  it("寒冷中露宿恢复更少，斗篷能抵消", () => {
    const cold = room({ temps: room().temps.map(() => 0) });
    expect(campDelta(stateIn(cold), { tent: false, fire: false }).strength).toBe(5);
    expect(campDelta(stateIn(cold, { cloak: 1 }), { tent: false, fire: false }).strength).toBe(15);
  });

  it("消耗耐久和柴火，用尽后从背包消失", () => {
    const worn = step({ ...s, tentUses: 1, tinderUses: 1 }, { type: "camp", tent: true, fire: true });
    expect(worn.state.bag).toMatchObject({ tent: 0, wood: 0, tinder: 0 });
    expect(worn.events.filter((e) => e.type === "wornOut")).toHaveLength(2);
    expect(reasonOf(worn.state, { type: "camp", tent: true, fire: false })).toBe("noTent");
    expect(reasonOf(worn.state, { type: "camp", tent: false, fire: true })).toBe("noFire");
  });

  it("篝火照亮并温暖 3 格内，离开本层就熄灭", () => {
    const upper = room({ down: at(6, 5) }, { [at(6, 5)]: ">" });
    const { state: camped, events } = step({ ...s, floors: [upper] }, { type: "camp", tent: false, fire: true });
    expect(events).toContainEqual({ type: "camped", tent: false, bedroll: false, fire: true });
    expect(camped.floors[0].fires).toEqual([at(5, 4)]);
    expect(feltTemp(camped)).toBe(29);
    expect(feltTemp(camped, at(8, 5))).toBe(14);
    expect(isLit(camped)).toBe(true);
    const below = step(step(camped, right).state, { type: "interact" }).state;
    expect(below.layer).toBe(2);
    expect(below.floors[0].fires).toEqual([]);
  });

  it("可能会饿死在营地里；出入口不能扎营", () => {
    const hungry = { ...s, stats: { ...stats, food: 5 } };
    expect(step(hungry, { type: "camp", tent: true, fire: true }).state.causes).toEqual(["food"]);
    expect(reasonOf({ ...s, pos: at(1, 1) }, { type: "camp", tent: true, fire: true })).toBe("badSpot");
  });
});

describe("上下层与出洞", () => {
  it("来回时保留地图、位置和已取走的东西", () => {
    const s = newGame(3, "limestone", STANDARD_PACK);
    const atDown = { ...s, pos: s.floors[0].down! };
    const second = step(atDown, { type: "interact" }).state;
    expect(second.pos).toBe(second.floors[1].up);
    const back = step(second, { type: "interact" }).state;
    expect(back).toMatchObject({ layer: 1, pos: s.floors[0].down });
    expect(back.floors[1]).toEqual(second.floors[1]);
  });

  it("从洞口离开就算生还", () => {
    const s = stateIn(room(), { relic: 1 }, { pos: at(1, 1) });
    expect(step(s, { type: "interact" }).state.status).toBe("escaped");
  });
});
