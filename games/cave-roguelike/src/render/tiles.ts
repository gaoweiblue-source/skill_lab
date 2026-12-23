import { at, inMap, MAP_H, MAP_W, xOf, yOf } from "../core/grid";
import type { Floor, Hazard } from "../core/types";
import { VENT_ERUPTS, VENT_WARNING } from "../data/dangers";
import type { CavePalette } from "./palette";

export const TILE = 16;

const hash = (x: number, y: number): number => {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

/** 把整层静态地形画到一张离屏画布上，换层时重画一次。 */
export function paintFloor(floor: Floor, colors: CavePalette, isExit: boolean): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = MAP_W * TILE;
  canvas.height = MAP_H * TILE;
  const ctx = canvas.getContext("2d")!;
  const dot = (color: string, x: number, y: number, w = 1, h = 1) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const isWall = (x: number, y: number) => !inMap(x, y) || floor.tiles[at(x, y)] === "#";

  for (let p = 0; p < floor.tiles.length; p++) {
    const tx = xOf(p);
    const ty = yOf(p);
    const x = tx * TILE;
    const y = ty * TILE;
    if (!isWall(tx, ty)) {
      dot(colors.floor, x, y, TILE, TILE);
      for (let i = 0; i < 7; i++) {
        const r = hash(p * 7 + i, 11);
        const px = x + Math.floor(hash(p, i) * 15);
        const py = y + Math.floor(hash(i, p) * 15);
        dot(r < 0.5 ? colors.floorDark : colors.floorLight, px, py, r < 0.3 ? 2 : 1, 1);
      }
      if (hash(tx, ty + 99) < 0.12) {
        dot(colors.floorDark, x + 5, y + 9, 5, 2);
        dot(colors.floorLight, x + 6, y + 8, 3, 1);
      }
      if (isWall(tx, ty - 1)) dot(colors.floorDark, x, y, TILE, 2);
      continue;
    }

    dot(colors.top, x, y, TILE, TILE);
    for (let i = 0; i < 5; i++) dot(colors.topLight, x + Math.floor(hash(p, i + 40) * 14), y + Math.floor(hash(i + 40, p) * 14), 2, 1);
    if (!isWall(tx, ty + 1)) {
      dot(colors.face, x, y + 5, TILE, 11);
      dot(colors.edge, x, y + 4, TILE, 1);
      for (let i = 0; i < 4; i++) {
        const px = x + Math.floor(hash(p, i + 70) * 14);
        dot(colors.faceDark, px, y + 6 + Math.floor(hash(i + 70, p) * 6), 1, 4);
        dot(colors.faceDark, px + 1, y + 9 + Math.floor(hash(i + 80, p) * 5), 2, 1);
      }
      dot(colors.faceDark, x, y + 14, TILE, 2);
    }
    if (!isWall(tx - 1, ty)) dot(colors.edge, x, y, 1, isWall(tx, ty + 1) ? TILE : 5);
    if (!isWall(tx + 1, ty)) dot(colors.edge, x + TILE - 1, y, 1, isWall(tx, ty + 1) ? TILE : 5);
    if (!isWall(tx, ty - 1)) dot(colors.edge, x, y, TILE, 1);
  }

  const pit = (pos: number) => {
    const x = xOf(pos) * TILE;
    const y = yOf(pos) * TILE;
    dot(colors.edge, x + 1, y + 1, 14, 14);
    dot("#0d0b12", x + 2, y + 2, 12, 12);
    for (let i = 0; i < 4; i++) {
      dot(colors.face, x + 2 + i * 3, y + 2, 3, 11 - i * 3);
      dot(colors.faceDark, x + 4 + i * 3, y + 2, 1, 11 - i * 3);
    }
  };
  const ladder = (pos: number) => {
    const x = xOf(pos) * TILE;
    const y = yOf(pos) * TILE;
    const glow = isExit ? "#fff3c4" : colors.floorLight;
    dot(glow, x + 2, y + 1, 12, 14);
    dot(isExit ? "#ffe08a" : colors.edge, x + 1, y + 3, 14, 10);
    for (const side of [4, 11]) dot("#5f3b26", x + side, y, 1, 16);
    for (let i = 0; i < 4; i++) dot("#8a5a34", x + 4, y + 2 + i * 4, 8, 1);
  };
  if (floor.down !== null) pit(floor.down);
  ladder(floor.up);
  return canvas;
}

