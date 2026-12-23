import { at, inMap, xOf, yOf } from "../core/grid";
import type { Hazard } from "../core/types";
import { VENT_ERUPTS, VENT_WARNING } from "../data/dangers";
import { dither, hash } from "./noise";
import { ink } from "./palette";
import type { Frame } from "./raster";
import { CRACK_ART, ICE_CRACK_ART, RUBBLE_ART, VENT_ART } from "./sprites";
import { TILE } from "./terrain";

export interface HazardLook {
  /** 喷口所处的节拍，其他危险忽略。 */
  phase: number;
  /** 动画时间，毫秒；减少动态效果时恒为 0。 */
  now: number;
  /** 喷发或塌落后过了多久，毫秒。 */
  since: number;
  still: boolean;
}

/** 喷发持续多久；之后只剩余汽，与"平静"的提示一致。 */
const BURST_MS = 700;

/** 画一格危险地形。每种状态的形状都不一样，静止时也分得清。 */
export function paintHazard(frame: Frame, x: number, y: number, hazard: Hazard, cell: number, look: HazardLook): void {
  const variant = hash(cell, 1, 200) < 0.5 ? 0 : 1;
  const flip = hash(cell, 2, 200) < 0.5;
  if (hazard.kind === "rockfall") {
    if (hazard.spent) frame.draw(RUBBLE_ART[variant], x, y, flip);
    else paintCracks(frame, x, y, cell, variant, flip, look);
  } else if (hazard.kind === "thinIce") {
    if (hazard.spent) paintHole(frame, x, y, hazard, cell, look);
    else paintThinIce(frame, x, y, hazard, cell, variant, flip);
  } else paintVent(frame, x, y, cell, look);
}

/** 四边里哪几边不挨着同一片危险。 */
function outerSides(hazard: Hazard, cell: number) {
  const joined = (dx: number, dy: number) => {
    const x = xOf(cell) + dx;
    const y = yOf(cell) + dy;
    return inMap(x, y) && hazard.cells.includes(at(x, y));
  };
  return { up: !joined(0, -1), down: !joined(0, 1), left: !joined(-1, 0), right: !joined(1, 0) };
}

function paintCracks(frame: Frame, x: number, y: number, cell: number, variant: number, flip: boolean, look: HazardLook): void {
  frame.darken(x, y, TILE, TILE);
  frame.draw(CRACK_ART[variant], x, y, flip);
  if (look.still) return;
  // 簌簌落下的碎屑。
  const fall = (look.now / 45 + hash(cell, 3, 200) * 90) % 90;
  if (fall < 15) frame.dot(ink("t"), x + 3 + Math.floor(hash(cell, 4, 200) * 10), y + Math.floor(fall), 1, 2);
}

function paintThinIce(frame: Frame, x: number, y: number, hazard: Hazard, cell: number, variant: number, flip: boolean): void {
  const out = outerSides(hazard, cell);
  for (let dy = 0; dy < TILE; dy++) {
    for (let dx = 0; dx < TILE; dx++) {
      const nearX = out.left && dx < 8 ? dx : out.right && dx >= 8 ? 15 - dx : 9;
      const nearY = out.up && dy < 8 ? dy : out.down && dy >= 8 ? 15 - dy : 9;
      const rough = hash((x + dx) >> 1, (y + dy) >> 1, 201);
      const near = Math.min(nearX, nearY);
      // 外沿参差，转角缺一块。
      if (near === 0 && rough < 0.45) continue;
      if (nearX + nearY < 3) continue;
      const edge = near === 0 || (near === 1 && rough < 0.45) || nearX + nearY === 3;
      const shine = dither(x + dx, y + dy) < 0.35 - dy / 40;
      frame.dot(ink(edge ? "w" : shine ? "C" : "c"), x + dx, y + dy);
    }
  }
  frame.draw(ICE_CRACK_ART[variant], x, y, flip);
}

function paintHole(frame: Frame, x: number, y: number, hazard: Hazard, cell: number, look: HazardLook): void {
  const out = outerSides(hazard, cell);
  for (let dy = 0; dy < TILE; dy++) {
    for (let dx = 0; dx < TILE; dx++) {
      const near = Math.min(out.left ? dx : 9, out.right ? 15 - dx : 9, out.up ? dy : 9, out.down ? 15 - dy : 9);
      const jag = Math.floor(hash((x + dx) >> 2, (y + dy) >> 2, 202) * 3);
      if (near < jag) continue;
      const wave = (dy + Math.floor(look.now / 260) + Math.floor(hash(cell, dy >> 2, 203) * 6)) % 6 === 0 && hash((x + dx) >> 2, dy, 204) < 0.4;
      frame.dot(ink(near === jag ? "C" : near === jag + 1 ? "k" : wave ? "B" : "5"), x + dx, y + dy);
    }
  }
  const bob = look.still ? 0 : Math.floor(look.now / 520 + cell) % 2;
  frame.draw(FLOE, x + 3 + Math.floor(hash(cell, 5, 205) * 5), y + 4 + bob + Math.floor(hash(cell, 6, 205) * 5));
}
const FLOE = [".CCC.", "CccCC", "bcccb", ".bbb."];

