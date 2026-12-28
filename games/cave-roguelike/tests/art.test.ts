import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CELLS, MAP_W, xOf, yOf } from "../src/core/grid";
import { newGame, step } from "../src/core/game";
import type { GameState, Hazard } from "../src/core/types";
import { CAVE_IDS, type CaveId } from "../src/data/caves";
import { VENT_ERUPTS, VENT_WARNING, type HazardKind } from "../src/data/dangers";
import { STANDARD_PACK } from "../src/data/items";
import { paintHazard } from "../src/render/hazards";
import { ENDING_IDS } from "../src/data/story";
import { EndingScene } from "../src/render/ending";
import { SPOT_ART, TAKEN_ART, PORTRAITS } from "../src/render/story-art";
import * as gear from "../src/render/gear-art";
import * as icons from "../src/render/icons";
import { CAVE_COLORS, COLORS, ink, LIGHT, LUMA, SHADOWS } from "../src/render/palette";
import { Frame, type Art } from "../src/render/raster";
import { Scene } from "../src/render/scene";
import * as sprites from "../src/render/sprites";
import { paintTerrain, TILE } from "../src/render/terrain";
import { TitleScene } from "../src/render/title";

const isArt = (v: unknown): v is Art => Array.isArray(v) && typeof v[0] === "string";
const collect = (v: unknown): Art[] => (isArt(v) ? [v] : typeof v === "object" && v !== null ? Object.values(v).flatMap(collect) : []);

it("主调色板正好 32 色，没有重复", () => {
  expect(COLORS).toHaveLength(32);
  expect(new Set(COLORS).size).toBe(32);
});

it("字符画每行一样宽，只用调色板里的颜色", () => {
  const arts = [...collect(icons), ...collect(sprites), ...collect(SPOT_ART), ...collect(TAKEN_ART), ...collect(PORTRAITS)];
  expect(arts.length).toBeGreaterThan(80);
  for (const art of arts) {
    for (const row of art) {
      expect(row, art.join("\n")).toHaveLength(art[0].length);
      for (const c of row) if (c !== ".") ink(c);
    }
  }
  for (const art of [...Object.values(icons.ITEM_ART), ...Object.values(icons.STAT_ART)]) expect([art.length, art[0].length]).toEqual([12, 12]);
});

it("角色每个朝向都有 2 帧待机和 4 帧行走，都是 16 × 16", () => {
  for (const { idle, walk } of Object.values(sprites.HERO_ART)) {
    expect([idle.length, walk.length]).toEqual([2, 4]);
    for (const art of [...idle, ...walk]) expect([art.length, art[0].length]).toEqual([16, 16]);
    expect(idle[0]).not.toEqual(idle[1]);
    expect(new Set([walk[0], walk[1], walk[2]].map((a) => a.join())).size).toBe(3);
  }
});

describe("地图上的装备外观", () => {
  const FACINGS = ["up", "down", "left", "right"] as const;
  const GROUPS: gear.Look[][] = [
    [{}, { head: "hat" }, { head: "lampHelm" }],
    [{}, { cloak: "cloak" }, { cloak: "mantle" }],
    [{}, { back: "strap" }, { back: "rig" }, { back: "frame" }],
    [{}, { staff: "staff" }, { staff: "ironStaff" }],
  ];
  const render = (look: gear.Look, facing: (typeof FACINGS)[number]) => {
    const frame = new Frame(16, 16);
    frame.draw(sprites.HERO_ART[facing].idle[0]!, 0, 0);
    for (const layer of gear.gearLayers(look, facing)) frame.draw(layer, 0, 0);
    return frame.px;
  };
  const changed = (a: Uint8Array, b: Uint8Array) => a.filter((color, i) => color !== b[i]).length;

  it.each(FACINGS)("朝 %s 时头盔、斗篷、背包、手杖换哪种都认得出", (facing) => {
    for (const group of GROUPS) {
      const frames = group.map((look) => render(look, facing));
      for (const [i, a] of frames.entries()) for (const [j, b] of frames.entries()) if (j > i) expect(changed(a, b), `${JSON.stringify(group[i])} 和 ${JSON.stringify(group[j])}`).toBeGreaterThanOrEqual(6);
    }
    expect(changed(render({ head: "lampHelm", hookLit: true }, facing), render({ head: "lampHelm" }, facing))).toBeGreaterThanOrEqual(2);
  });

  it("叠上去的图是 16 像素宽，只用调色板里的颜色", () => {
    for (const facing of FACINGS) {
      for (const look of GROUPS.flat()) for (const layer of gear.gearLayers(look, facing)) for (const row of layer) expect(row).toHaveLength(16);
      for (const look of GROUPS.flat()) expect(() => render(look, facing)).not.toThrow();
    }
  });

  it("什么都没穿时还是原来的小人", () => {
    expect(gear.gearLayers(gear.lookOf({}, true), "down")).toEqual([]);
    expect(gear.gearLayers(gear.lookOf({ left: "lamp", top: "linen", shoes: "boots" }, true), "down")).toEqual([]);
  });
});

