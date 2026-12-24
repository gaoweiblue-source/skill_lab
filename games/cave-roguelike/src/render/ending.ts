import type { EndingId } from "../data/story";
import { dither, hash, noise } from "./noise";
import { ink } from "./palette";
import { Frame } from "./raster";
import type { Painter } from "./renderer";
import { glow } from "./title";

/** 各结局的天色，从上到下。 */
const SKY: Record<EndingId, string> = { take: "00kk55", split: "5566Bb", empty: "56Bbct" };
/** 雪山受光面、背光面、雪线以下。 */
const PEAK: Record<EndingId, readonly [string, string, string]> = { take: ["b", "6", "5"], split: ["W", "g", "K"], empty: ["w", "W", "g"] };

/** 房子离村中央多远、多宽、多高；按画面高度的比例。 */
const HOUSES = [
  [-0.92, 0.26, 0.13],
  [-0.56, 0.22, 0.11],
  [0.34, 0.24, 0.12],
  [0.7, 0.28, 0.14],
  [1.08, 0.22, 0.1],
] as const;

/** 结局画面：雪山下的炉村。下面三分之一留给对话框。 */
export class EndingScene implements Painter {
  still = false;
  private backdrop: Frame | null = null;

  constructor(private readonly ending: EndingId) {}

  paint(frame: Frame, now: number): void {
    const { w, h } = frame;
    if (this.backdrop?.w !== w || this.backdrop.h !== h) this.backdrop = paintVillage(w, h, this.ending);
    frame.px.set(this.backdrop.px);
    const time = this.still ? 0 : now;
    const { hearth, ground, peak, top } = layout(w, h);
    if (this.ending === "empty") {
      walkers(frame, w, ground, time);
      plume(frame, peak, top, time);
    } else {
      const tall = this.ending === "take" ? h * 0.2 : h * 0.07;
      blaze(frame, hearth, ground, tall, time);
      const beat = Math.floor(time / 125);
      const wobble = this.still ? 0 : Math.round(Math.sin(beat * 1.9) * 2 + Math.sin(beat * 0.73) * 2);
      if (this.ending === "take") glow(frame, hearth, ground - 6, h * 0.95 + wobble);
      else plume(frame, peak, top, time);
    }
    if (this.ending !== "empty") snow(frame, time, this.ending === "take" ? 90 : 30);
  }
}

const layout = (w: number, h: number) => ({ hearth: Math.round(w * 0.5), ground: Math.round(h * 0.58), peak: Math.round(w * 0.62), top: Math.round(h * 0.16) });

function paintVillage(w: number, h: number, ending: EndingId): Frame {
  const frame = new Frame(w, h);
  const { hearth, ground, peak, top } = layout(w, h);
  const sky = SKY[ending];
  const [lit, shaded, low] = PEAK[ending];
  for (let x = 0; x < w; x++) {
    const far = Math.abs(x - peak);
    const ridge = Math.min(ground - 4, top + far * 0.62 + (noise(x, 0, 17, 91) - 0.5) * 16 + (noise(x, 0, 5, 92) - 0.5) * 5 + (far < 6 ? 0 : 3));
    const snowline = top + h * 0.2 + noise(x, 0, 9, 93) * h * 0.08;
    for (let y = 0; y < h; y++) {
      let key: string;
      if (y < ridge) {
        const at = (y / (ground * 0.95)) * (sky.length - 1) + (dither(x, y) - 0.5) * 0.9;
        key = sky[Math.max(0, Math.min(sky.length - 1, Math.round(at)))];
        if (ending !== "empty" && y < h * 0.34 && hash(x, y, 94) < 0.004) key = "W";
      } else if (y < ground) {
        // 左边受光，右边背光；山脊的褶子把两边搅开。
        const side = x + (noise(x, y, 11, 95) - 0.5) * 34 + (y - ridge) * 0.25 < peak;
        key = y > snowline ? (noise(x, y, 8, 96) > 0.62 ? shaded : low) : side ? lit : shaded;
      } else {
        const n = noise(x, y * 2.2, 16, 97) + (dither(x, y) - 0.5) * 0.3;
        key = y === ground ? "w" : n > 0.66 ? "C" : n < 0.3 ? "c" : ending === "take" ? "W" : "w";
        if (y > h * 0.8) key = n > 0.5 ? "c" : "b";
      }
      frame.dot(ink(key), x, y);
    }
  }
  // 洞口：取尽以后封死了，另外两种还敞着。
  const mouth = Math.round(hearth + h * 0.15);
  for (let y = 0; y < 11; y++) {
    const half = Math.round(7 * Math.sqrt(1 - (1 - (y + 1) / 11) ** 2));
    frame.dot(ink(ending === "take" ? (y % 3 ? "c" : "C") : "0"), mouth - half, ground - 18 + y, half * 2, 1);
  }
  if (ending === "split") frame.dot(ink("o"), mouth - 2, ground - 10, 4, 2);
  for (const [off, wide, tall] of HOUSES) paintHouse(frame, hearth + Math.round(off * h * 0.62), ground + 3, Math.round(wide * h), Math.round(tall * h), ending !== "empty");
  paintRing(frame, hearth, ground + 4);
  return frame;
}

