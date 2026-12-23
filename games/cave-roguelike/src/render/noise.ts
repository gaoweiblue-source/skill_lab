/** 由坐标算出的固定随机数，0 到 1。同一格每次画都一样。 */
export function hash(x: number, y: number, salt = 0): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(salt, 1440662683);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

const ease = (t: number) => t * t * (3 - 2 * t);

/** 平滑噪声，size 是起伏的大致宽度。 */
export function noise(x: number, y: number, size: number, salt = 0): number {
  const gx = Math.floor(x / size);
  const gy = Math.floor(y / size);
  const fx = ease(x / size - gx);
  const fy = ease(y / size - gy);
  const top = hash(gx, gy, salt) * (1 - fx) + hash(gx + 1, gy, salt) * fx;
  const bottom = hash(gx, gy + 1, salt) * (1 - fx) + hash(gx + 1, gy + 1, salt) * fx;
  return top * (1 - fy) + bottom * fy;
}

/** 4 × 4 抖动阈值，0 到 1。 */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);
export const dither = (x: number, y: number): number => BAYER[(y & 3) * 4 + (x & 3)];
