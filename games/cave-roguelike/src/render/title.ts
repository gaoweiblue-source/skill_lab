import { dither, hash, noise } from "./noise";
import { DARKER, ink, LIGHT } from "./palette";
import { Frame } from "./raster";
import type { Painter } from "./renderer";
import { BONFIRE_ART, EYES_ART, SEATED_ART } from "./sprites";
import { recolor } from "./raster";

/** 火光照亮的半径，像素。 */
const REACH = 150;
/** 阿棠：同样坐着，换成蓝衣红发。 */
const TANG = recolor(SEATED_ART, { y: "9", Y: "R", w: "R", o: "8", e: "b", E: "B" });

/** 鲁大：灰帽子、灰胡子、旧皮袄。 */
const LUDA = recolor(SEATED_ART, { y: "g", Y: "W", w: "W", o: "G", e: "3", E: "2", r: "W" });

/** 老岑：花白头发，那件旧袄。 */
const CEN = recolor(SEATED_ART, { y: "g", Y: "W", w: "W", o: "G", e: "9", E: "R", r: "4" });

/** 标题画面：洞里的一处营地。左边留给标题和按钮，火堆在右侧。 */
export class TitleScene implements Painter {
  still = false;
  private backdrop: Frame | null = null;

  /** 火塘边还坐着谁。 */
  constructor(private readonly company: { tang?: boolean; luda?: boolean; cen?: boolean } = {}) {}

  paint(frame: Frame, now: number): void {
    const { w, h } = frame;
    if (this.backdrop?.w !== w || this.backdrop.h !== h) this.backdrop = paintCamp(w, h);
    frame.px.set(this.backdrop.px);
    const time = this.still ? 0 : now;
    const spot = layout(w, h);
    const beat = Math.floor(time / 130) % 4;

    frame.draw(BONFIRE_ART[beat], spot.fire - 10, spot.ground - 27);
    if (!this.still) embers(frame, spot.fire, spot.ground - 14, time);
    frame.draw(SEATED_ART, spot.fire - 40, spot.ground - 14 + (Math.floor(time / 900) % 2 ? 0 : -1) + 1);

    if (this.company.tang) frame.draw(TANG, spot.fire + 24, spot.ground - 14 + (Math.floor((time + 450) / 900) % 2 ? 0 : -1) + 1, true);
    if (this.company.luda) {
      frame.darken(spot.fire - 60, spot.ground + 2, 14, 2);
      frame.draw(LUDA, spot.fire - 62, spot.ground - 14 + (Math.floor((time + 250) / 1100) % 2 ? 0 : -1) + 1);
    }

    if (this.company.cen) {
      frame.darken(spot.fire - 82, spot.ground + 2, 14, 2);
      frame.draw(CEN, spot.fire - 84, spot.ground - 14 + (Math.floor((time + 700) / 1300) % 2 ? 0 : -1) + 1);
    }

    const swing = Math.floor(time / 125);
    const wobble = this.still ? 0 : Math.round((Math.sin(swing * 1.9) + Math.sin(swing * 0.73 + 1)) * 2.5);
    glow(frame, spot.fire, spot.ground - 8, REACH + wobble);

    // 岔道深处的眼睛，偶尔眨一下，过一阵换个位置。
    const watch = Math.floor(time / 5200);
    const since = time % 5200;
    if (this.still || (since > 700 && since < 4300 && (since < 2300 || since > 2450))) {
      frame.draw(EYES_ART.calm, spot.passage - 6 + Math.floor(hash(watch, 1, 70) * 8), spot.ground - 34 + Math.floor(hash(watch, 2, 70) * 12));
    }
  }
}

function layout(w: number, h: number) {
  const fire = Math.round(Math.max(w * 0.66, 150));
  return { fire, ground: Math.round(h * 0.8), tent: fire + 30, passage: fire - 74 };
}