export function paintSpring(ctx: CanvasRenderingContext2D, x: number, y: number, left: number, frame: number): void {
  const dot = (color: string, dx: number, dy: number, w: number, h: number) => {
    ctx.fillStyle = color;
    ctx.fillRect(x + dx, y + dy, w, h);
  };
  const dry = left === 0;
  dot("#1a1420", 2, 4, 12, 9);
  dot("#1a1420", 1, 6, 14, 5);
  dot(dry ? "#4d4756" : "#2d5a94", 3, 5, 10, 7);
  dot(dry ? "#4d4756" : "#2d5a94", 2, 7, 12, 3);
  if (dry) return;
  dot("#4f8fd0", 3, 7, 10, 3);
  dot("#a5e0f0", 4 + frame, 6, 3, 1);
  dot("#a5e0f0", 9 - frame, 9, 3, 1);
}

/** 危险地形的一格。失效后仍留下痕迹：碎石或破冰。phase 只对喷口有意义。 */
export function paintHazard(ctx: CanvasRenderingContext2D, x: number, y: number, hazard: Hazard, cell: number, phase: number, now: number): void {
  const dot = (color: string, dx: number, dy: number, w = 1, h = 1) => {
    ctx.fillStyle = color;
    ctx.fillRect(x + dx, y + dy, w, h);
  };
  const r = (i: number) => hash(cell, i + 200);

  if (hazard.kind === "rockfall") {
    if (hazard.spent) {
      for (let i = 0; i < 5; i++) {
        const dx = Math.floor(r(i) * 11);
        const dy = 2 + Math.floor(r(i + 9) * 9);
        dot("#1a1420", dx, dy, 5, 4);
        dot("#7a7480", dx + 1, dy, 3, 3);
        dot("#b9b3ae", dx + 1, dy, 2, 1);
      }
      return;
    }
    dot("rgba(13,11,18,.42)", 0, 0, 16, 16);
    dot("#1a1420", 2, 4, 5, 1);
    dot("#1a1420", 6, 5, 1, 4);
    dot("#1a1420", 7, 8, 5, 1);
    dot("#1a1420", 11, 9, 1, 4);
    dot("#1a1420", 4, 9, 1, 4);
    dot("#b9b3ae", 2 + Math.floor(r(1) * 3), 11, 2, 2);
    dot("#b9b3ae", 11 + Math.floor(r(2) * 2), 3, 2, 2);
    // 簌簌落下的碎屑。
    const fall = (now / 90 + r(3) * 40) % 40;
    if (fall < 14) dot("#e8dcc8", 3 + Math.floor(r(4) * 10), Math.floor(fall), 1, 2);
    return;
  }

  if (hazard.kind === "thinIce") {
    if (hazard.spent) {
      dot("#1d3b66", 0, 0, 16, 16);
      dot("#2d5a94", 2, 3, 12, 9);
      dot("#d9f4f8", 1, 2, 4, 3);
      dot("#d9f4f8", 10, 10, 4, 3);
      return;
    }
    dot("#a5e0f0", 0, 0, 16, 16);
    dot("#c9eff7", 1, 1, 14, 6);
    dot("#f4fdff", 3, 2, 4, 1);
    dot("#f4fdff", 2, 3, 2, 1);
    for (const [dx, dy, w, h] of [[4, 6, 1, 4], [5, 9, 4, 1], [8, 5, 1, 5], [9, 5, 4, 1], [8, 10, 1, 4]]) dot("#3f78a8", dx, dy, w, h);
    return;
  }

  dot("#3b2229", 2, 4, 12, 9);
  dot("#e0a066", 3, 4, 10, 1);
  dot("#1a1420", 4, 6, 8, 5);
  const boil = Math.floor(now / 130) % 3;
  if (phase === VENT_WARNING) {
    dot("#e06a2b", 4, 7, 8, 4);
    dot("#ffe08a", 4 + boil * 2, 6, 3, 3);
    dot("#f4efe4", 9 - boil, 8, 2, 2);
    dot("#f4efe4", 5 + boil, 3 - boil, 1, 1);
    dot("#f4efe4", 10, 2 + boil, 1, 1);
  } else if (phase === VENT_ERUPTS) {
    dot("#ffe08a", 4, 7, 8, 3);
    for (let i = 0; i < 6; i++) {
      const w = 4 + i * 2;
      dot(i % 2 ? "#f4efe4e0" : "#d8d0ccd0", 8 - w / 2 + ((i + boil) % 3) - 1, 6 - i * 3, w, 4);
    }
  } else {
    dot("#7e2a2a", 5, 8, 6, 2);
  }
}
