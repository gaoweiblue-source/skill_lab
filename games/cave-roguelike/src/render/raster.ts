import { DARKER, ink } from "./palette";

/** 像素字符画：每个字符是调色板里的一种颜色，"." 透明。 */
export type Art = readonly string[];

export const art = (text: string): Art => text.trim().split(/\s+/);

export const mirror = (source: Art): Art => source.map((row) => [...row].reverse().join(""));

export const recolor = (source: Art, map: Record<string, string>): Art => source.map((row) => [...row].map((c) => map[c] ?? c).join(""));

const CLEAR = 255;

interface Bitmap {
  w: number;
  h: number;
  px: Uint8Array;
}

const cache = new WeakMap<Art, Bitmap>();

export function bitmapOf(source: Art): Bitmap {
  let bitmap = cache.get(source);
  if (!bitmap) {
    const w = source[0].length;
    bitmap = { w, h: source.length, px: Uint8Array.from(source.join(""), (c) => (c === "." ? CLEAR : ink(c))) };
    cache.set(source, bitmap);
  }
  return bitmap;
}

/** 用颜色编号作画的画面。不依赖浏览器，测试里也能直接画。 */
export class Frame {
  readonly px: Uint8Array;

  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.px = new Uint8Array(w * h);
  }

  dot(color: number, x: number, y: number, w = 1, h = 1): void {
    const x1 = Math.min(this.w, x + w);
    const y1 = Math.min(this.h, y + h);
    for (let py = Math.max(0, y); py < y1; py++) for (let px = Math.max(0, x); px < x1; px++) this.px[py * this.w + px] = color;
  }

  /** 影子：把已有的颜色压暗一档。 */
  darken(x: number, y: number, w: number, h: number): void {
    const x1 = Math.min(this.w, x + w);
    const y1 = Math.min(this.h, y + h);
    for (let py = Math.max(0, y); py < y1; py++) {
      for (let px = Math.max(0, x); px < x1; px++) this.px[py * this.w + px] = DARKER[this.px[py * this.w + px]];
    }
  }

  /** swap：画之前先按这张表换色，用来压暗或闪白。 */
  draw(source: Art, x: number, y: number, flip = false, swap?: Uint8Array): void {
    const { w, h, px } = bitmapOf(source);
    for (let sy = Math.max(0, -y); sy < h && y + sy < this.h; sy++) {
      for (let sx = Math.max(0, -x); sx < w && x + sx < this.w; sx++) {
        const color = px[sy * w + (flip ? w - 1 - sx : sx)];
        if (color !== CLEAR) this.px[(y + sy) * this.w + x + sx] = swap ? swap[color] : color;
      }
    }
  }

  /** 从更大的画面里截取以 (x, y) 为左上角的一块。 */
  copy(source: Frame, x: number, y: number): void {
    const from = Math.max(0, -x);
    const to = Math.min(this.w, source.w - x);
    if (from >= to) return;
    for (let py = Math.max(0, -y); py < this.h && y + py < source.h; py++) {
      const row = (y + py) * source.w + x;
      this.px.set(source.px.subarray(row + from, row + to), py * this.w + from);
    }
  }
}
