import type { SiteKind } from "../data/sites";
import { art, mirror, recolor, type Art } from "./raster";

// ---------- 角色 ----------

export const HERO_HEAD = {
  down: art(`
......kkkk......
....kkyYyykk....
....kyYwwyok....
...kyyywwyyok...
...kkkkkkkkkk...
....kskssksk....
....ksssss4k....`),
  up: art(`
......kkkk......
....kkyYyykk....
....kyYyyyok....
...kyYyyyyyok...
...kkkkkkkkkk...
....k222222k....
....kk2222kk....`),
  right: art(`
......kkkk......
....kkyYykk.....
....kyYyywwk....
...kyYyyywwk....
...kkkkkkkkkk...
....k22sssk.....
....k2sskssk....`),
};

/** 走路时手臂前后摆：a、b 两种姿势，0 是站着。 */
const TORSO = {
  down: {
    0: art(`
...kkkrrrrkkk...
..keekerrekeek..
..keEkeeeekEek..
..kssk2222kssk..
...kkkEEEEkkk...`),
    a: art(`
..kkkkrrrrkkk...
..keekerrekeek..
..ksEkeeeekEek..
...kkk2222kEek..
....kkEEEEkssk..`),
  },
  up: {
    0: art(`
...kkktttt3kk...
..kekttt443kek..
..kEkt4rr43kEk..
..kskt44443ksk..
...kkk3333kkk...`),
    a: art(`
..kkkktttt3kk...
..kekttt443kek..
..kskt4rr43kEk..
...kkt44443kEk..
....kk3333kksk..`),
  },
  right: {
    0: art(`
...kkkrrrrk.....
..kttkeeeek.....
..kt4keEeek.....
..k44kesskk.....
...kkkk22k......`),
    a: art(`
...kkkrrrrk.....
..kttkeeeek.....
..kt4keEeeskk...
..k44keeEessk...
...kkkk22kkk....`),
    b: art(`
...kkkrrrrk.....
..kttkeeeek.....
..kt4kEeeek.....
..kssEkeeek.....
...kkkk22k......`),
  },
};

const LEGS = {
  stand: art(`
....k33kk33k....
....k22kk22k....
....kkkkkkkk....`),
  step: art(`
....k33kk22k....
....k22k.kkk....
....kkkk........`),
  sideStand: art(`
.....k333k......
.....k222kk.....
.....kkkkkk.....`),
  sideStride: art(`
....k33k33k.....
...k22k.k22kk...
...kkk..kkkkk...`),
  sidePass: art(`
.....k33kk......
.....k22k2k.....
.....kkkkkk.....`),
};

const BLANK: Art = [".".repeat(16)];
const stack = (...parts: Art[]): Art => parts.flat();

export type Facing = "up" | "down" | "left" | "right";

export interface HeroFrames {
  /** 站着呼吸的 2 帧。 */
  idle: readonly Art[];
  /** 走路的 4 帧：迈左脚、并拢、迈右脚、并拢。 */
  walk: readonly Art[];
}

export const HERO_ART: Record<Facing, HeroFrames> = (() => {
  const upright = (head: Art, torso: { 0: Art; a: Art }): HeroFrames => {
    const stand = stack(BLANK, head, torso[0], LEGS.stand);
    // 吸气时头肩低 1 像素，脚不动。
    const breath = stack(BLANK, BLANK, head, torso[0].slice(0, 4), LEGS.stand);
    const left = stack(BLANK, head, torso.a, LEGS.step);
    return { idle: [stand, breath], walk: [left, stack(head, torso[0], LEGS.stand, BLANK), mirror(left), stack(head, torso[0], LEGS.stand, BLANK)] };
  };
  const { right: head } = HERO_HEAD;
  const { right: body } = TORSO;
  const right: HeroFrames = {
    idle: [stack(BLANK, head, body[0], LEGS.sideStand), stack(BLANK, BLANK, head, body[0].slice(0, 4), LEGS.sideStand)],
    walk: [
      stack(BLANK, head, body.a, LEGS.sideStride),
      stack(head, body[0], LEGS.sidePass, BLANK),
      stack(BLANK, head, body.b, LEGS.sideStride),
      stack(head, body[0], LEGS.sidePass, BLANK),
    ],
  };
  const flip = (frames: HeroFrames): HeroFrames => ({ idle: frames.idle.map(mirror), walk: frames.walk.map(mirror) });
  return { down: upright(HERO_HEAD.down, TORSO.down), up: upright(HERO_HEAD.up, TORSO.up), right, left: flip(right) };
})();

