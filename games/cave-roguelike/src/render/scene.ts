import { ventPhase } from "../core/dangers";
import { beastVisible, caveOf, endingOf, floorOf, lampLit } from "../core/game";
import { at, distance, inMap, xOf, yOf } from "../core/grid";
import { hasLamp } from "../core/rules";
import { optionsLeft } from "../core/sites";
import { spotOpen } from "../core/spots";
import type { Beast, GameEvent, GameState } from "../core/types";
import type { CaveId } from "../data/caves";
import { LOOT_IDS } from "../data/items";
import { SPOTS } from "../data/story";
import { paintFallingRocks, paintHazard, paintSplash } from "./hazards";
import { ITEM_ART } from "./icons";
import { flickerAt, lightMap, shade, type LightMap } from "./light";
import { hash } from "./noise";
import { DARKER, ink, LIGHT, VOID, WHITE } from "./palette";
import { Frame } from "./raster";
import { gearLayers, lookOf } from "./gear-art";
import { BAT_ART, BAT_SPOTS, CEN_ART, CRAWLER_ART, EYES_ART, FALLEN_ART, FIRE_ART, HERO_ART, LANTERN_ART, LUDA_ART, NOTICE_ART, SITE_ART, SPRING_ART, type Facing } from "./sprites";
import { SPOT_ART, TAKEN_ART } from "./story-art";
import { paintTerrain, TILE } from "./terrain";

/** 走一格的动画时长，也是按住方向键时的行走速度。 */
export const STEP_MS = 110;

const FLARE_MS = 520;
const HURT_MS = 420;
const FALL_MS = 560;

const LANTERN_AT: Record<Facing, readonly [number, number]> = { down: [11, 9], right: [9, 9], left: [2, 9], up: [0, 9] };

const lerp = (from: number, to: number, t: number) => Math.round((from + (to - from) * t) * TILE);

/**
 * 把一局游戏画成一帧颜色编号。只读取状态，不影响规则；不依赖浏览器，测试里能直接画。
 */
export class Scene {
  /** 系统设置了"减少动态效果"：只画静止的一帧，走动也直接到位。 */
  still = false;

  private state: GameState | null = null;
  private light: LightMap | null = null;
  private terrain: { key: string; frame: Frame } | null = null;
  private facing: Facing = "down";
  private from = 0;
  private beastsFrom: number[] = [];
  /** 同伴走在后面一格：他从哪来、现在在哪。 */
  private friend = { from: 0, at: 0 };
  private turnedAt = -Infinity;
  private movedAt = -Infinity;
  private strides = 0;
  private hurtBy: { kind: string; at: number } | null = null;
  private flaredAt = -Infinity;

  setState(state: GameState, events: readonly GameEvent[], now: number): void {
    const prev = this.state;
    if (prev === state) return;
    this.state = state;
    const sameFloor = prev?.id === state.id && prev.layer === state.layer;
    if (!sameFloor) {
      this.from = state.pos;
      this.friend = { from: state.pos, at: state.pos };
      this.facing = "down";
      this.movedAt = -Infinity;
    } else if (prev.pos !== state.pos) {
      const dx = xOf(state.pos) - xOf(prev.pos);
      const dy = yOf(state.pos) - yOf(prev.pos);
      this.facing = dx > 0 ? "right" : dx < 0 ? "left" : dy > 0 ? "down" : "up";
      this.from = prev.pos;
      this.friend = { from: this.friend.at, at: prev.pos };
      this.movedAt = now;
      this.strides++;
    }
    this.beastsFrom = (sameFloor ? floorOf(prev) : floorOf(state)).beasts.map((b) => b.pos);
    this.turnedAt = now;
    this.light = lightMap(state);
    if (prev?.id !== state.id) {
      this.hurtBy = null;
      this.flaredAt = -Infinity;
    }
    for (const e of events) {
      if (e.type === "hurt") this.hurtBy = { kind: e.by, at: now };
      if (e.type === "flared") this.flaredAt = now;
    }
  }

  /** 屏幕上某个逻辑像素对应的地图格；落在地图外返回 null。 */
  cellAt(x: number, y: number, w: number, h: number): number | null {
    if (!this.state) return null;
    const camera = this.camera(xOf(this.state.pos) * TILE, yOf(this.state.pos) * TILE, w, h);
    const tx = Math.floor((x + camera.x) / TILE);
    const ty = Math.floor((y + camera.y) / TILE);
    return inMap(tx, ty) ? at(tx, ty) : null;
  }

  private camera(heroX: number, heroY: number, w: number, h: number) {
    return { x: Math.round(heroX + TILE / 2 - w / 2), y: Math.round(heroY + TILE / 2 - h / 2) };
  }

