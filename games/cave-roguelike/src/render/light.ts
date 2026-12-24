import { distance, hasSight, inMap, MAP_W, xOf, yOf } from "../core/grid";
import { floorOf, isLit, visibleCells } from "../core/game";
import { rulesOf } from "../core/rules";
import type { GameState } from "../core/types";
import { BALANCE } from "../data/balance";
import { dither } from "./noise";
import { LIGHT, VOID } from "./palette";
import type { Frame } from "./raster";
import { TILE } from "./terrain";

/** 篝火照到的范围，像素。 */
const FIRE_REACH = (BALANCE.fireRadius + 1.2) * TILE;

/** 每走一步算一次的照明范围；规则里看不看得见由核心代码决定，这里只管怎么画。 */
export interface LightMap {
  lit: boolean;
  /** 看得见多远，格。 */
  sight: number;
  visible: ReadonlySet<number>;
  seen: readonly number[];
  /** 还有效的危险地形：灯光边缘至少画到第二档亮度，摸黑和走远以后也比周围亮，不会糊成一片。 */
  hazards: ReadonlySet<number>;
  fires: { x: number; y: number; cells: ReadonlySet<number> }[];
}

export function lightMap(state: GameState): LightMap {
  const floor = floorOf(state);
  const fires = floor.fires.map((fire) => {
    const cells = new Set<number>();
    for (let p = 0; p < floor.tiles.length; p++) {
      if (distance(p, fire) <= BALANCE.fireRadius + 1.5 && hasSight(floor.tiles, fire, p)) cells.add(p);
    }
    return { x: xOf(fire) * TILE + 8, y: yOf(fire) * TILE + 9, cells };
  });
  const hazards = new Set(floor.hazards.filter((h) => !h.spent).flatMap((h) => h.cells));
  const lit = isLit(state);
  const { sightLit, sightDark } = rulesOf(state);
  return { lit, sight: lit ? sightLit : sightDark, visible: new Set(visibleCells(state)), seen: floor.seen, hazards, fires };
}

export interface Flicker {
  lamp: number;
  fire: number;
  /** 举火的一瞬间，火光向外扩到多远，像素。 */
  flare: number;
}

/** 光源晃动的幅度，每 1/8 秒跳一次，不做平滑过渡。 */
export function flickerAt(now: number): Flicker {
  const beat = Math.floor(now / 125);
  const wobble = Math.sin(beat * 1.9) + Math.sin(beat * 0.73 + 1);
  return { lamp: Math.round(Math.sin(beat * 0.6) * 0.8), fire: Math.round(wobble * 1.8), flare: 0 };
}

/**
 * 按格明暗：每个像素只在固定的几档之间选，档与档之间用抖动过渡。
 * 油灯是中性光；篝火近处把颜色映成橙色；没有光时只剩冷灰的轮廓。
 */
export function shade(frame: Frame, light: LightMap, cameraX: number, cameraY: number, heroX: number, heroY: number, flicker: Flicker): void {
  const lamp = light.lit ? LIGHT.lamp : LIGHT.night;
  const reach = (light.sight + 0.9) * TILE + (light.lit ? flicker.lamp : 0);
  const fireReach = FIRE_REACH + flicker.fire;
  const cx = heroX + TILE / 2;
  const cy = heroY + TILE / 2;
  const { px, w, h } = frame;

  for (let sy = 0, i = 0; sy < h; sy++) {
    const wy = sy + cameraY;
    for (let sx = 0; sx < w; sx++, i++) {
      const wx = sx + cameraX;
      const grain = dither(wx, wy);
      // 查格子时先错开几像素，看得见与看不见的交界就成了抖动的边，而不是直线。
      const tx = Math.floor((wx + (grain - 0.5) * 7) / TILE);
      const ty = Math.floor((wy + (dither(wy + 1, wx + 2) - 0.5) * 7) / TILE);
      const cell = inMap(tx, ty) ? ty * MAP_W + tx : -1;
      if (cell < 0 || !light.seen[cell]) {
        px[i] = VOID;
        continue;
      }
      const jitter = (grain - 0.5) * 0.62;
      const hazard = light.hazards.has(cell);
      let table: Uint8Array = hazard ? LIGHT.keen : LIGHT.lamp[0];
      let level = 0;
      if (light.visible.has(cell)) {
        const far = Math.hypot(wx - cx, wy - cy);
        const d = far / reach;
        level = light.lit ? 3.5 - 2.7 * d * d : 2.7 - 1.7 * d;
        if (light.lit || !hazard) table = lamp[Math.min(lamp.length - 1, Math.max(hazard ? 2 : 1, Math.round(level + jitter)))];
        if (far < flicker.flare) table = LIGHT.fire[5];
      }
      for (const fire of light.fires) {
        if (!fire.cells.has(cell)) continue;
        const heat = 6 - 5.6 * (Math.hypot(wx - fire.x, (wy - fire.y) * 1.1) / fireReach);
        if (heat <= level && heat < 3.5) continue;
        level = Math.max(level, heat);
        table = LIGHT.fire[Math.min(5, Math.max(hazard ? 2 : 0, Math.round(heat + jitter)))];
      }
      px[i] = table[px[i]];
    }
  }
}
