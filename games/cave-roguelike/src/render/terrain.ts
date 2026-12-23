import { at, inMap, MAP_H, MAP_W, xOf, yOf } from "../core/grid";
import type { Floor } from "../core/types";
import type { CaveId } from "../data/caves";
import { dither, hash, noise } from "./noise";
import { DARKER, ink } from "./palette";
import { Frame } from "./raster";
import { LADDER, PIT } from "./sprites";

export const TILE = 16;
/** 岩壁正面的高度。 */
const FACE = 11;
/** 转角圆滑的范围；格子中心附近不受影响，仍一眼看得出是墙是路。 */
const ROUND = 5;

type Paint = (x: number, y: number) => string;
/** depth：离墙脚几像素，1 是最底下一行。 */
type FacePaint = (x: number, y: number, depth: number) => string;

const grain = (x: number, y: number, amount: number) => (dither(x, y) - 0.5) * amount;

const FLOORS: Record<CaveId, Paint> = {
  // 踩实的泥地，夹着浅色细砂。
  limestone: (x, y) => {
    const n = noise(x + noise(x, y, 6, 7) * 8, y * 1.5, 17, 1) + grain(x, y, 0.22);
    if (hash(x, y, 2) < 0.012) return "3";
    if (hash(x, y, 8) < 0.012) return "1";
    return n > 0.84 ? "3" : n < 0.17 ? "1" : "2";
  },
  // 蓝冰上斜着的风纹。
  ice: (x, y) => {
    const n = noise(x + y * 0.8, (y - x * 0.35) * 2.2, 17, 3) + grain(x, y, 0.16);
    if (n > 0.86) return "b";
    return n < 0.24 ? "6" : "B";
  },
  // 赭红硬壳，布满细小的气孔；不画裂缝，免得和落石区混淆。
  hot: (x, y) => {
    const n = noise(x + noise(x, y, 5, 9) * 9, y * 1.2, 15, 5) + grain(x, y, 0.24);
    const pore = hash(x >> 1, y, 6);
    if (pore < 0.016) return "8";
    if (pore > 0.99) return "9";
    return n > 0.84 ? "9" : n < 0.2 ? "8" : "R";
  },
};

const FACES: Record<CaveId, FacePaint> = {
  // 一层层沉积的横纹，挂着石灰华。
  limestone: (x, y, depth) => {
    const layer = Math.floor((depth + noise(x, 0, 9, 11) * 4) / 2.4);
    const drip = noise(x, 0, 3, 12) * 8;
    if (FACE - depth < drip - 3.4) return "t";
    if (hash(Math.floor(x / 3), y, 13) < 0.06) return "2";
    return layer % 3 === 0 || (layer % 3 === 2 && hash(x, y, 14) < 0.2) ? "3" : "4";
  },
  // 冰壁的斜切面和亮棱。
  ice: (x, y, depth) => {
    const skew = x + depth * 0.7 + noise(x, y, 8, 15) * 3;
    const facet = Math.floor(skew / 5);
    if (skew - facet * 5 < 1) return hash(facet, 0, 16) < 0.6 ? "C" : "c";
    const tone = hash(facet, 1, 17);
    return tone < 0.35 || tone >= 0.8 || (depth < 5 && dither(x, y) < 0.5) ? "b" : "c";
  },
  // 玄武岩柱，柱脚的缝里透出余热。
  hot: (x, y, depth) => {
    const shifted = (x + noise(x, 0, 14, 18) * 6) / 5;
    const column = Math.floor(shifted);
    const inside = shifted - column;
    if (inside < 0.2) return depth < 4 && hash(column, 2, 20) < 0.45 ? "o" : "7";
    if (FACE - depth < hash(column, 0, 19) * 4 || inside < 0.42) return "9";
    return inside > 0.8 || hash(x, y, 21) < 0.08 ? "8" : "R";
  },
};

const TOPS: Record<CaveId, Paint> = {
  limestone: (x, y) => (noise(x, y, 6, 22) > 0.7 && dither(x, y) < 0.5 ? "G" : "K"),
  ice: (x, y) => (noise(x + y, y - x, 7, 23) > 0.74 && dither(x, y) < 0.6 ? "6" : "5"),
  hot: (x, y) => (noise(x, y, 5, 24) > 0.72 && dither(x, y) < 0.6 ? "8" : "7"),
};
/** 墙顶朝着地面的一圈边，正面上沿更亮。 */
const RIMS: Record<CaveId, string> = { limestone: "4", ice: "b", hot: "9" };
const LIPS: Record<CaveId, string> = { limestone: "t", ice: "C", hot: "o" };