/** 跟在后面的鲁大：灰帽子、大胡子、旧皮袄。 */
export const LUDA_ART: Record<Facing, HeroFrames> = (() => {
  const dress = (a: Art): Art => recolor(a, { y: "g", Y: "W", w: "W", o: "G", e: "3", E: "2", r: "W", t: "3", 4: "W", 3: "2" });
  const frames = (f: HeroFrames): HeroFrames => ({ idle: f.idle.map(dress), walk: f.walk.map(dress) });
  return { up: frames(HERO_ART.up), down: frames(HERO_ART.down), left: frames(HERO_ART.left), right: frames(HERO_ART.right) };
})();

/** 扶着走的老岑：花白头发，旧袄。 */
export const CEN_ART: Record<Facing, HeroFrames> = (() => {
  const dress = (a: Art): Art => recolor(a, { y: "W", Y: "w", w: "w", o: "g", e: "9", E: "R", r: "4", t: "3" });
  const frames = (f: HeroFrames): HeroFrames => ({ idle: f.idle.map(dress), walk: f.walk.map(dress) });
  return { up: frames(HERO_ART.up), down: frames(HERO_ART.down), left: frames(HERO_ART.left), right: frames(HERO_ART.right) };
})();

/** 坐在火边，标题画面用。 */
export const SEATED_ART = stack(
  BLANK,
  HERO_HEAD.right,
  TORSO.right[0].slice(0, 4),
  art(`
...kkk3333kkk...
...k223333322k..
...k22222kk22kk.
...kkkkkkkkkkkk.`),
);

/** 提在手里的油灯；熄灭后灯罩发灰。 */
const LANTERN = art(`
.kkk.
kyYyk
kYwYk
kyYyk
.kkk.`);
export const LANTERN_ART = { on: LANTERN, off: recolor(LANTERN, { y: "G", Y: "g", w: "g" }) };

export const FALLEN_ART = art(`
................
................
................
................
................
................
................
................
................
....kkkkkkk.....
.kkkttt4kkekkkk.
kyykrkeeeeek33kk
kYyks4keEEE233k2
kyyks4keeee2kkkk
kyok44kksskkk33k
.kkkkkkkkkkkkkk.`);

// ---------- 野兽 ----------

const CRAWLER = art(`
................
................
.....kkkkkkk....
...kkgWgWgWgkk..
..kgWGgGgGgGgWk.
.kgGgGgGgGgGgGk.
.kGgGgGgGgGgGgGk
kkkkGGGGGGGGGGGk
kGGGkGGKGGGKGGGk
kGrGGkGGKGGGKGGk
kGGGGkGGGKGGGKKk
kwkwkkKKKKKKKKk.`);

const CRAWLER_LEGS = [
  [".kkkkgk.kgk.kgk.", "...kgk..kgk.kgk.", "...kk...kk..kk.."],
  [".kkk.kgkkgk..kgk", ".....kgk.kgk.kgk", ".....kk..kk...kk"],
  [".kkk..kgkkgkkgk.", "......kgk.kgkgk.", "......kk..kk.kk."],
  [".kkkkgkkgk.kgk..", "...kgk.kgk..kgk.", "...kk..kk....kk."],
].map((rows) => rows as Art);

