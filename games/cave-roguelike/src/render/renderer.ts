import { ventPhase } from "../core/dangers";
import { beastVisible, floorOf, isLit, visibleCells } from "../core/game";
import { at, CELLS, inMap, MAP_W, xOf, yOf } from "../core/grid";
import type { Beast, GameState } from "../core/types";
import { optionsLeft } from "../core/sites";
import { BALANCE } from "../data/balance";
import { CAVE_PALETTES } from "./palette";
import { BEAST_ART, FIRE_ART, HERO_ART, ITEM_ART, SITE_ART, SLEEPING_ART, spriteOf, type Facing } from "./sprites";
import { paintFloor, paintHazard, paintSpring, TILE } from "./tiles";

const VIEW_W = 320;
const VIEW_H = 180;
export const STEP_MS = 110;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16 - 0.5);

/** 三档亮度加一档"记得但看不见"，各自带一点冷暖色偏。 */
const SHADES = [
  [0.24, 0.26, 0.36],
  [0.5, 0.47, 0.52],
  [0.8, 0.74, 0.68],
  [1.06, 1, 0.9],
];
const MEMORY = 0;

export class Renderer {
  private readonly ctx: CanvasRenderingContext2D;
  private state: GameState | null = null;
  private terrain: { key: string; canvas: HTMLCanvasElement } | null = null;
  private visible = new Uint8Array(CELLS);
  private facing: Facing = "down";
  private from = 0;
  private beastsFrom: number[] = [];
  private turnedAt = -Infinity;
  private movedAt = -Infinity;
  private strides = 0;
  private scale = 1;
  private raf = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    this.resize();
    const loop = (now: number) => {
      this.draw(now);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
  }

