import { describe, expect, it } from "vitest";
import type { CaveId } from "../src/data/caves";
import { STANDARD_PACK } from "../src/data/items";
import { PACKS } from "../tools/packs";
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