const ASLEEP = art(`
................
................
................
................
................
.....kkkkkkk....
...kkgWgWgWgkk..
..kgGgGgGgGgGWk.
.kgGgGgGgGgGgGgk
.kGkkkkGgGgGgGGk
kkGGGGGkGGGGGGGk
kGkkGGGGkGGKGGKk
kGGGGGGGkGKKGKKk
.kkkkkkkkkkkkkk.
................
................`);

const BATS = [
  art(`
kk.....kk
kvk.k.kvk
kvvkvkvvk
.kvYvYvk.
..kvvvk..
...k.k...`),
  art(`
.........
...k.k...
kkkkvkkkk
kvvYvYvvk
kk.vvv.kk
...k.k...`),
  art(`
...k.k...
..kkvkk..
.kvYvYvk.
kvvvvvvvk
kvk.k.kvk
kk.....kk`),
];

export const CRAWLER_ART = {
  walk: CRAWLER_LEGS.map((legs) => stack(CRAWLER, legs, BLANK)),
  /** 睡着时背一起一伏。 */
  sleep: [ASLEEP, stack(ASLEEP.slice(0, 4), ASLEEP.slice(5, 8), ASLEEP.slice(7, 8), ASLEEP.slice(8))],
};
export const BAT_ART: readonly Art[] = [BATS[0], BATS[1], BATS[2], BATS[1]];
/** 一群三只，各自的位置和拍翅节奏。 */
export const BAT_SPOTS = [
  [0, 0, 0],
  [7, 4, 2],
  [1, 9, 1],
] as const;


// ---------- 火、水、出入口 ----------

/** 逐帧算出火苗的形状：越高越窄，随帧左右摇摆。 */
function flame(frame: number, width: number, height: number): string[] {
  const phase = (frame / 4) * Math.PI * 2;
  const tall = height - (frame % 2) - (frame === 3 ? 1 : 0);
  return Array.from({ length: height }, (_, row) => {
    const up = height - 1 - row;
    const reach = up / tall;
    const half = (width / 2) * Math.max(0, 1 - reach) ** 0.62 * (0.82 + 0.18 * Math.sin(phase + up * 1.1));
    const sway = Math.sin(phase + up * 0.5) * reach * 2;
    return Array.from({ length: width + 4 }, (_, x) => {
      const off = Math.abs(x - (width + 3) / 2 - sway) / Math.max(0.01, half);
      if (up >= tall || off > 1) return ".";
      const heat = off * 0.75 + reach * 0.6;
      return heat < 0.34 ? "w" : heat < 0.62 ? "Y" : heat < 0.88 ? "y" : heat < 1.12 ? "o" : "r";
    }).join("");
  });
}

const overlay = (base: Art, top: Art, dx: number, dy: number): Art =>
  base.map((row, y) =>
    [...row].map((c, x) => {
      const over = top[y - dy]?.[x - dx];
      return over && over !== "." ? over : c;
    }).join(""),
  );

const HEARTH = art(`
................
................
................
................
................
................
................
................
................
................
................
...kkk....kkk...
..kt43kkkk34tk..
.kkk4433k3344kk.
kgWkkkk433kkkWgk
kkkgGkkkkkkgGkkk`);

export const FIRE_ART: readonly Art[] = [0, 1, 2, 3].map((f) => overlay(HEARTH, flame(f, 9, 13), 2, 0));
/** 标题画面里的大篝火。 */
export const BONFIRE_ART: readonly Art[] = [0, 1, 2, 3].map((f) => flame(f, 17, 25));

