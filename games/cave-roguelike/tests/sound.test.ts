import { expect, it } from "vitest";
import { ambienceOf, cuesOf } from "../src/audio/cues";
import { AMBIENCES, SOUNDS, type Layer } from "../src/audio/sounds";
import { floorOf, newGame, step } from "../src/core/game";
import type { Action, GameEvent } from "../src/core/types";
import { CAVE_IDS } from "../src/data/caves";
import { STANDARD_PACK } from "../src/data/items";
import { DEFAULT_SOUND, loadSound, saveSound } from "../src/save/settings";
import { play } from "../tools/bot";
import { BEST, PACKS } from "../tools/packs";

it("每个音效的参数都能安全播放", () => {
  for (const [id, { layers }] of Object.entries(SOUNDS)) {
    expect(layers.length, id).toBeGreaterThan(0);
    for (const l of layers as readonly Layer[]) {
      // 指数渐变碰到 0 会抛错；过长的声音会糊在一起。
      expect(Math.min(l.from, l.to ?? 1, l.decay, l.gain), id).toBeGreaterThan(0);
      expect((l.at ?? 0) + (l.attack ?? 0) + l.decay, id).toBeLessThan(3);
    }
  }
  for (const a of Object.values(AMBIENCES)) for (const bed of a.beds) expect(bed.swell).toBeLessThan(bed.gain);
});

it("三个洞窟从头走到尾，每一步的声音都有定义，危险和受伤必有声音", () => {
  const heard = new Set<string>();
  for (const cave of CAVE_IDS) {
    for (let seed = 1; seed <= 15; seed++) {
      const bag = PACKS[BEST[cave]];
      let state = newGame(seed, cave, bag);
      for (const action of play(seed, cave, bag, { loot: true }).actions) {
        const next = step(state, action);
        const cues = cuesOf(state, next.state, next.events);
        for (const c of cues) {
          expect(c.id in SOUNDS && (c.gain ?? 1) > 0 && (c.gain ?? 1) <= 1, c.id).toBe(true);
          heard.add(c.id);
        }
        expect(new Set(cues.map((c) => c.id)).size).toBe(cues.length);
        const needs = (type: GameEvent["type"], ids: string[]) => {
          if (next.events.some((e) => e.type === type)) expect(cues.some((c) => ids.includes(c.id)), type).toBe(true);
        };
        needs("hazardSeen", ["warning"]);
        needs("roused", ["roused"]);
        needs("hurt", ["rockfall", "iceBreak", "steam", "bite", "bats"]);
        needs("died", ["died"]);
        needs("escaped", ["escaped"]);
        state = next.state;
      }
    }
  }
  for (const id of ["stepLimestone", "stepIce", "stepHot", "relic", "camp", "descend", "ascend", "steam", "bubble"]) expect(heard).toContain(id);
});

it("没看见的喷口不会先从声音里泄露", () => {
  const state = newGame(3, "hot", STANDARD_PACK);
  const vent = { kind: "vent" as const, cells: [state.pos + 2], spent: false, offset: 0 };
  const listen = (seen: number) => {
    const floors = state.floors.map((f) => ({ ...f, beasts: [], hazards: [vent], seen: f.seen.map(() => seen) }));
    return [0, 1, 2, 3].flatMap((turns) => cuesOf(state, { ...state, floors, turns }, []).map((c) => c.id));
  };
  expect(listen(0)).toEqual([]);
  expect(listen(1)).toEqual(["bubble", "steam"]);
});

it("环境声跟着洞窟走，靠近篝火才有火声", () => {
  const state = newGame(3, "ice", { ...STANDARD_PACK });
  expect(Object.keys(ambienceOf(state))).toEqual(["ice"]);
  const camp: Action = { type: "camp", tent: true, fire: true };
  const side = [-1, 1].map((dx) => step(state, { type: "move", dx, dy: 0 }).state).find((s) => s.pos !== state.pos)!;
  const lit = step(side, camp).state;
  expect(floorOf(lit).fires).toHaveLength(1);
  expect(ambienceOf(lit).fire).toBeGreaterThan(0.5);
});

it("声音设置能存能取，坏数据和不可用的存储都退回默认", () => {
  const data = new Map<string, string>();
  const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
  expect(loadSound(store)).toEqual(DEFAULT_SOUND);
  saveSound(store, { effects: 0, ambience: 10, muted: true });
  expect(loadSound(store)).toEqual({ effects: 0, ambience: 10, muted: true });
  data.set("cave-roguelike/settings", '{"effects":99,"ambience":"loud","muted":1}');
  expect(loadSound(store)).toEqual(DEFAULT_SOUND);
  data.set("cave-roguelike/settings", "{oops");
  expect(loadSound(store)).toEqual(DEFAULT_SOUND);
  const broken = { getItem: () => { throw new Error("禁用"); }, setItem: () => { throw new Error("禁用"); }, removeItem: () => {} };
  expect(loadSound(broken)).toEqual(DEFAULT_SOUND);
  expect(() => saveSound(broken, DEFAULT_SOUND)).not.toThrow();
});