  /** 整数倍放大：画布铺满窗口，多出来的边缘就多显示几格。 */
  resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.scale = Math.max(1, Math.floor(Math.min(w / VIEW_W, h / VIEW_H)));
    this.canvas.width = Math.ceil(w / this.scale);
    this.canvas.height = Math.ceil(h / this.scale);
    this.canvas.style.width = `${this.canvas.width * this.scale}px`;
    this.canvas.style.height = `${this.canvas.height * this.scale}px`;
  }

  setState(state: GameState): void {
    const prev = this.state;
    if (prev === state) return;
    this.state = state;
    const sameFloor = prev?.id === state.id && prev.layer === state.layer;
    if (!sameFloor) {
      this.from = state.pos;
      this.facing = "down";
    } else if (prev.pos !== state.pos) {
      const dx = xOf(state.pos) - xOf(prev.pos);
      const dy = yOf(state.pos) - yOf(prev.pos);
      this.facing = dx > 0 ? "right" : dx < 0 ? "left" : dy > 0 ? "down" : "up";
      this.from = prev.pos;
      this.movedAt = performance.now();
      this.strides++;
    }
    this.beastsFrom = (sameFloor ? floorOf(prev) : floorOf(state)).beasts.map((b) => b.pos);
    this.turnedAt = performance.now();
    this.visible.fill(0);
    for (const p of visibleCells(state)) this.visible[p] = 1;
  }

  /** 屏幕坐标对应的地图格；点在地图外返回 null。 */
  cellAt(clientX: number, clientY: number): number | null {
    if (!this.state) return null;
    const camera = this.camera(xOf(this.state.pos) * TILE, yOf(this.state.pos) * TILE);
    const x = Math.floor((clientX / this.scale + camera.x) / TILE);
    const y = Math.floor((clientY / this.scale + camera.y) / TILE);
    return inMap(x, y) ? at(x, y) : null;
  }

  private camera(heroX: number, heroY: number) {
    return {
      x: Math.round(heroX + TILE / 2 - this.canvas.width / 2),
      y: Math.round(heroY + TILE / 2 - this.canvas.height / 2),
    };
  }

  private draw(now: number): void {
    const { ctx, canvas, state } = this;
    ctx.fillStyle = "#0d0b12";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (!state) return;

    const floor = floorOf(state);
    const key = `${state.id}/${state.layer}`;
    if (this.terrain?.key !== key) {
      this.terrain = { key, canvas: paintFloor(floor, CAVE_PALETTES[state.cave], state.layer === 1) };
    }

    const t = Math.min(1, (now - this.movedAt) / STEP_MS);
    const walking = t < 1;
    const lerp = (a: number, b: number) => (a + (b - a) * t) * TILE;
    const heroX = Math.round(lerp(xOf(this.from), xOf(state.pos)));
    const heroY = Math.round(lerp(yOf(this.from), yOf(state.pos)));
    const camera = this.camera(heroX, heroY);
    const slow = Math.floor(now / 450) % 2;
    const quick = Math.floor(now / 160) % 2;
    const put = (sprite: HTMLCanvasElement, x: number, y: number) => ctx.drawImage(sprite, x - camera.x, y - camera.y);

    put(this.terrain.canvas, 0, 0);
    for (const s of floor.springs) paintSpring(ctx, xOf(s.pos) * TILE - camera.x, yOf(s.pos) * TILE - camera.y, s.left, slow);
    for (const h of floor.hazards) {
      const phase = h.kind === "vent" ? ventPhase(state, h) : 0;
      for (const p of h.cells) paintHazard(ctx, xOf(p) * TILE - camera.x, yOf(p) * TILE - camera.y, h, p, phase, now);
    }
    for (const s of floor.sites) {
      ctx.globalAlpha = optionsLeft(s).length ? 1 : 0.45;
      put(spriteOf(SITE_ART[s.kind]), xOf(s.pos) * TILE, yOf(s.pos) * TILE);
      ctx.globalAlpha = 1;
    }
    for (const p of state.phantoms) if (Math.floor(now / 90) % 7) put(spriteOf(ITEM_ART.crystal), xOf(p) * TILE + 2, yOf(p) * TILE + 2 - slow);
    for (const p of floor.piles) {
      const x = xOf(p.pos) * TILE + 2;
      const y = yOf(p.pos) * TILE + 2;
      ctx.fillStyle = "rgba(13,11,18,.45)";
      ctx.fillRect(x + 1 - camera.x, y + 11 - camera.y, 10, 2);
      put(spriteOf(ITEM_ART[p.item]), x, y - slow);
    }
    for (const f of floor.fires) put(spriteOf(FIRE_ART[quick]), xOf(f) * TILE, yOf(f) * TILE);

    ctx.fillStyle = "rgba(13,11,18,.5)";
    ctx.fillRect(heroX + 4 - camera.x, heroY + 14 - camera.y, 8, 2);
    if (state.status === "dead") {
      // 倒下：把站立帧横过来。
      ctx.save();
      ctx.translate(heroX - camera.x, heroY + TILE - camera.y);
      ctx.rotate(-Math.PI / 2);
      ctx.drawImage(spriteOf(HERO_ART.right[0]), 0, 0);
      ctx.restore();
    } else {
      const stride = walking ? (this.strides % 2) * 2 + (t < 0.6 ? 1 : 0) : 0;
      put(spriteOf(HERO_ART[this.facing][stride]), heroX, heroY - (walking || slow ? 1 : 0));
    }

    const glide = Math.min(1, (now - this.turnedAt) / STEP_MS);
    const seen = floor.beasts.flatMap((b, i) => {
      if (!beastVisible(state, b)) return [];
      const from = this.beastsFrom[i] ?? b.pos;
      const slide = (a: number, z: number) => Math.round((a + (z - a) * glide) * TILE);
      return [{ b, x: slide(xOf(from), xOf(b.pos)), y: slide(yOf(from), yOf(b.pos)), flip: xOf(state.pos) > xOf(b.pos) }];
    });
    for (const { b, x, y, flip } of seen) {
      const asleep = b.kind === "crawler" && b.mood === "calm";
      const sprite = spriteOf(asleep ? SLEEPING_ART : BEAST_ART[b.kind][b.kind === "bats" ? quick : Math.floor(now / 220) % 2]);
      ctx.fillStyle = "rgba(13,11,18,.5)";
      ctx.fillRect(x + 2 - camera.x, y + 13 - camera.y, 12, 2);
      ctx.save();
      ctx.translate(x - camera.x + (flip ? TILE : 0), y - camera.y + (asleep ? slow : 0));
      if (flip) ctx.scale(-1, 1);
      ctx.drawImage(sprite, 0, 0);
      ctx.restore();
    }

    this.shade(state, camera, heroX, heroY, quick);
    for (const { b, x, y, flip } of seen) this.mark(b, x - camera.x, y - camera.y, flip, now);
  }

  /** 光照之后再画：黑暗里的反光眼睛，以及睡着和惊醒的记号。 */
  private mark(b: Beast, x: number, y: number, flip: boolean, now: number): void {
    const { ctx } = this;
    const dot = (color: string, dx: number, dy: number, w: number, h: number) => {
      ctx.fillStyle = color;
      ctx.fillRect(x + dx, y + dy, w, h);
    };
    if (!this.visible[b.pos] && now % 2600 > 160) {
      const color = b.mood === "alert" ? "#ff5a3c" : "#ffe08a";
      const eyes = flip ? 9 : 2;
      dot(color, eyes, 7, 2, 2);
      dot(color, eyes + 4, 7, 2, 2);
    }
    if (b.kind !== "crawler") return;
    if (b.mood === "alert") {
      dot("#1a1420", 6, -8, 4, 11);
      dot("#ff5a3c", 7, -7, 2, 6);
      dot("#ff5a3c", 7, 0, 2, 2);
    } else if (b.mood === "calm") {
      const rise = Math.floor(now / 500) % 3;
      for (const [dx, dy, w] of [[0, 0, 4], [2, 1, 1], [1, 2, 1], [0, 3, 4]]) dot("#d3b8f5", 10 + rise + dx, 0 - rise + dy, w, 1);
    }
  }

  private shade(state: GameState, camera: { x: number; y: number }, heroX: number, heroY: number, flicker: number): void {
    const { ctx, canvas, visible } = this;
    const floor = floorOf(state);
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const { data } = image;
    const lit = isLit(state);
    const reach = ((lit ? BALANCE.sightLit : BALANCE.sightDark) + 0.9) * TILE + flicker;
    const strength = lit ? 3.4 : 1.4;
    const cx = heroX + TILE / 2;
    const cy = heroY + TILE / 2;
    const fires = floor.fires.map((f) => [xOf(f) * TILE + 8, yOf(f) * TILE + 8]);
    const fireReach = (BALANCE.fireRadius + 1) * TILE + flicker;

    for (let sy = 0, i = 0; sy < canvas.height; sy++) {
      const wy = sy + camera.y;
      const ty = Math.floor(wy / TILE);
      for (let sx = 0; sx < canvas.width; sx++, i += 4) {
        const wx = sx + camera.x;
        const tx = Math.floor(wx / TILE);
        const cell = inMap(tx, ty) ? ty * MAP_W + tx : -1;
        if (cell < 0 || !floor.seen[cell]) {
          data[i] = 13;
          data[i + 1] = 11;
          data[i + 2] = 18;
          continue;
        }
        let level = 0;
        if (visible[cell]) level = Math.max(1, strength * (1 - Math.hypot(wx - cx, wy - cy) / reach) + 0.9);
        for (const [fx, fy] of fires) level = Math.max(level, 3.6 * (1 - Math.hypot(wx - fx, wy - fy) / fireReach));
        level += BAYER[(wy & 3) * 4 + (wx & 3)] * 0.7;
        const shade = SHADES[Math.min(3, Math.max(MEMORY, Math.round(level)))];
        data[i] *= shade[0];
        data[i + 1] *= shade[1];
        data[i + 2] *= shade[2];
      }
    }
    ctx.putImageData(image, 0, 0);
  }
}