/** 水面：同心的波纹一圈圈往外推。 */
function pool(frame: number, rx: number, ry: number, rim: string, dry: boolean): Art {
  return Array.from({ length: 16 }, (_, y) =>
    Array.from({ length: 16 }, (_, x) => {
      const d = Math.hypot((x - 7.5) / rx, (y - 8.5) / ry);
      if (d > 1) return ".";
      if (d > 0.86) return "k";
      if (rim && d > 0.68) return y < 8 ? rim : "G";
      if (dry) return (x * 5 + y * 3) % 11 === 0 ? "k" : "1";
      const ring = (((d * 2.6 - frame / 4) % 1) + 1) % 1;
      if (ring < 0.16 && (x + y) % 5 !== 0) return "c";
      return d > 0.5 || y < 6 ? "B" : "b";
    }).join(""),
  );
}

export const SPRING_ART = {
  full: [0, 1, 2, 3].map((f) => pool(f, 8, 6.4, "W", false)),
  dry: pool(0, 8, 6.4, "g", true),
};

const SPARKLE = [art(`..w..\n.wYw.\nwYwYw\n.wYw.\n..w..`), art(`.....\n..w..\n.wYw.\n..w..\n.....`)];

export const PIT = art(`
.kkkkkkkkkkkkkk.
kWWgWWWgWWgWWWgk
kWkkkkkkkkkkkkgk
kgkWWWWk000000gk
kWkggggk000000Gk
kWkkkkkk000000gk
kgkGgggGgk0000Gk
kWkGGGGGGk0000gk
kgkkkkkkkk0000Gk
kWkKGGGGGGGk00gk
kgkKKKKKKKKk00Gk
kWkkkkkkkkkk00gk
kgk0KKKKKKKKKkGk
kgkkkkkkkkkkkkGk
kGgGGgGGgGGgGGGk
.kkkkkkkkkkkkkk.`);

const LADDER_ART = art(`
..k4k......k4k..
..k4kkkkkkkk4k..
..k4ttttttt34k..
..k4k222222k4k..
..k4k......k4k..
..k4kkkkkkkk4k..
..k4ttttttt34k..
..k4k222222k4k..
..k4k......k4k..
..k4kkkkkkkk4k..
..k4ttttttt34k..
..k4k222222k4k..
..k4k......k4k..
..k4k......k4k..
..kkk......kkk..
................`);
const HOLE = (light: string, mid: string): Art =>
  Array.from({ length: 16 }, (_, y) =>
    Array.from({ length: 16 }, (_, x) => {
      const d = Math.hypot((x - 7.5) / 8, (y - 7.5) / 7.8);
      return d > 1 ? "." : d > 0.88 ? mid : light;
    }).join(""),
  );
/** 洞口的梯子透着天光，其他层只有岩缝。 */
export const LADDER = { exit: overlay(HOLE("w", "Y"), LADDER_ART, 0, 0), up: overlay(HOLE("G", "g"), LADDER_ART, 0, 0) };

// ---------- 事件点 ----------

const PACK = art(`
................
.....kkkkkk.....
....krRrRrRk....
...kkkkkkkkkk...
...kt444443k....
..kt4kkkk443kk..
..k44k43k433k3k.
..k4kkkkkk33k3k.
..kt444444k3k2k.
..k4kkyykk3kkk..
..k43kkkk332k...
..k33333332k....
..kkkkkkkkkkkkk.
.kwWWwkk.kwWkwWk
.kkkkkk..kkwwwkk
...........kkk..`);

const VOICE = art(`
................
.....kkkkkk.....
...kkWggggGkk...
..kWggkkkkgGGk..
..kggk0000kgGk..
.kWgk00vv00kGGk.
.kggk0vppv0kgGk.
.kggk0pwwp0kgGk.
.kggk0pwwp0kgGk.
.kggk0vppv0kGGk.
.kGgk00vv00kGGk.
..kGgk0000kGGk..
..kGGgkkkkGGKk..
...kGGGGGGGKk...
....kkkkkkkk....
................`);

