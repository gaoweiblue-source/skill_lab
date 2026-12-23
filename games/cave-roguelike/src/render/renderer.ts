import type { GameEvent, GameState } from "../core/types";
import { RGBA } from "./palette";
import { Frame } from "./raster";
import { Scene } from "./scene";

export { STEP_MS } from "./scene";

const VIEW_W = 320;
const VIEW_H = 180;

export interface Painter {
  still: boolean;
  paint(frame: Frame, now: number): void;
}

/**
 * 把颜色编号画面放大到屏幕上。放大倍数按物理像素取整，
 * 所以系统缩放 125%、浏览器缩放 90% 时像素仍然一样大。
 */
export class Screen {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  private frame = new Frame(1, 1);
  private image = new ImageData(1, 1);
  private pixels = new Uint32Array(this.image.data.buffer);
  /** 一个逻辑像素占几个 CSS 像素。 */
  private scale = 1;
  private raf = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly painter: Painter,
  ) {
    this.ctx = canvas.getContext("2d")!;
    this.resize();
    const loop = (now: number) => {
      this.draw(now);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
    window.addEventListener("resize", this.resize);
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.resize);
  }

  /** 整数倍放大：画布铺满窗口，多出来的边缘就多显示几格。 */
  private readonly resize = (): void => {
    const { canvas } = this;
    const ratio = window.devicePixelRatio || 1;
    const w = Math.round(window.innerWidth * ratio);
    const h = Math.round(window.innerHeight * ratio);
    const zoom = Math.max(1, Math.floor(Math.min(w / VIEW_W, h / VIEW_H)));
    this.scale = zoom / ratio;
    canvas.width = Math.ceil(w / zoom);
    canvas.height = Math.ceil(h / zoom);
    canvas.style.width = `${canvas.width * this.scale}px`;
    canvas.style.height = `${canvas.height * this.scale}px`;
    canvas.dataset.zoom = String(zoom);
    // 界面据此避开画面中央的灯光范围。
    document.documentElement.style.setProperty("--px", `${this.scale}px`);
    this.frame = new Frame(canvas.width, canvas.height);
    this.image = this.ctx.createImageData(canvas.width, canvas.height);
    this.pixels = new Uint32Array(this.image.data.buffer);
  };

  toLogical(clientX: number, clientY: number): [x: number, y: number, w: number, h: number] {
    return [clientX / this.scale, clientY / this.scale, this.frame.w, this.frame.h];
  }

  private draw(now: number): void {
    const { frame, pixels, painter } = this;
    painter.still = this.motion.matches;
    painter.paint(frame, now);
    for (let i = 0; i < pixels.length; i++) pixels[i] = RGBA[frame.px[i]];
    this.ctx.putImageData(this.image, 0, 0);
  }
}

export class Renderer {
  private readonly scene = new Scene();
  private readonly screen: Screen;

  constructor(canvas: HTMLCanvasElement) {
    this.screen = new Screen(canvas, this.scene);
  }

  setState(state: GameState, events: readonly GameEvent[] = []): void {
    this.scene.setState(state, events, performance.now());
  }

  /** 屏幕坐标对应的地图格；点在地图外返回 null。 */
  cellAt(clientX: number, clientY: number): number | null {
    return this.scene.cellAt(...this.screen.toLogical(clientX, clientY));
  }

  dispose(): void {
    this.screen.dispose();
  }
}