function paintCamp(w: number, h: number): Frame {
  const frame = new Frame(w, h);
  const { fire, ground, tent, passage } = layout(w, h);
  const spikes = Array.from({ length: Math.ceil(w / 13) }, (_, i) => ({
    x: i * 13 + hash(i, 1, 71) * 9,
    wide: 4 + hash(i, 2, 71) * 5,
    long: 8 + hash(i, 3, 71) ** 2 * h * 0.34,
  }));
  const roofAt = (x: number) => {
    let roof = h * 0.07 + noise(x, 0, 30, 72) * h * 0.12 + noise(x, 0, 7, 73) * 4;
    for (const s of spikes) {
      const near = 1 - Math.abs(x - s.x) / s.wide;
      if (near > 0) roof = Math.max(roof, h * 0.09 + noise(x, 0, 30, 72) * h * 0.1 + s.long * near ** 1.3);
    }
    return roof;
  };
  const roofs = Array.from({ length: w }, (_, x) => Math.round(roofAt(x)));
  const floors = Array.from({ length: w }, (_, x) => Math.round(ground + noise(x, 0, 11, 74) * 3 - 1));

  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      let key: string;
      if (y < roofs[x]) key = x > 0 && roofs[x] - y <= 2 && (roofs[x + (x < fire ? 1 : -1)] ?? 0) < y + 1 ? "4" : roofs[x] - y <= 1 ? "3" : noise(x, y, 6, 75) > 0.7 ? "K" : "k";
      else if (y >= floors[x]) {
        const n = noise(x, y * 2.4, 14, 76) + (dither(x, y) - 0.5) * 0.25;
        key = y === floors[x] ? "4" : n > 0.7 ? "3" : n < 0.3 ? "1" : "2";
      } else {
        // 后壁：一层层弯曲的岩纹，越靠上越暗。
        const layer = y + noise(x, y, 26, 77) * 26 + noise(x, y, 7, 78) * 4;
        const band = Math.floor(layer / 5) % 4;
        key = band === 0 ? "1" : band === 3 && dither(x, y) < 0.5 ? "3" : "2";
        if (hash(x >> 2, y >> 1, 79) < 0.03) key = "1";
        if (y - roofs[x] < 5) key = "1";
      }
      frame.dot(ink(key), x, y);
    }
  }

  // 通往深处的岔道。
  for (let y = ground - 46; y < ground + 3; y++) {
    for (let x = passage - 24; x < passage + 24; x++) {
      const top = (y - (ground - 24)) / 22;
      const half = 17 * Math.sqrt(Math.max(0, 1 - Math.min(0, top) ** 2)) + noise(x, y, 5, 80) * 3 - 1;
      const off = Math.abs(x - passage);
      if (off < half) frame.dot(ink("0"), x, y);
      else if (off < half + 2) frame.dot(ink(x > passage ? "3" : "1"), x, y);
    }
  }

  // 地上的石笋和碎石。
  for (const [dx, tall, wide] of [
    [-112, 18, 7],
    [-101, 9, 5],
    [98, 24, 8],
    [109, 12, 6],
  ]) {
    for (let up = 0; up < tall; up++) {
      const half = wide * (1 - up / tall) ** 0.8;
      for (let ox = -Math.ceil(half); ox <= half; ox++) {
        const towards = dx < 0 ? ox > half - 2 : ox < 2 - half;
        frame.dot(ink(towards ? "4" : up % 5 === 4 ? "k" : "1"), fire + dx + ox, ground + 2 - up);
      }
    }
  }

  paintTent(frame, tent, ground + 1);
  frame.darken(fire - 38, ground + 2, 14, 2);
  paintHearth(frame, fire, ground);
  return frame;
}

/** 撑开的帐篷，门帘朝着火。 */
function paintTent(frame: Frame, x: number, y: number): void {
  const tall = 31;
  frame.darken(x - 2, y, 50, 3);
  for (let up = 0; up < tall; up++) {
    const front = Math.round((tall - up) * 0.55);
    const ridge = x + 17;
    const back = ridge + 26 + Math.round((tall - up) * 0.14);
    for (let px = ridge - front; px <= back; px++) {
      const inFront = px <= ridge + front;
      const off = Math.abs(px - ridge);
      const opening = inFront && up < 24 && off < (24 - up) * 0.36;
      let key: string;
      if (px === ridge - front || px === back || up === tall - 1) key = "k";
      else if (opening) key = off > (24 - up) * 0.36 - 1.4 ? "3" : "0";
      else if (inFront) key = off === front ? "3" : px < ridge ? (up % 9 === 4 ? "4" : "t") : "4";
      else key = up % 9 === 4 ? "1" : (px + up) % 13 === 0 ? "2" : "3";
      frame.dot(ink(key), px, y - up);
    }
  }
  frame.dot(ink("k"), x + 16, y - tall - 2, 2, 3);
}

function paintHearth(frame: Frame, x: number, y: number): void {
  for (let i = 0; i < 7; i++) {
    const px = x - 14 + i * 4;
    const low = i % 2;
    frame.dot(ink("k"), px - 1, y - 1 + low, 6, 4);
    frame.dot(ink("G"), px, y + low, 4, 2);
    frame.dot(ink("W"), px + (i < 3 ? 2 : 0), y + low, 2, 1);
  }
  for (const [dx, dy, w] of [
    [-9, -3, 17],
    [-6, -5, 12],
  ]) {
    frame.dot(ink("k"), x + dx - 1, y + dy - 1, w + 2, 4);
    frame.dot(ink("3"), x + dx, y + dy, w, 2);
    frame.dot(ink("4"), x + dx, y + dy, w - 3, 1);
    frame.dot(ink("t"), x + dx + w - 2, y + dy, 2, 2);
  }
}

function embers(frame: Frame, x: number, y: number, time: number): void {
  for (let i = 0; i < 12; i++) {
    const clock = time / 2600 + i / 12 + hash(i, 1, 81);
    const turn = Math.floor(clock);
    const t = clock - turn;
    const dx = (hash(turn, i, 82) - 0.5) * 22 + Math.sin(t * 7 + i) * 5 + t * 8;
    frame.dot(ink(t < 0.35 ? "Y" : t < 0.7 ? "o" : "r"), x + Math.round(dx), y - Math.round(t * 74));
  }
}

export function glow(frame: Frame, x: number, y: number, reach: number): void {
  const { px, w, h } = frame;
  for (let py = 0, i = 0; py < h; py++) {
    for (let sx = 0; sx < w; sx++, i++) {
      const d = Math.hypot(sx - x, (py - y) * 1.15) / reach;
      const level = 5.9 - 5.1 * Math.sqrt(d) * (0.55 + 0.45 * d) + (dither(sx, py) - 0.5) * 0.7;
      const step = Math.round(level);
      px[i] = step <= 0 ? DARKER[LIGHT.fire[1][px[i]]] : LIGHT.fire[Math.min(5, step)][px[i]];
    }
  }
}