export const SITE_ART: Record<SiteKind, readonly Art[]> = {
  pack: [PACK],
  // 岩缝里的光随回声一明一暗。
  voice: [VOICE, recolor(VOICE, { v: "V", p: "v", w: "p" })],
  lake: [0, 1, 2, 3].map((f) => overlay(pool(f, 8, 7.6, "", false), SPARKLE[f % 2], 6, 6)),
};

/** 油灯照不到时，黑暗里反光的一双眼睛：睡着是圆的，追人时斜着瞪。 */
export const EYES_ART = {
  calm: art(`
YY..YY
YY..YY`),
  alert: art(`
r....r
rr..rr
.r..r.`),
};

export const NOTICE_ART = {
  alert: art(`
kkkk
krrk
krrk
krrk
krrk
kkkk
krrk
kkkk`),
  sleep: art(`
kkkkkk
kppppk
kkkpkk
kkpkkk
kppppk
kkkkkk`),
};

// ---------- 危险地形 ----------

/** 落石区：粗大的黑裂缝，裂口一侧发亮，脚边散着碎石。 */
export const CRACK_ART: readonly Art[] = [
  art(`
00.........00...
.000......00W...
..W00....00W....
....00..00W.....
.....0000W...gg.
......000...gWWG
......W00...kGGk
.......000......
......00W00.....
.gg..00W..00....
gWWG00W...W00...
kGG00W......000.
..00W...gg...W00
.00W...gWWG....0
00W....kGGk.....
0W..............`),
  art(`
......00........
.gg....00.......
gWWG...W00......
kGGk....W00...00
.........00..00W
000.....0000000W
W0000..00WW..W..
..WW0000W.......
......000....gg.
.......W00..gWWG
........00..kGGk
..gg...000......
.gWWG.00W00.....
.kGGk00W..00....
....00W...W000..
...00W......W00.`),
];
export const RUBBLE_ART: readonly Art[] = [
  art(`
................
.....kkkk.......
...kkWWggkk.....
..kWWgggGGGk....
..kWgggGGGKk.kk.
..kggGGGGKKkkWgk
.kkkGGKKKkkWWgGk
kWWgkkkkkkWggGGk
kWggGkkWWkkGGGKk
kgGGGkWggGkkKKk.
.kGKkkggGGKkkk..
..kk.kGGGKKk....
..kk..kkkkk.kk..
.kWgk......kWgk.
.kGGk......kGKk.
..kk........kk..`),
  art(`
..kk............
.kWgk...kkkk....
.kGKk.kkWWggk...
..kk.kWWgggGGk..
....kWWggGGGGKk.
.kkkkWggGGGGKKk.
kWWgkkgGGGKKKk..
kWggGkkGKKkkkkk.
kgGGGKkkkkWWggGk
.kGGKkWWgkWggGGk
..kkkWggGGkGGGKk
....kgGGGKkkKKk.
....kGGGKKk.kk..
.kk..kkkkk......
kWgk........kk..
kGKk.......kWGk.`),
];

/** 薄冰里的裂纹：发白的冰面上放射状的深色细线。 */
export const ICE_CRACK_ART: readonly Art[] = [
  art(`
................
.6...........6..
..66.......66...
....6.....6.....
....w6...6......
......6.6...w...
.......6666.....
..6666666..666..
......6.6.....6.
.....6...6......
...w6....w6.....
...6.......6....
..6.........66..
.6............6.
................
................`),
  art(`
................
......6.........
......6....w....
.......6......6.
.......6....66..
.66....6..66....
...666..66......
......6666666...
.....66.....666.
...66..6........
.66.....6..w....
.....w...6......
..........6.....
..........6.....
...........6....
................`),
];

export const VENT_ART = art(`
................
................
................
................
....kkkkkkkk....
..kk9oooooo9kk..
.k9oo99999oo98k.
k9o9kkkkkkkk998k
k99k00000000k98k
k98k00000000k98k
k988kkkkkkkk888k
.k8899888899887k
..k7888888887k..
...kkkkkkkkkk...
................
................`);
