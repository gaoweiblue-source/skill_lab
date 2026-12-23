import type { CaveId } from "../data/caves";

/**
 * 全局 32 色。每行：画素材用的字符、颜色、暗一档时换成哪个颜色。
 * 光照只在这 32 色之间换色，不产生新颜色。
 */
const MASTER: readonly (readonly [key: string, hex: string, darker: string])[] = [
  ["0", "#0d0b12", "0"],
  ["k", "#1c1722", "0"],
  ["K", "#332a38", "k"],
  ["G", "#4e4550", "K"],
  ["g", "#7b727a", "G"],
  ["W", "#b5aca8", "g"],
  ["w", "#f4efe4", "W"],
  // 土石与木头
  ["1", "#3d2e2b", "k"],
  ["2", "#5c4638", "1"],
  ["3", "#80624a", "2"],
  ["4", "#aa8761", "3"],
  ["t", "#d8b985", "4"],
  // 冰与水
  ["5", "#172344", "k"],
  ["6", "#24406c", "5"],
  ["B", "#356594", "6"],
  ["b", "#4f97c4", "B"],
  ["c", "#93d3e3", "b"],
  ["C", "#def8f6", "c"],
  // 赭红岩与火
  ["7", "#311a22", "k"],
  ["8", "#57292b", "7"],
  ["R", "#7f3f33", "8"],
  ["9", "#b45f3d", "R"],
  ["o", "#e5883f", "9"],
  ["y", "#f8b843", "o"],
  ["Y", "#ffe893", "y"],
  ["r", "#cf4434", "R"],
  ["s", "#ebb58b", "4"],
  ["e", "#74ab4f", "E"],
  ["E", "#38613d", "1"],
  ["v", "#8b6ad2", "V"],
  ["V", "#4d3888", "K"],
  ["p", "#d7bdf5", "v"],
];

export const COLORS = MASTER.map(([, hex]) => hex);

const INDEX = new Map(MASTER.map(([key], i) => [key, i]));

/** 字符对应的颜色编号；写错字符时立刻报错。 */
export function ink(key: string): number {
  const index = INDEX.get(key);
  if (index === undefined) throw new Error(`调色板里没有 ${key}`);
  return index;
}

export const VOID = ink("0");

const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);

/** 供画布直接写入的 32 位颜色（小端序 ABGR）。 */
export const RGBA = Uint32Array.from(COLORS, (hex) => ((255 << 24) | (channel(hex, 2) << 16) | (channel(hex, 1) << 8) | channel(hex, 0)) >>> 0);

/** 相对亮度，0 到 1。 */
export const LUMA = COLORS.map((hex) => {
  const [r, g, b] = [0, 1, 2].map((i) => {
    const v = channel(hex, i) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
});

const table = (pick: (index: number) => string): Uint8Array => Uint8Array.from(COLORS, (_, i) => ink(pick(i)));
const steps = (limits: readonly (readonly [number, string])[]) => table((i) => limits.find(([max]) => LUMA[i] <= max)![1]);

/** 暗一档。 */
export const DARKER = table((i) => MASTER[i][2]);
const DARKEST = DARKER.map((i) => DARKER[i]);
const SAME = Uint8Array.from(COLORS, (_, i) => i);

/** 记得但看不见的地方：冷灰，只分得清轮廓。 */
export const MEMORY = steps([
  [0.006, "0"],
  [0.08, "k"],
  [0.3, "K"],
  [1, "G"],
]);

/** 摸黑时的两档：没有色相，只剩明暗。 */
const NIGHT_FAR = steps([
  [0.006, "0"],
  [0.05, "k"],
  [0.2, "K"],
  [0.5, "G"],
  [1, "g"],
]);
const NIGHT_NEAR = steps([
  [0.006, "0"],
  [0.03, "k"],
  [0.13, "K"],
  [0.36, "G"],
  [0.7, "g"],
  [1, "W"],
]);

/** 摸黑时最该看清的：自己和危险地形，比周围亮一档。 */
const NIGHT_KEEN = steps([
  [0.006, "0"],
  [0.02, "k"],
  [0.05, "K"],
  [0.2, "G"],
  [0.5, "g"],
  [1, "W"],
]);

/** 靠近火的两圈：外圈把冷色映暖，里圈整个染成橙色。 */
const tint = (map: Record<string, string>) => table((i) => map[MASTER[i][0]] ?? MASTER[i][0]);
const WARM = tint({ K: "1", G: "2", g: "4", W: "t", 1: "2", 2: "3", 3: "4", 4: "t", 5: "1", 6: "2", B: "3", b: "4", c: "t", C: "Y", 7: "8", 8: "R", R: "9", 9: "o", V: "8" });
const GLOW = tint({ K: "8", G: "R", g: "o", W: "Y", 1: "R", 2: "9", 3: "o", 4: "y", t: "Y", 5: "8", 6: "R", B: "9", b: "o", c: "Y", C: "Y", 7: "8", 8: "9", R: "o", 9: "y", E: "4", V: "R" });

/** 每种光从暗到亮的换色表。 */
export const LIGHT = {
  lamp: [MEMORY, DARKEST, DARKER, SAME],
  fire: [MEMORY, DARKEST, DARKER, SAME, WARM, GLOW],
  night: [MEMORY, NIGHT_FAR, NIGHT_NEAR],
  /** 单独一档，给摸黑时的角色和危险地形。 */
  keen: NIGHT_KEEN,
} as const;

/** 每个洞窟的 8 种环境色（字符），都取自主调色板。静态地形只用这些颜色和最暗的两档阴影。 */
export const CAVE_COLORS: Record<CaveId, string> = {
  limestone: "KGg1234t",
  ice: "56BbcCwG",
  hot: "78R9oKG4",
};
export const SHADOWS = "0k";

/** 被晃得发白的瞬间。 */
export const WHITE = Uint8Array.from(COLORS, () => ink("w"));
