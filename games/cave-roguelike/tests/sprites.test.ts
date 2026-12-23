import { expect, it } from "vitest";
import { INK } from "../src/render/palette";
import { FIRE_ART, HERO_ART, ITEM_ART, STAT_ART } from "../src/render/sprites";

it("像素字符画尺寸整齐，且只用调色板里的颜色", () => {
  const check = (art: readonly string[], size: number) => {
    expect(art).toHaveLength(size);
    for (const row of art) {
      expect(row, art.join("\n")).toHaveLength(size);
      for (const c of row) expect(c === "." || c in INK, `未知颜色 ${c}`).toBe(true);
    }
  };
  for (const art of [...Object.values(ITEM_ART), ...Object.values(STAT_ART)]) check(art, 12);
  for (const art of [...Object.values(HERO_ART).flat(), ...FIRE_ART]) check(art, 16);
});