  paint(frame: Frame, now: number): void {
    const { state, light, still } = this;
    frame.px.fill(VOID);
    if (!state || !light) return;
    const floor = floorOf(state);
    const key = `${state.id}/${state.layer}/${caveOf(state)}`;
    if (this.terrain?.key !== key) this.terrain = { key, frame: paintTerrain(floor, caveOf(state), state.layer === 1) };

    const time = still ? 0 : now;
    const beat = (ms: number, count: number, shift = 0) => (Math.floor(time / ms) + shift) % count;
    const t = still ? 1 : Math.min(1, (now - this.movedAt) / STEP_MS);
    const heroX = lerp(xOf(this.from), xOf(state.pos), t);
    const heroY = lerp(yOf(this.from), yOf(state.pos), t);
    const camera = this.camera(heroX, heroY, frame.w, frame.h);
    const hurtFor = this.hurtBy && !still ? now - this.hurtBy.at : Infinity;
    if (this.hurtBy?.kind === "rockfall" && hurtFor < FALL_MS) camera.y += [0, 2, -1, 1][Math.floor(hurtFor / 45) % 4];
    const sx = (p: number) => xOf(p) * TILE - camera.x;
    const sy = (p: number) => yOf(p) * TILE - camera.y;
    const onScreen = (p: number) => sx(p) > -TILE * 2 && sy(p) > -TILE * 2 && sx(p) < frame.w + TILE && sy(p) < frame.h + TILE * 2;

    frame.copy(this.terrain.frame, camera.x, camera.y);
    for (const s of floor.springs) frame.draw(s.left ? SPRING_ART.full[beat(260, 4)] : SPRING_ART.dry, sx(s.pos), sy(s.pos));
    for (const h of floor.hazards) {
      const look = { phase: h.kind === "vent" ? ventPhase(state, h) : 0, now: time, since: now - this.turnedAt, still };
      for (const p of h.cells) if (onScreen(p)) paintHazard(frame, sx(p), sy(p), h, p, look);
    }
    for (const s of floor.sites) {
      const frames = SITE_ART[s.kind];
      const open = optionsLeft(s).length > 0;
      const speed = s.kind === "voice" ? 700 : 260;
      frame.draw(frames[open ? beat(speed, frames.length) : 0], sx(s.pos), sy(s.pos), false, open ? undefined : DARKER);
    }
    // 同一格先画后面的：关卡没过去之前，看不清后面有什么；过去以后关卡就不画了。
    for (const o of [...(floor.spots ?? [])].reverse()) {
      const open = spotOpen(state, o);
      if (!open && SPOTS[o.id].needs) continue;
      // 只取一粒，或者没动它，火还在原处烧着。
      const burning = !!SPOTS[o.id].endings && !endingOf(state)?.chill;
      frame.draw((!open && !burning && TAKEN_ART[o.id]) || SPOT_ART[o.id], sx(o.pos), sy(o.pos) - (o.id === "lost" ? beat(450, 2) : 0), false, open || burning || SPOTS[o.id].gives ? undefined : DARKER);
      if (open && !still) glint(frame, sx(o.pos) + 3, sy(o.pos) + 2, time + o.pos * 370);
    }
    state.phantoms.forEach((p, i) => {
      if (still || beat(90, 7, i * 3)) frame.draw(ITEM_ART.crystal, sx(p) + 2, sy(p) + 2 - beat(450, 2));
    });
    for (const p of floor.piles) {
      const x = sx(p.pos) + 2;
      const y = sy(p.pos) + 2;
      frame.darken(x + 1, y + 11, 10, 2);
      frame.draw(ITEM_ART[p.item], x, y - beat(450, 2, p.pos));
      if (!still && LOOT_IDS.includes(p.item)) glint(frame, x, y, time + p.pos * 370);
    }
    for (const f of floor.fires) {
      frame.draw(FIRE_ART[beat(130, 4, f)], sx(f), sy(f));
      if (!still) sparks(frame, sx(f), sy(f), time, f);
    }

    const beasts = floor.beasts.flatMap((b, i) => {
      if (!beastVisible(state, b)) return [];
      const from = this.beastsFrom[i] ?? b.pos;
      const glide = still ? 1 : Math.min(1, (now - this.turnedAt) / STEP_MS);
      const moving = glide < 1 && from !== b.pos;
      const x = lerp(xOf(from), xOf(b.pos), glide) - camera.x;
      const y = lerp(yOf(from), yOf(b.pos), glide) - camera.y;
      return [{ b, x, y, moving, flip: xOf(state.pos) > xOf(b.pos) }];
    });
    const drawHero = (swap?: Uint8Array) => this.paintHero(frame, state, heroX - camera.x, heroY - camera.y, t, beat(620, 2), hurtFor, swap);
    // 站得低的后画，挡住高处的。
    const actors = [...beasts.map((o) => ({ y: o.y, draw: () => paintBeast(frame, o.b, o.x, o.y, o.flip, o.moving, floor.hushed ? 0 : time) })), { y: heroY - camera.y, draw: () => drawHero() }];
    const { friend } = this;
    if ((state.bag.luda > 0 || state.bag.cen > 0) && friend.at !== state.pos) {
      const x = lerp(xOf(friend.from), xOf(friend.at), t) - camera.x;
      const y = lerp(yOf(friend.from), yOf(friend.at), t) - camera.y;
      const way = this.facing;
      actors.push({ y: y - 1, draw: () => this.paintFriend(frame, state.bag.cen > 0 ? CEN_ART : LUDA_ART, x, y, way, t, beat(700, 2)) });
    }
    for (const actor of actors.sort((a, b) => a.y - b.y)) actor.draw();
    if (this.hurtBy?.kind === "rockfall" && hurtFor < FALL_MS) paintFallingRocks(frame, heroX - camera.x, heroY - camera.y, hurtFor / FALL_MS);
    if (this.hurtBy?.kind === "thinIce" && hurtFor < FALL_MS) paintSplash(frame, heroX - camera.x, heroY - camera.y, hurtFor / FALL_MS);
    if (!still) motes(frame, caveOf(state), light, camera.x, camera.y, time, floor.tiles, floor.fires);

    const flicker = still ? { lamp: 0, fire: 0, flare: 0 } : flickerAt(now);
    const flareFor = now - this.flaredAt;
    if (!still && flareFor < FLARE_MS) flicker.flare = 100 * Math.min(1, flareFor / 120) * (flareFor < 300 ? 1 : 1 - (flareFor - 300) / (FLARE_MS - 300));
    shade(frame, light, camera.x, camera.y, heroX, heroY, flicker);
    if (!light.lit) drawHero(LIGHT.keen);
    for (const { b, x, y, flip } of beasts) paintSigns(frame, b, x, y, flip, light.visible.has(b.pos), time);
  }