/** 地上的零碎。都贴着地面、颜色低调，免得被当成物品或危险。 */
const LITTER: Record<CaveId, readonly (readonly string[])[]> = {
  limestone: [
    ["..33.", ".3441", "33.11", "11..."],
    ["..3..", ".343.", ".3421", "34421", "11111"],
    [".g.g.", "gGgg.", ".gG.g"],
  ],
  ice: [
    ["..bbb..", ".bcccb.", "bbbbbbb"],
    ["b...b", ".b.b.", "..b..", ".b.b."],
    ["..w..", ".cCb.", "6bb66"],
  ],
  hot: [
    [".88..", "8R88.", ".8887"],
    [".99..", "9.449", ".9.9."],
    ["..G..", ".GK7.", "GKK77"],
  ],
};

function litter(frame: Frame, cave: CaveId, cell: number): void {
  const roll = hash(cell, 1, 30);
  if (roll > 0.18) return;
  const x = xOf(cell) * TILE + 3 + Math.floor(hash(cell, 2, 30) * 7);
  const y = yOf(cell) * TILE + 4 + Math.floor(hash(cell, 3, 30) * 7);
  frame.draw(LITTER[cave][Math.floor(roll / 0.0601)], x, y);
}

/** 把整层静态地形画成一张大图，换层时才重画。 */
export function paintTerrain(floor: Floor, cave: CaveId, isExit: boolean): Frame {
  const frame = new Frame(MAP_W * TILE, MAP_H * TILE);
  const { w, h, px } = frame;
  const wallCell = (x: number, y: number) => (!inMap(x, y) || floor.tiles[at(x, y)] === "#" ? 1 : 0);

  // 对墙格做小范围平均再取阈值，直角就成了圆角；阈值加点噪声，边缘便不再笔直。
  const wall = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const share = (v: number) => {
        const inside = v % TILE;
        const cell = Math.floor(v / TILE);
        if (inside < ROUND) return [cell - 1, (ROUND - inside) / (ROUND * 2)];
        if (inside >= TILE - ROUND) return [cell + 1, (inside - (TILE - ROUND) + 1) / (ROUND * 2)];
        return [cell, 0];
      };
      const [nx, fx] = share(x);
      const [ny, fy] = share(y);
      const cx = Math.floor(x / TILE);
      const cy = Math.floor(y / TILE);
      const mass =
        (wallCell(cx, cy) * (1 - fx) + wallCell(nx, cy) * fx) * (1 - fy) + (wallCell(cx, ny) * (1 - fx) + wallCell(nx, ny) * fx) * fy;
      wall[y * w + x] = mass > 0.5 + (noise(x, y, 4, 40) - 0.5) * 0.36 ? 1 : 0;
    }
  }
  const isWall = (x: number, y: number) => x < 0 || y < 0 || x >= w || y >= h || wall[y * w + x] === 1;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!wall[i]) {
        px[i] = ink(FLOORS[cave](x, y));
        continue;
      }
      let depth = 1;
      while (depth <= FACE && isWall(x, y + depth)) depth++;
      if (depth <= FACE) {
        const ends = !isWall(x - 1, y) || !isWall(x + 1, y);
        const color = ink(FACES[cave](x, y, depth));
        px[i] = depth === 1 || ends ? DARKER[DARKER[color]] : depth === 2 ? DARKER[color] : color;
      } else if (depth === FACE + 1 && !isWall(x, y + FACE + 1)) {
        px[i] = ink(LIPS[cave]);
      } else if (!isWall(x - 1, y) || !isWall(x + 1, y) || !isWall(x, y - 1)) {
        px[i] = ink(RIMS[cave]);
      } else {
        px[i] = ink(TOPS[cave](x, y));
      }
    }
  }

  for (let p = 0; p < floor.tiles.length; p++) if (floor.tiles[p] === ".") litter(frame, cave, p);

  // 墙脚的影子，边缘抖动。
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (wall[y * w + x]) continue;
      const above = isWall(x, y - 1) ? 0 : isWall(x, y - 2) ? 1 : isWall(x, y - 3) ? 2 : isWall(x, y - 4) ? 3 : 9;
      const beside = isWall(x - 1, y) ? 1 : isWall(x - 2, y) ? 3 : 9;
      if (Math.min(above, beside) < 2 || (Math.min(above, beside) < 4 && dither(x, y) < 0.5)) px[y * w + x] = DARKER[px[y * w + x]];
    }
  }

  if (floor.down !== null) frame.draw(PIT, xOf(floor.down) * TILE, yOf(floor.down) * TILE);
  frame.draw(isExit ? LADDER.exit : LADDER.up, xOf(floor.up) * TILE, yOf(floor.up) * TILE);
  return frame;
}
