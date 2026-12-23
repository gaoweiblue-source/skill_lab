import { COLORS } from "./palette";
import { bitmapOf, type Art } from "./raster";

const urls = new WeakMap<Art, string>();

/** 把颜色编号变成图片地址；不在调色板里的编号当作透明。 */
export function pixelsUrl(w: number, h: number, px: Uint8Array): string {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  px.forEach((color, i) => {
    if (!COLORS[color]) return;
    ctx.fillStyle = COLORS[color];
    ctx.fillRect(i % w, Math.floor(i / w), 1, 1);
  });
  return canvas.toDataURL();
}

/** 供 <img> 使用的素材地址，放大由 CSS 的 image-rendering 负责。 */
export function spriteUrl(source: Art): string {
  let url = urls.get(source);
  if (!url) {
    const { w, h, px } = bitmapOf(source);
    url = pixelsUrl(w, h, px);
    urls.set(source, url);
  }
  return url;
}