  private paintFriend(frame: Frame, look: typeof LUDA_ART, x: number, y: number, facing: Facing, t: number, breath: number): void {
    frame.darken(x + 3, y + 14, 10, 2);
    const { idle, walk } = look[facing];
    frame.draw(t < 1 ? walk[(this.strides % 2) * 2 + (t < 0.55 ? 0 : 1)] : idle[breath], x, y);
  }

  private paintHero(frame: Frame, state: GameState, x: number, y: number, t: number, breath: number, hurtFor: number, night?: Uint8Array): void {
    if (!night) frame.darken(x + 3, y + 14, 10, 2);
    if (state.status === "dead") return frame.draw(FALLEN_ART, x, y, false, night);
    const { idle, walk } = HERO_ART[this.facing];
    const walking = t < 1;
    const pose = walking ? walk[(this.strides % 2) * 2 + (t < 0.55 ? 0 : 1)] : idle[breath];
    // 受伤时闪两下白，和飘字、日志一起出现。
    const swap = hurtFor < HURT_MS && Math.floor(hurtFor / 70) % 2 === 0 ? WHITE : night;
    const worn = state.story?.worn;
    const layers = worn ? gearLayers(lookOf(worn, lampLit(state)), this.facing) : [];
    // 走路时一步起一步伏，吸气时头肩低 1 像素，叠上去的装备跟着动。
    const bob = walking ? (t < 0.55 ? 0 : -1) : breath;
    const lantern = () => {
      // 挂在灯钩上的灯画在头盔上，手里不再提一盏。
      if (!hasLamp(state.bag, worn && { ...worn, hook: undefined })) return;
      const [dx, dy] = LANTERN_AT[this.facing];
      frame.draw(lampLit(state) ? LANTERN_ART.on : LANTERN_ART.off, x + dx, y + dy + (walking ? 0 : breath), false, swap);
    };
    if (this.facing === "up") lantern();
    frame.draw(pose, x, y, false, swap);
    for (const layer of layers) frame.draw(layer, x, y + bob, false, swap);
    if (this.facing !== "up") lantern();
  }
}

function paintBeast(frame: Frame, b: Beast, x: number, y: number, flip: boolean, moving: boolean, time: number): void {
  const beat = Math.floor(time / 90);
  if (b.kind === "bats") {
    BAT_SPOTS.forEach(([dx, dy, shift], i) => {
      const drift = Math.round(Math.sin(time / 260 + i * 2.1) * 1.5);
      frame.darken(x + dx + 2, y + 14, 4, 1);
      frame.draw(BAT_ART[(beat + shift) % 4], x + dx, y + dy + drift - 2);
    });
    return;
  }
  frame.darken(x + 1, y + 13, 14, 2);
  const asleep = b.mood === "calm";
  const art = asleep ? CRAWLER_ART.sleep[Math.floor(time / 900) % 2] : CRAWLER_ART.walk[moving ? beat % 4 : Math.floor(time / 240) % 2];
  frame.draw(art, x, y, flip);
}

