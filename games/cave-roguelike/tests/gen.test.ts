import { describe, expect, it } from "vitest";
import { CELLS, flood } from "../src/core/grid";
import { Rng } from "../src/core/rng";
import { LAYERS, layerTemp } from "../src/data/caves";
import { generateFloor } from "../src/gen/floor";

describe("洞窟生成", () => {
  it("1000 个种子都连通，目标和水源都走得到", () => {
    for (let seed = 1; seed <= 1000; seed++) {
      const layer = (seed % LAYERS) + 1;
      const floor = generateFloor(new Rng(seed), "limestone", layer);
      const { dist, order } = flood(floor.up, (p) => floor.tiles[p] !== "#");
      expect(order.length).toBe([...floor.tiles].filter((t) => t !== "#").length);

      const relic = floor.piles.find((p) => p.item === "relic");
      const goal = layer === LAYERS ? relic!.pos : floor.down!;
      expect(relic !== undefined).toBe(layer === LAYERS);
      expect(dist[goal]).toBeGreaterThanOrEqual(25);
      expect(dist[goal]).toBeLessThanOrEqual(45);
      expect(floor.springs.length).toBeGreaterThanOrEqual(1);

      const spots = [floor.up, goal, ...floor.springs.map((s) => s.pos), ...floor.piles.filter((p) => p !== relic).map((p) => p.pos)];
      expect(new Set(spots).size).toBe(spots.length);
      for (const p of spots) expect(dist[p]).toBeGreaterThanOrEqual(0);
    }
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
