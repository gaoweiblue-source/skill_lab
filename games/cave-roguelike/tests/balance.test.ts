import { describe, expect, it } from "vitest";
import { STANDARD_PACK } from "../src/data/items";
import { PACKS } from "../tools/packs";
import { simulate } from "../tools/simulate";

// 局数比 `npm run balance` 少，区间相应放宽约 5 个百分点；种子固定，结果不会抖动。
const GAMES = 200;
const survival = (cave: "limestone" | "ice", pack: string) => simulate(cave, PACKS[pack], GAMES).survival;

describe("平衡（真实核心代码 + 机器人）", () => {
  it("溶洞带标准包很稳", () => expect(survival("limestone", "标准包")).toBeGreaterThan(0.9));

  it("冰窟带对御寒包，生还率在 70% 到 85%", () => {
    const rate = survival("ice", "御寒包");
    expect(rate).toBeGreaterThan(0.65);
    expect(rate).toBeLessThan(0.9);
  });

  it.each([
    ["ice", "标准包"],
    ["ice", "不带灯"],
    ["ice", "无帐篷柴火"],
    ["ice", "少食水"],
    ["limestone", "不带灯"],
    ["limestone", "无帐篷柴火"],
    ["limestone", "少食水"],
  ] as const)("%s 带错包（%s）低于 55%%", (cave, pack) => expect(survival(cave, pack)).toBeLessThan(0.6));

  it("空包必死", () => expect(survival("limestone", "空包")).toBe(0));

  it("从不扎营时，力量会成为主要死因", () => {
    const { causes, survival: rate } = simulate("limestone", STANDARD_PACK, 100, { neverCamp: true });
    expect(rate).toBeLessThan(0.2);
    expect(causes.strength ?? 0).toBeGreaterThan(70);
  });
});