/** 光照之后再画、始终看得清的记号：反光的眼睛、睡着的 z、追人的感叹号。 */
function paintSigns(frame: Frame, b: Beast, x: number, y: number, flip: boolean, visible: boolean, time: number): void {
  const blinking = time > 0 && time % 2600 < 160;
  if (!visible && !blinking) {
    const alert = b.mood === "alert";
    if (b.kind === "bats") BAT_SPOTS.forEach(([dx, dy]) => [3, 5].forEach((e) => frame.dot(ink("Y"), x + dx + e, y + dy + 1)));
    else frame.draw(alert ? EYES_ART.alert : EYES_ART.calm, x + (flip ? 9 : 1), y + 9);
  }
  if (b.kind !== "crawler") return;
  if (b.mood === "alert") frame.draw(NOTICE_ART.alert, x + 6, y - 7 - (time ? Math.floor(time / 160) % 2 : 0));
  else if (b.mood === "calm") {
    const rise = Math.floor(time / 600) % 3;
    frame.draw(NOTICE_ART.sleep, x + 9 + rise, y - 2 - rise * 2);
  }
}

/** 战利品偶尔闪一下。 */
function glint(frame: Frame, x: number, y: number, time: number): void {
  const t = Math.floor((time % 2400) / 90);
  if (t > 3) return;
  const arm = t === 0 || t === 3 ? 0 : 2;
  frame.dot(ink("w"), x + 8 - arm, y + 3, arm * 2 + 1, 1);
  frame.dot(ink("w"), x + 8, y + 3 - arm, 1, arm * 2 + 1);
}

function sparks(frame: Frame, x: number, y: number, time: number, salt: number): void {
  for (let i = 0; i < 4; i++) {
    const t = (time / 1100 + i / 4 + hash(salt, i, 60)) % 1;
    const turn = Math.floor(time / 1100 + i / 4 + hash(salt, i, 60));
    const dx = Math.round((hash(turn, i, 61) - 0.5) * 8 + Math.sin(t * 9 + i) * 2);
    frame.dot(ink(t < 0.4 ? "Y" : t < 0.75 ? "o" : "r"), x + 8 + dx, y + 6 - Math.round(t * 20));
  }
}

/** 各洞窟空气里的动静：滴水、冰晶、热灰。只在看得见的空地上，动作和落石的碎屑明显不同。 */
function motes(frame: Frame, cave: CaveId, light: LightMap, cameraX: number, cameraY: number, time: number, tiles: string, fires: readonly number[]): void {
  for (const cell of light.visible) {
    if (tiles[cell] !== "." || fires.some((f) => distance(f, cell) < 1)) continue;
    const period = cave === "limestone" ? 5200 : 2600;
    const clock = time / period + hash(cell, 7, 62);
    const turn = Math.floor(clock);
    const t = clock - turn;
    if (hash(cell, turn, 63) > (cave === "limestone" ? 0.16 : 0.3)) continue;
    const x = xOf(cell) * TILE - cameraX + 2 + Math.floor(hash(cell, turn, 64) * 12);
    const y = yOf(cell) * TILE - cameraY + 3 + Math.floor(hash(cell, turn, 65) * 10);
    if (cave === "limestone") {
      // 水滴落地，漾开一小圈。
      const ms = t * period;
      if (ms < 260) frame.dot(ink("c"), x, y - Math.round((1 - ms / 260) * 26), 1, 2);
      else if (ms < 640) {
        const r = ms < 400 ? 1 : ms < 520 ? 2 : 3;
        frame.dot(ink("b"), x - r, y);
        frame.dot(ink("b"), x + r, y);
        frame.dot(ink("b"), x - r + 1, y + 1, r * 2 - 1, 1);
        if (r < 3) frame.dot(ink("b"), x - r + 1, y - 1, r * 2 - 1, 1);
      }
    } else if (cave === "ice") {
      frame.dot(ink(Math.floor(t * 12) % 3 ? "c" : "w"), x + Math.round(Math.sin(t * 7) * 3 + t * 6), y - 6 + Math.round(t * 12));
    } else {
      frame.dot(ink(t < 0.6 ? "o" : "9"), x + Math.round(Math.sin(t * 8) * 2), y - Math.round(t * 16));
    }
  }
}