function paintVent(frame: Frame, x: number, y: number, cell: number, look: HazardLook): void {
  frame.draw(VENT_ART, x, y);
  const beat = Math.floor(look.now / 110);
  if (look.phase === VENT_WARNING) {
    // 冒泡：鼓出坑沿的大泡，加上三缕直直上升的白汽。
    frame.dot(ink("o"), x + 4, y + 8, 8, 2);
    [4, 7, 10].forEach((dx, i) => {
      const swell = look.still ? i % 2 : (beat + i) % 3;
      frame.dot(ink("k"), x + dx - 1, y + 5 - swell, 4, 5 + swell);
      frame.dot(ink("y"), x + dx, y + 6 - swell, 2, 3 + swell);
      frame.dot(ink("w"), x + dx, y + 6 - swell, 1, 1);
    });
    for (let i = 0; i < 3; i++) {
      const rise = look.still ? i * 2 : (beat + i * 3) % 7;
      frame.dot(ink("w"), x + 3 + i * 4 + (rise % 2), y + 2 - rise, 2, 3);
    }
  } else if (look.phase === VENT_ERUPTS && !look.still && look.since < BURST_MS) {
    paintColumn(frame, x, y, cell, look.since / BURST_MS, beat);
  } else if (look.phase === VENT_ERUPTS) {
    // 余汽：贴着坑口散开的几团。
    PUFFS.forEach(([dx, dy, w], i) => steam(frame, x + dx + (look.still ? 0 : (beat + i) % 2), y + dy, w, 2, 0.6));
  } else {
    frame.dot(ink("8"), x + 5, y + 9, 6, 1);
    if (!look.still && (beat + cell) % 40 < 3) frame.dot(ink("9"), x + 6 + (cell % 3), y + 8, 2, 1);
  }
}
const PUFFS = [
  [1, 3, 5],
  [9, 1, 5],
  [5, -2, 4],
] as const;

function steam(frame: Frame, x: number, y: number, w: number, h: number, density: number): void {
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) if (dither(x + dx, y + dy) < density) frame.dot(ink(dy === 0 ? "w" : "W"), x + dx, y + dy);
  }
}

/** 喷发的汽柱：先猛地窜高，再变稀散开。 */
function paintColumn(frame: Frame, x: number, y: number, cell: number, t: number, beat: number): void {
  const height = Math.round(26 * Math.min(1, t * 5));
  const density = t < 0.5 ? 1.1 : 1.1 - (t - 0.5) * 1.8;
  for (let up = 0; up < height; up++) {
    const billow = Math.sin((up - beat * 3) * 0.7 + cell) * (1 + up / 14);
    const half = 3 + up * 0.2 + (up > height - 4 ? -1 : 0);
    for (let dx = Math.round(-half + billow); dx <= Math.round(half + billow); dx++) {
      if (dither(x + dx, y - up) > density) continue;
      const rim = Math.abs(dx - billow) > half - 1.4;
      frame.dot(up < 5 && !rim ? ink("Y") : ink(rim ? "W" : "w"), x + 8 + dx, y + 9 - up);
    }
  }
}

/** 落石砸下来的瞬间：几块石头从头顶掉到脚边。t 从 0 到 1。 */
export function paintFallingRocks(frame: Frame, x: number, y: number, t: number): void {
  [
    [-3, 0],
    [6, 0.18],
    [12, 0.08],
    [2, 0.3],
  ].forEach(([dx, delay], i) => {
    const drop = Math.min(1, Math.max(0, (t - delay) / 0.6));
    if (drop <= 0) return;
    const py = Math.round(y - 34 + 40 * drop * drop + (i % 2) * 4);
    frame.draw(ROCK, x + dx, py);
    if (drop === 1 && t < 0.95) {
      frame.dot(ink("W"), x + dx - 3, py + 2, 2, 1);
      frame.dot(ink("W"), x + dx + 6, py + 1, 2, 1);
    }
  });
}
const ROCK = [".kkk.", "kWWgk", "kWgGk", "kgGKk", ".kkk."];

/** 从一点向外溅开的碎片，用于踩破冰面。 */
export function paintSplash(frame: Frame, x: number, y: number, t: number): void {
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2;
    const far = (6 + hash(i, 1, 206) * 12) * t;
    const px = Math.round(x + 8 + Math.cos(angle) * far);
    const py = Math.round(y + 9 + Math.sin(angle) * far * 0.6 - Math.sin(t * Math.PI) * 9);
    frame.dot(ink(i % 3 ? "C" : "b"), px, py, i % 2 ? 2 : 1, i % 4 ? 1 : 2);
  }
}