function paintHouse(frame: Frame, x: number, y: number, wide: number, tall: number, home: boolean): void {
  const roof = Math.round(tall * 0.75);
  frame.darken(x - 2, y, wide + 6, 3);
  frame.dot(ink("k"), x, y - tall, wide, tall);
  for (let row = 1; row < tall; row++) frame.dot(ink(row % 4 ? "2" : "1"), x + 1, y - row, wide - 2, 1);
  for (let up = 0; up <= roof; up++) {
    const inset = Math.round((up / roof) * wide * 0.46) - 3;
    frame.dot(ink("k"), x + inset - 1, y - tall - up, wide - inset * 2 + 2, 1);
    frame.dot(ink(up < 2 ? "W" : "w"), x + inset, y - tall - up, wide - inset * 2, 1);
  }
  const size = Math.max(3, Math.round(tall * 0.3));
  for (const at of [0.22, 0.62]) {
    const left = x + Math.round(wide * at);
    frame.dot(ink("k"), left - 1, y - Math.round(tall * 0.75) - 1, size + 2, size + 2);
    frame.dot(ink(home ? "y" : "k"), left, y - Math.round(tall * 0.75), size, size);
    if (home) frame.dot(ink("Y"), left, y - Math.round(tall * 0.75), size - 1, 1);
  }
}

/** 围着母火的一圈石头。 */
function paintRing(frame: Frame, x: number, y: number): void {
  for (let i = 0; i < 9; i++) {
    const px = x - 18 + i * 4;
    frame.dot(ink("k"), px - 1, y - 1 + (i % 2), 6, 5);
    frame.dot(ink("g"), px, y + (i % 2), 4, 3);
    frame.dot(ink("W"), px, y + (i % 2), 3, 1);
  }
}

function blaze(frame: Frame, x: number, y: number, tall: number, time: number): void {
  const beat = Math.floor(time / 120);
  const wide = tall * 0.42 + 2;
  for (let up = 0; up < tall; up++) {
    const part = up / tall;
    const sway = Math.sin(beat * 0.9 + up * 0.35) * part * 3;
    const half = wide * (1 - part) ** 0.7 * (0.85 + hash(up >> 1, beat, 98) * 0.3);
    for (const [key, scale] of [["R", 1], ["o", 0.8], ["y", 0.55], ["Y", 0.28]] as const) {
      const inner = Math.round(half * scale);
      if (inner > 0 && part < 0.55 + scale * 0.45) frame.dot(ink(key), Math.round(x + sway) - inner, y + 3 - up, inner * 2, 1);
    }
  }
}

/** 山顶的热气：山还活着。 */
function plume(frame: Frame, x: number, y: number, time: number): void {
  for (let i = 0; i < 26; i++) {
    const t = (time / 9000 + i / 26) % 1;
    const size = 1 + Math.round(t * 3);
    frame.dot(ink(t < 0.5 ? "w" : "W"), Math.round(x + Math.sin(t * 6 + i) * 2 + t * 26), Math.round(y - t * y * 0.9), size, Math.max(1, size - 1));
  }
}

/** 搬下山的队伍：一人一点灯火，沿着雪地走远。 */
function walkers(frame: Frame, w: number, ground: number, time: number): void {
  const pace = (time / 420) % 14;
  for (let i = 0; i < Math.ceil(w / 14) + 1; i++) {
    const x = Math.round(i * 14 - pace);
    const y = ground + 7 + Math.round(Math.sin(i * 0.8 + 1) * 1.5);
    const coat = "ER36V8"[Math.floor(hash(i + Math.floor(time / 420 / 14), 1, 99) * 6)];
    frame.darken(x - 1, y + 9, 6, 1);
    frame.dot(ink("k"), x, y, 4, 4);
    frame.dot(ink("s"), x, y + 2, 2, 2);
    frame.dot(ink(coat), x - 1, y + 4, 5, 5);
    frame.dot(ink("y"), x - 3, y + 5, 2, 2);
  }
}

function snow(frame: Frame, time: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const speed = 0.006 + hash(i, 1, 100) * 0.008;
    const y = (hash(i, 2, 100) * frame.h + time * speed) % frame.h;
    const x = (hash(i, 3, 100) * frame.w + Math.sin(time / 1700 + i) * 4 + frame.w) % frame.w;
    frame.dot(ink(i % 3 ? "W" : "w"), Math.floor(x), Math.floor(y));
  }
}