it("界面样式也只用这 32 色", () => {
  const css = readFileSync(new URL("../src/ui/style.css", import.meta.url), "utf8");
  for (const [hex] of css.matchAll(/#[0-9a-f]{3,8}\b/gi)) expect(COLORS).toContain(hex);
});

describe.each(CAVE_IDS)("%s 的地形", (cave) => {
  it("只用自己的 8 种环境色和阴影", () => {
    expect(new Set(CAVE_COLORS[cave]).size).toBe(8);
    const allowed = new Set([...CAVE_COLORS[cave], ...SHADOWS].map(ink));
    for (const seed of [3, 7]) {
      const floor = newGame(seed, cave, STANDARD_PACK).floors[0];
      const { px } = paintTerrain(floor, cave, true);
      const doors = [floor.up, floor.down];
      const strange = px.findIndex((c, i) => !allowed.has(c) && !doors.includes(Math.floor(i / (MAP_W * TILE) / TILE) * MAP_W + Math.floor((i % (MAP_W * TILE)) / TILE)));
      expect(strange).toBe(-1);
    }
  });

  it("每格中心是墙是路，与规则一致", () => {
    const floor = newGame(5, cave, STANDARD_PACK).floors[0];
    const frame = paintTerrain(floor, cave, true);
    const bare = paintTerrain({ ...floor, tiles: ".".repeat(CELLS) }, cave, true);
    for (let p = 0; p < CELLS; p++) {
      if (floor.tiles[p] !== "#") continue;
      let changed = 0;
      for (let y = 5; y < 11; y++) for (let x = 5; x < 11; x++) if (at(frame, p, x, y) !== at(bare, p, x, y)) changed++;
      expect(changed).toBeGreaterThan(18);
    }
  });
});

const at = (frame: Frame, p: number, x: number, y: number) => frame.px[(yOf(p) * TILE + y) * frame.w + xOf(p) * TILE + x];

/** 找一片危险，分别画出有它和没有它的那一格，数出亮度差得够多的像素。 */
function difference(kind: HazardKind, cave: CaveId, table: Uint8Array, a: Partial<Look> | null, b: Partial<Look> | null): number {
  const cell = 10 * MAP_W + 10;
  const floor = { ...newGame(1, cave, STANDARD_PACK).floors[0], tiles: ".".repeat(CELLS), up: 0, down: null };
  const hazard: Hazard = { kind, cells: [cell, cell + 1], spent: false, offset: 0 };
  const paint = (look: Partial<Look> | null) => {
    const frame = paintTerrain(floor, cave, false);
    if (look) for (const c of hazard.cells) paintHazard(frame, xOf(c) * TILE, yOf(c) * TILE, { ...hazard, spent: look.spent ?? false }, c, { phase: 0, now: 0, since: 9999, still: true, ...look });
    return frame;
  };
  const [one, two] = [paint(a), paint(b)];
  let count = 0;
  for (let y = -8; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const [p, q] = [one, two].map((f) => LUMA[table[at(f, cell, x, y)]]);
      if ((Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05) > 1.35) count++;
    }
  }
  return count;
}
type Look = { phase: number; spent: boolean };

describe("危险的预兆不靠颜色也认得出（只比较亮度，且按静止画面算）", () => {
  const levels = { 灯下: LIGHT.lamp[3], 灯光边缘: LIGHT.lamp[2], 摸黑: LIGHT.keen, 火边: LIGHT.fire[5] };
  const kinds: [HazardKind, CaveId][] = [
    ["rockfall", "limestone"],
    ["rockfall", "ice"],
    ["rockfall", "hot"],
    ["thinIce", "ice"],
    ["vent", "hot"],
  ];
  for (const [kind, cave] of kinds) {
    it.each(Object.entries(levels))(`${cave} 的 ${kind}：%s`, (_, table) => {
      expect(difference(kind, cave, table, {}, null)).toBeGreaterThan(40);
    });
  }

  it("在灯光最外圈、摸黑的边缘和走远以后的记忆里，危险仍比周围显眼", () => {
    const base = newGame(1, "limestone", STANDARD_PACK);
    const pos = 12 * MAP_W + 20;
    for (const [name, lampOn, reach] of [["灯光最外圈", true, 4], ["摸黑边缘", false, 2], ["记忆", true, 7]] as const) {
      const cell = pos + reach;
      const draw = (hazards: Hazard[]) => {
        const floor = { ...base.floors[0], tiles: ".".repeat(CELLS), seen: Array(CELLS).fill(1), up: 0, down: null, piles: [], beasts: [], sites: [], springs: [], hazards };
        const scene = new Scene();
        scene.still = true;
        scene.setState({ ...base, pos, lampOn, floors: [floor] }, [], 0);
        const frame = new Frame(320, 180);
        scene.paint(frame, 0);
        return frame;
      };
      const [plain, marked] = [draw([]), draw([{ kind: "rockfall", cells: [cell], spent: false, offset: 0 }])];
      let count = 0;
      for (let y = 82; y < 98; y++) {
        for (let x = 152 + reach * TILE; x < 168 + reach * TILE; x++) {
          const [p, q] = [plain, marked].map((f) => LUMA[f.px[y * f.w + x]] + 0.05);
          if (Math.max(p, q) / Math.min(p, q) > 1.35) count++;
        }
      }
      expect(count, name).toBeGreaterThan(40);
    }
  });

  it("喷口的平静、预警、喷发后三种形状互不相同", () => {
    for (const table of [LIGHT.lamp[3], LIGHT.lamp[2], LIGHT.keen]) {
      expect(difference("vent", "hot", table, { phase: 0 }, { phase: VENT_WARNING })).toBeGreaterThan(30);
      expect(difference("vent", "hot", table, { phase: 0 }, { phase: VENT_ERUPTS })).toBeGreaterThan(12);
      expect(difference("vent", "hot", table, { phase: VENT_WARNING }, { phase: VENT_ERUPTS })).toBeGreaterThan(30);
    }
  });

  it("触发过的落石和薄冰看得出已经失效", () => {
    expect(difference("rockfall", "limestone", LIGHT.lamp[3], {}, { spent: true })).toBeGreaterThan(60);
    expect(difference("thinIce", "ice", LIGHT.lamp[3], {}, { spent: true })).toBeGreaterThan(60);
  });
});

describe("场景", () => {
  const render = (scene: Scene, now: number) => {
    const frame = new Frame(320, 180);
    scene.paint(frame, now);
    return frame.px.slice();
  };
  const opened = (state: GameState) => {
    const scene = new Scene();
    scene.setState(state, [], 0);
    return scene;
  };

  it("画画面不改动游戏状态", () => {
    const state = newGame(4, "hot", STANDARD_PACK);
    const before = JSON.stringify(state);
    render(opened(state), 500);
    expect(JSON.stringify(state)).toBe(before);
  });

  it("有灯时会晃动；减少动态效果时画面完全静止，走一步直接到位", () => {
    const state = newGame(4, "ice", STANDARD_PACK);
    const scene = opened(state);
    expect(render(scene, 1000)).not.toEqual(render(scene, 1700));

    scene.still = true;
    expect(render(scene, 1000)).toEqual(render(scene, 1700));
    const moved = [-1, 1].map((dx) => step(state, { type: "move", dx, dy: 0 })).find((r) => r.state.pos !== state.pos)!;
    scene.setState(moved.state, moved.events, 2000);
    expect(render(scene, 2001)).toEqual(render(scene, 3000));
  });

  it("点亮油灯、篝火旁和摸黑，画面亮度依次分明", () => {
    const state = newGame(4, "limestone", STANDARD_PACK);
    const light = (s: GameState) => {
      const scene = opened(s);
      scene.still = true;
      return render(scene, 0).reduce((sum, c) => sum + LUMA[c], 0);
    };
    const dark = { ...state, lampOn: false };
    const fire = { ...dark, floors: dark.floors.map((f) => ({ ...f, fires: [dark.pos + 1] })) };
    expect(light(state)).toBeGreaterThan(light(dark) * 1.5);
    expect(light(fire)).toBeGreaterThan(light(state) * 1.1);
  });

  it("三张结局画铺满各种窗口，静止时不动，彼此不同", () => {
    for (const [w, h] of [[320, 180], [427, 240], [195, 380]]) {
      const shots = ENDING_IDS.map((id) => {
        const scene = new EndingScene(id);
        scene.still = true;
        const [a, b] = [new Frame(w, h), new Frame(w, h)];
        scene.paint(a, 0);
        scene.paint(b, 5000);
        expect(a.px).toEqual(b.px);
        expect(a.px.every((c) => c < 32)).toBe(true);
        return a.px.join();
      });
      expect(new Set(shots).size).toBe(3);
    }
  });

  it("标题画面铺满各种窗口，静止时不动", () => {
    for (const [w, h] of [[320, 180], [427, 240], [380, 300]]) {
      const scene = new TitleScene();
      scene.still = true;
      const [a, b] = [new Frame(w, h), new Frame(w, h)];
      scene.paint(a, 0);
      scene.paint(b, 5000);
      expect(a.px).toEqual(b.px);
      expect(a.px.every((c) => c < 32)).toBe(true);
    }
  });
});
