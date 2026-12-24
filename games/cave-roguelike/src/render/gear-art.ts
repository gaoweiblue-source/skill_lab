import { HANDS, HOOK_HELMET, type Worn } from "../data/equipment";
import { art, mirror, recolor, type Art } from "./raster";
import { HERO_HEAD, type Facing } from "./sprites";

/** 地图上看得出来的几样装备。 */
export interface Look {
  head?: "hat" | "lampHelm";
  /** 灯钩上的灯亮着没有。 */
  hookLit?: boolean;
  cloak?: "cloak" | "mantle";
  back?: "strap" | "rig" | "frame";
  staff?: "staff" | "ironStaff";
}

export function lookOf(worn: Worn, lampLit: boolean): Look {
  const holds = (id: string) => HANDS.some((hand) => worn[hand] === id);
  return {
    head: worn.head === HOOK_HELMET ? "lampHelm" : worn.head === "hat" ? "hat" : undefined,
    hookLit: !!worn.hook && lampLit,
    cloak: worn.cloak === "cloak" || worn.cloak === "mantle" ? worn.cloak : undefined,
    back: worn.back === "strap" || worn.back === "rig" || worn.back === "frame" ? worn.back : undefined,
    staff: holds("ironStaff") ? "ironStaff" : holds("staff") ? "staff" : undefined,
  };
}

/** 叠在小人上的图都按整格画，top 是第一行在格子里的位置。 */
const from = (top: number, source: Art): Art => [...new Array<string>(top).fill(".".repeat(16)), ...source];

const put = (source: Art, row: number, col: number, chars: string): Art => source.map((line, i) => (i === row ? line.slice(0, col) + chars + line.slice(col + chars.length) : line));

type Side = "up" | "down" | "right";

/** 帽檐以上的几行换色就是另一顶帽子。 */
const crown = (side: Side): Art => HERO_HEAD[side].slice(0, 5);

const hat = (side: Side): Art => from(1, recolor(crown(side), { y: "3", Y: "4", w: "4", o: "2" }));

function helm(side: Side, lit: boolean): Art {
  const glow = lit ? "Y" : "G";
  let iron = recolor(crown(side), { y: "g", Y: "W", o: "G", w: glow });
  iron = put(iron, 0, 7, lit ? "YY" : "GG");
  if (side === "down") for (const row of [2, 3]) iron = put(put(iron, row, 6, "k"), row, 9, "k");
  if (side === "right") for (const row of [2, 3]) iron = put(iron, row, 8, "k");
  return from(1, iron);
}

/** A 是面料，B 是褶子的暗部。 */
const CAPE: Record<Side, Art> = {
  down: from(8, art(`
..kAAkAAAAkAAk..
.kAB...AA...BAk.
.kAB........BAk.
.kAB........BAk.
.kAAk......kAAk.
.kkk........kkk.`)),
  up: from(8, art(`
...kAAAAAAAAk...
..kAAABAABAAAk..
..kAABAAAABAAk..
.kAAABAAAABAAAk.
.kAABAAAAAABAAk.
.kAABAAAAAABAAk.
..kkkkkkkkkkkk..`)),
  right: from(8, art(`
..kAAkAAAA......
.kAABk..........
.kAABk..........
.kAABk..........
kAAABk..........
kAABBk..........
kkkkk...........`)),
};

const CLOTH = { cloak: { A: "v", B: "V" }, mantle: { A: "W", B: "g" } } as const;

const BACK: Record<NonNullable<Look["back"]>, Record<Side, Art>> = {
  strap: {
    down: from(6, art(`
..kk........kk..
.kt3k......k3tk.
..kk........kk..`)),
    up: from(7, art(`
...kkkkkkkkkk...
..ktt2tttt2ttk..
...kkkkkkkkkk...`)),
    right: from(6, art(`
.kkk............
ktt3k...........
kt33k...........
.kkk............`)),
  },
  rig: {
    down: from(8, art(`
.....tt.........
......tt........
.......tt.......
........tt......
.........ttkk...
..........kttk..
..........kkkk..`)),
    up: from(8, art(`
......kkkk......
.....kyttyk.....
....ktkkkktk....
....ktk..ktk....
.....kyttyk.....
......kkkk......`)),
    right: from(8, art(`
.kkk............
kyttk...........
ktkktk..........
kyttk...........
.kkk............`)),
  },
  frame: {
    down: from(3, art(`
.W............W.
.g............g.
.g............g.
kgk..........kgk
kg3k........k3gk
kg33k......k33gk
.kkk........kkk.`)),
    up: from(4, art(`
...W........W...
...g........g...
...gkkkkkkkkg...
...gk444444kg...
...gk433333kg...
...gkkkkkkkkg...
...gk333332kg...
...gk222222kg...
...gkkkkkkkkg...`)),
    right: from(3, art(`
.W..............
.g..............
.gk.............
kg4k............
kg43k...........
kg333k..........
kg3333k.........
kg3332k.........
kg222k..........
.gkkk...........`)),
  },
};

/** 手杖拿在不提灯的那一侧。 */
const STAFF = art(`
k4
k4
k3
k3
k3
k3
k3
k3
k3
k3
kk`);
const STAFF_ART = { staff: STAFF, ironStaff: recolor(STAFF, { 4: "w", 3: "g" }) };
const STAFF_X: Record<Side, number> = { down: 0, up: 14, right: 14 };

function staff(side: Side, kind: keyof typeof STAFF_ART): Art {
  const x = STAFF_X[side];
  const source = x === 0 ? STAFF_ART[kind] : mirror(STAFF_ART[kind]);
  return from(5, source.map((row) => ".".repeat(x) + row + ".".repeat(14 - x)));
}

const cache = new Map<string, readonly Art[]>();

/** 按从下到上的顺序要叠的几层。朝左是朝右的镜像。 */
export function gearLayers(look: Look, facing: Facing): readonly Art[] {
  const key = [facing, look.head, look.hookLit, look.cloak, look.back, look.staff].join();
  let layers = cache.get(key);
  if (!layers) {
    const side: Side = facing === "left" ? "right" : facing;
    const built = [
      look.cloak && recolor(CAPE[side], CLOTH[look.cloak]),
      look.back && BACK[look.back][side],
      look.head === "hat" ? hat(side) : look.head === "lampHelm" && helm(side, !!look.hookLit),
      look.staff && staff(side, look.staff),
    ].filter((layer): layer is Art => !!layer);
    layers = facing === "left" ? built.map(mirror) : built;
    cache.set(key, layers);
  }
  return layers;
}
