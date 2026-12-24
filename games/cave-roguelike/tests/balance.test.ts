import { describe, expect, it } from "vitest";
import { CAVE_IDS, type CaveId } from "../src/data/caves";
import { STANDARD_PACK, type Bag } from "../src/data/items";
import { BEST, NEW_BEST, NEW_PACKS, PACKS, PEAKS } from "../tools/packs";
import { canPack } from "../src/core/bag";
import { simulate } from "../tools/simulate";

// 局数比 `npm run balance` 少，区间相应放宽约 5 个百分点；种子固定，结果不会抖动。
const GAMES = 120;
const survival = (cave: CaveId, pack: string) => simulate(cave, PACKS[pack], GAMES).survival;
const SPECIAL = ["守夜包", "御寒包", "多水包"];

describe("平衡（真实核心代码 + 机器人）", () => {
  it.each([
    ["limestone", "守夜包", 0.88, 1],
    ["ice", "御寒包", 0.65, 0.9],
    ["hot", "多水包", 0.65, 0.9],
  ] as const)("%s 最适合带%s，生还率达标", (cave, best, min, max) => {
    const rate = survival(cave, best);
    expect(rate).toBeGreaterThan(min);
    expect(rate).toBeLessThanOrEqual(max);
    for (const other of ["标准包", ...SPECIAL.filter((p) => p !== best)]) expect(survival(cave, other)).toBeLessThan(rate);
  });

  it.each([
    ["ice", "标准包"],
    ["ice", "多水包"],
    ["ice", "不带灯"],
    ["ice", "少食水"],
    ["hot", "标准包"],
    ["hot", "御寒包"],
    ["hot", "少食水"],
    ["limestone", "不带灯"],
    ["limestone", "无帐篷柴火"],
  ] as const)("%s 带错包（%s）低于 55%%", (cave, pack) => expect(survival(cave, pack)).toBeLessThan(0.6));

  it("用上新物品的包也在目标区间，而且一换洞窟就不行", () => {
    const rate = (cave: CaveId, bag: Bag) => simulate(cave, bag, GAMES).survival;
    for (const cave of CAVE_IDS) {
      const best = rate(cave, NEW_PACKS[NEW_BEST[cave]]);
      expect(best, cave).toBeGreaterThan(cave === "limestone" ? 0.88 : 0.65);
      if (cave !== "limestone") expect(best, cave).toBeLessThanOrEqual(0.9);
      for (const [name, bag] of Object.entries(NEW_PACKS)) if (name !== NEW_BEST[cave]) expect(rate(cave, bag), `${cave} ${name}`).toBeLessThan(best);
    }
    expect(new Set(Object.values(NEW_BEST)).size).toBe(3);
  });

  it("解锁新物品不会明显抬高上限；没有一套包在三种洞窟里都最好", () => {
    for (const cave of CAVE_IDS) {
      const { initial, full } = PEAKS[cave];
      expect(canPack(initial) && canPack(full)).toBe(true);
      const top = simulate(cave, initial, GAMES).survival;
      expect(simulate(cave, full, GAMES).survival - top).toBeLessThan(0.05);
      for (const other of CAVE_IDS) if (other !== cave) expect(simulate(cave, PEAKS[other].full, GAMES).survival, `${cave} ${other}`).toBeLessThan(top);
      expect(top).toBeGreaterThanOrEqual(survival(cave, BEST[cave]) - 0.02);
    }
  });

  it("空包必死", () => expect(survival("limestone", "空包")).toBe(0));

  it("从不扎营时很难活着回来", () => {
    expect(simulate("limestone", STANDARD_PACK, 60, { neverCamp: true }).survival).toBeLessThan(0.2);
  });

  it.each([
    ["limestone", "守夜包"],
    ["ice", "御寒包"],
    ["hot", "多水包"],
  ] as const)("%s 的危险躲得开，硬闯则平均每 20 步损失 5 到 10 点", (cave, pack) => {
    expect(simulate(cave, PACKS[pack], 60).lossPer20).toBeLessThan(1);
    const { lossPer20 } = simulate(cave, PACKS[pack], 60, { careless: true });
    expect(lossPer20).toBeGreaterThan(5);
    expect(lossPer20).toBeLessThan(10);
  });
});
