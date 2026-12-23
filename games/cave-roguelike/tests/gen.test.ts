import { describe, expect, it } from "vitest";
import { CELLS, distance, flood } from "../src/core/grid";
import { Rng } from "../src/core/rng";
import { CAVE_IDS, CAVES, LAYERS, layerTemp } from "../src/data/caves";
import { generateFloor, HAZARD_GAP } from "../src/gen/floor";

describe("洞窟生成", () => {
  it.each(CAVE_IDS)("%s 的 600 个种子都连通，目标、水源、物品和事件点都走得到且互不重叠", (cave) => {
    for (let seed = 1; seed <= 600; seed++) {
      const layer = (seed % LAYERS) + 1;
      const floor = generateFloor(new Rng(seed), cave, layer);
      const { dist, order } = flood(floor.up, (p) => floor.tiles[p] !== "#");
      expect(order.length).toBe([...floor.tiles].filter((t) => t !== "#").length);

      const relic = floor.piles.find((p) => p.item === "relic");
      const goal = layer === LAYERS ? relic!.pos : floor.down!;
      expect(relic !== undefined).toBe(layer === LAYERS);
      expect(dist[goal]).toBeGreaterThanOrEqual(25);
      expect(dist[goal]).toBeLessThanOrEqual(45);
      expect(floor.springs.length).toBeGreaterThanOrEqual(1);

      const spots = [
        floor.up,
        goal,
        ...floor.springs.map((s) => s.pos),
        ...floor.piles.filter((p) => p !== relic).map((p) => p.pos),
        ...floor.sites.map((s) => s.pos),
        ...floor.hazards.flatMap((h) => h.cells),
      ];
      expect(new Set(spots).size).toBe(spots.length);
      for (const p of spots) expect(dist[p]).toBeGreaterThanOrEqual(0);
    }
  });

  it.each(CAVE_IDS)("%s 的危险互相隔开，不会堵在出入口，也不会连着踩", (cave) => {
    const total = { hazards: 0, beasts: 0, sites: 0 };
    for (let seed = 1; seed <= 300; seed++) {
      const floor = generateFloor(new Rng(seed), cave, (seed % LAYERS) + 1);
      const goal = floor.down ?? floor.piles.find((p) => p.item === "relic")!.pos;
      const groups = [...floor.hazards.map((h) => h.cells), ...floor.beasts.map((b) => [b.home])];
      groups.forEach((cells, i) => {
        for (const p of cells) {
          expect(Math.min(distance(p, floor.up), distance(p, goal))).toBeGreaterThanOrEqual(3);
          for (const other of groups.slice(i + 1).flat()) expect(distance(p, other)).toBeGreaterThanOrEqual(HAZARD_GAP);
        }
      });
      for (const b of floor.beasts) expect(distance(b.home, floor.up)).toBeGreaterThanOrEqual(6);
      total.hazards += floor.hazards.length;
      total.beasts += floor.beasts.length;
      total.sites += floor.sites.length;
    }
    expect(total.hazards / 300).toBeGreaterThan(CAVES[cave].hazards.length * 0.85);
    expect(total.beasts / 300).toBeGreaterThan(CAVES[cave].beasts.length * 0.85);
    expect(total.sites / 300).toBeGreaterThan(1.2);
  });

  it("同一个种子得到同一张图", () => {
    expect(generateFloor(new Rng(42), "ice", 2)).toEqual(generateFloor(new Rng(42), "ice", 2));
    expect(generateFloor(new Rng(42), "ice", 2)).not.toEqual(generateFloor(new Rng(43), "ice", 2));
  });

  it("温度围绕本层均值波动不超过 4°C，相邻格变化平缓", () => {
    const { temps } = generateFloor(new Rng(9), "ice", 3);
    expect(temps).toHaveLength(CELLS);
    for (const t of temps) expect(Math.abs(t - layerTemp("ice", 3))).toBeLessThanOrEqual(4);
    for (let p = 1; p < 40; p++) expect(Math.abs(temps[p] - temps[p - 1])).toBeLessThan(1.2);
  });
});
